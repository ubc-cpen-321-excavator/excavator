import { createServer, type Server } from 'node:http';
import request from 'supertest';
import type { WebSocketServer } from 'ws';

import { createApp } from '../../src/app';
import { attachCommentFeed, attachFeed, closeFeed, commentFeedService, feedService } from '../../src/controllers/feedController';
import { TEST_USER_ID, bearer } from '../helpers/auth';
import { DB_START_TIMEOUT_MS, DOWNTOWN, UBC, clearDb, seedGem, seedUser, startDb, stopDb } from '../helpers/db';
import { TestFeedClient, feedUrl, waitFor } from '../helpers/feedClient';

const COMMENT_FEED = '/feed/comments';

let server: Server;
let gemFeed: WebSocketServer;
let commentFeed: WebSocketServer;
let clients: TestFeedClient[];

/** Connects a client to `path` that the test cleans up afterwards. */
async function connect(path: string = COMMENT_FEED): Promise<TestFeedClient> {
  const client = await TestFeedClient.connect(feedUrl(server, path));
  clients.push(client);
  return client;
}

beforeAll(startDb, DB_START_TIMEOUT_MS);
afterAll(stopDb);

beforeEach(async () => {
  await clearDb();
  await seedGem('cafe', UBC);
  await seedGem('tower', DOWNTOWN);
  await seedUser();
  clients = [];
  // The app's own feeds, so the comment route publishes to the socket under test.
  server = createServer(createApp());
  gemFeed = attachFeed(server, feedService, 100);
  commentFeed = attachCommentFeed(server, commentFeedService, 100);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
});

afterEach(async () => {
  await Promise.all(clients.map(c => c.close()));
  await closeFeed(gemFeed);
  await closeFeed(commentFeed);
  await new Promise(resolve => server.close(resolve));
  await waitFor(() => commentFeedService.size() === 0 && feedService.size() === 0);
});

// Interface WS /feed/comments
describe('Unmocked: WS /feed/comments', () => {
  // Input: connect to /feed/comments, send { type: "subscribe", latitude, longitude, radius: 2000 }
  // Expected behavior: the client is subscribed to the comment feed, not the Gem feed
  // Expected output: { type: "subscribed", latitude, longitude, radius: 2000 }
  test('Subscribe', async () => {
    const client = await connect();

    client.send({ type: 'subscribe', ...UBC, radius: 2000 });

    expect(await client.next()).toEqual({ type: 'subscribed', ...UBC, radius: 2000 });
    expect(commentFeedService.size()).toBe(1);
    expect(feedService.size()).toBe(0);
  });

  // Input: comment-feed clients at UBC and downtown (1 km each) and a Gem-feed client at UBC;
  //        POST /gem/cafe/comments (the cafe is at UBC)
  // Expected behavior: only the UBC comment-feed client is pushed the comment
  // Expected output: { type: "comment.added", gem, comment } on it, comment equal to the POST response; nothing on the others
  test('New comment pushed to clients near its Gem', async () => {
    const ubc = await connect();
    const downtown = await connect();
    const gems = await connect('/feed');
    ubc.send({ type: 'subscribe', ...UBC, radius: 1000 });
    downtown.send({ type: 'subscribe', ...DOWNTOWN, radius: 1000 });
    gems.send({ type: 'subscribe', ...UBC });
    await Promise.all([ubc.next(), downtown.next(), gems.next()]);

    const response = await request(server).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'Great view!' });

    expect(response.status).toBe(201);
    expect(await ubc.next()).toEqual({
      type: 'comment.added',
      gem: expect.objectContaining({ name: 'places/cafe', place: expect.objectContaining(UBC) }),
      comment: { id: response.body.id, body: 'Great view!', author: TEST_USER_ID, authorName: 'mermaid' },
    });
    expect(await downtown.drain()).toEqual([]);
    expect(await gems.drain()).toEqual([]);
  });

  // Input: one client subscribed 50 km around UBC; comments posted on the cafe (UBC) and the tower (downtown)
  // Expected behavior: comments on every Gem in range are pushed, in order
  // Expected output: two comment.added messages, cafe then tower
  test('Comments across all nearby Gems', async () => {
    const client = await connect();
    client.send({ type: 'subscribe', ...UBC, radius: 50000 });
    await client.next();

    await request(server).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'first' });
    await request(server).post('/gem/tower/comments').set('Authorization', bearer()).send({ body: 'second' });

    expect(await client.next()).toMatchObject({ gem: { name: 'places/cafe' }, comment: { body: 'first' } });
    expect(await client.next()).toMatchObject({ gem: { name: 'places/tower' }, comment: { body: 'second' } });
  });

  // Input: a subscribed client; a comment that fails validation
  // Expected behavior: nothing is stored, so nothing is pushed
  // Expected output: 400; no messages
  test('Rejected comment is not pushed', async () => {
    const client = await connect();
    client.send({ type: 'subscribe', ...UBC });
    await client.next();

    const response = await request(server).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: '   ' });

    expect(response.status).toBe(400);
    expect(await client.drain()).toEqual([]);
  });

  // Input: an unknown message type
  // Expected behavior: same validation as /feed; the connection stays open
  // Expected output: { type: "error", message: "Unknown message type." }
  test('Invalid message', async () => {
    const client = await connect();

    client.send({ type: 'hello' });

    expect(await client.next()).toEqual({ type: 'error', message: 'Unknown message type.' });
  });

  // Input: connections to /feed/comments/x and /feed/commentsx while both feeds are attached
  // Expected behavior: both are refused; /feed still works
  // Expected output: the bad connections fail; a /feed subscribe succeeds
  test('Wrong path refused, other feed unaffected', async () => {
    await expect(TestFeedClient.connect(feedUrl(server, '/feed/comments/x'))).rejects.toThrow();
    await expect(TestFeedClient.connect(feedUrl(server, '/feed/commentsx'))).rejects.toThrow();

    const gems = await connect('/feed');
    gems.send({ type: 'subscribe', ...UBC });
    expect(await gems.next()).toMatchObject({ type: 'subscribed' });
  });

  // Input: attachCommentFeed a second time on the same server
  // Expected behavior: refused, so two feeds never fight over one path
  // Expected output: throws
  test('Same path attached twice', () => {
    expect(() => attachCommentFeed(server, commentFeedService, 100)).toThrow('/feed/comments');
  });
});
