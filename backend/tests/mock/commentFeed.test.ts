import { createServer, type Server } from 'node:http';
import request from 'supertest';
import type { WebSocketServer } from 'ws';

import { createApp } from '../../src/app';
import { attachCommentFeed, commentFeedService } from '../../src/controllers/feedController';
import { CommentModel } from '../../src/models/commentModel';
import { GemModel } from '../../src/models/gemModel';
import { UserModel } from '../../src/models/userModel';
import { TEST_USER_DOC, bearer } from '../helpers/auth';
import { TestFeedClient, feedUrl } from '../helpers/feedClient';

// The login check (AuthService.reqJwt) looks the signed-in user up.
jest.mock('../../src/models/userModel', () => ({
  UserModel: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn() },
}));

jest.mock('../../src/models/commentModel', () => ({
  ...jest.requireActual<Record<string, unknown>>('../../src/models/commentModel'),
  CommentModel: {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    deleteOne: jest.fn(),
  },
}));

jest.mock('../../src/models/gemModel', () => ({
  GemModel: {
    find: jest.fn(),
    findOne: jest.fn(),
    exists: jest.fn(),
    replaceOne: jest.fn(),
    create: jest.fn(),
  },
}));

// The app builds a PlacesClient at load; comments never call Google.
jest.mock('@googlemaps/places', () => ({
  PlacesClient: jest.fn().mockImplementation(() => ({ getPlace: jest.fn() })),
}));

const mockedCommentModel = CommentModel as unknown as { create: jest.Mock; findOne: jest.Mock; deleteOne: jest.Mock };
const mockedGemModel = GemModel as unknown as { exists: jest.Mock; findOne: jest.Mock };

const UBC = { latitude: 49.2606, longitude: -123.246 };
/** About 8.6 km from UBC, outside the client's 5 km area. */
const DOWNTOWN = { latitude: 49.2827, longitude: -123.1207 };

let server: Server;
let wss: WebSocketServer;
let client: TestFeedClient;

/** Makes places/abc a stored Gem at `location`, for both the existence check and the feed's lookup. */
function mockGemAt(location: { latitude: number; longitude: number }): void {
  mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
  mockedGemModel.findOne.mockReturnValue({
    lean: () => Promise.resolve({
      name: 'places/abc',
      place: { name: 'places/abc', location: { type: 'Point', coordinates: [location.longitude, location.latitude] } },
    }),
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  (UserModel as unknown as { findOne: jest.Mock }).findOne.mockReturnValue({ lean: () => Promise.resolve(TEST_USER_DOC) });
  jest.spyOn(console, 'log').mockImplementation(() => undefined);

  server = createServer(createApp());
  // The app's own comment feed, the one the comment routes publish to.
  wss = attachCommentFeed(server);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));

  client = await TestFeedClient.connect(feedUrl(server, '/feed/comments'));
  client.send({ type: 'subscribe', ...UBC });
  await client.next();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await client.close();
  wss.close();
  await new Promise(resolve => server.close(resolve));
});

// Interface WS /feed/comments (fed by POST and DELETE /gem/:pk/comments)
describe('Mocked: WS /feed/comments', () => {
  // Mocked behavior: places/abc is a Gem at UBC; CommentModel.create succeeds
  // Input: a client subscribed 5 km around UBC; POST /gem/abc/comments { body: "Great view!" }
  // Expected status code: 201
  // Expected behavior: the new comment is pushed to the client, with its Gem
  // Expected output: { type: "comment.added", gem, comment }, comment being the POST response without isCreator
  test('Comment added near the client', async () => {
    mockGemAt(UBC);
    mockedCommentModel.create.mockResolvedValue({});

    const response = await request(server).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: 'Great view!' });

    expect(response.status).toBe(201);
    const { isCreator, ...comment } = response.body as Record<string, unknown>;
    expect(isCreator).toBe(true);
    expect(await client.next()).toEqual({
      type: 'comment.added',
      gem: expect.objectContaining({ name: 'places/abc' }),
      comment,
    });
  });

  // Mocked behavior: places/abc is a Gem downtown; CommentModel.create succeeds
  // Input: a client subscribed 5 km around UBC; POST /gem/abc/comments
  // Expected status code: 201
  // Expected behavior: nothing is pushed to the client
  // Expected output: no message
  test('Comment added out of range', async () => {
    mockGemAt(DOWNTOWN);
    mockedCommentModel.create.mockResolvedValue({});

    const response = await request(server).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: 'Great view!' });

    expect(response.status).toBe(201);
    expect(await client.drain()).toEqual([]);
  });

  // Mocked behavior: GemModel.exists finds no Gem
  // Input: POST /gem/abc/comments
  // Expected status code: 404
  // Expected behavior: nothing is pushed, since nothing was stored
  // Expected output: no message
  test('No message when the comment is not added', async () => {
    mockedGemModel.exists.mockResolvedValue(null);

    const response = await request(server).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: 'Great view!' });

    expect(response.status).toBe(404);
    expect(await client.drain()).toEqual([]);
  });

  // Mocked behavior: places/abc is a Gem at UBC; comment c1 was written by the signed-in user; deleteOne deletes it
  // Input: a client subscribed 5 km around UBC; DELETE /gem/abc/comments/c1
  // Expected status code: 204
  // Expected behavior: the deletion is pushed to the client
  // Expected output: { type: "comment.deleted", gem, commentId: "c1" }
  test('Comment deleted near the client', async () => {
    mockGemAt(UBC);
    mockedCommentModel.findOne.mockReturnValue({
      lean: () => Promise.resolve({ gem: 'places/abc', commentId: 'c1', body: 'hi', author: TEST_USER_DOC.googleId, createdAt: new Date() }),
    });
    mockedCommentModel.deleteOne.mockResolvedValue({ deletedCount: 1 });

    const response = await request(server).delete('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(204);
    expect(await client.next()).toEqual({
      type: 'comment.deleted',
      gem: expect.objectContaining({ name: 'places/abc' }),
      commentId: 'c1',
    });
  });

  // Mocked behavior: places/abc is a Gem at UBC; comment c1 was written by someone else
  // Input: DELETE /gem/abc/comments/c1
  // Expected status code: 403
  // Expected behavior: nothing is pushed, since nothing was deleted
  // Expected output: no message
  test('No message when the delete is refused', async () => {
    mockGemAt(UBC);
    mockedCommentModel.findOne.mockReturnValue({
      lean: () => Promise.resolve({ gem: 'places/abc', commentId: 'c1', body: 'hi', author: 'google-sub-9', createdAt: new Date() }),
    });

    const response = await request(server).delete('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(403);
    expect(await client.drain()).toEqual([]);
  });

  // Mocked behavior: places/abc is a Gem at UBC; CommentModel.create succeeds; commentFeedService.publishCommentAdded throws
  // Input: POST /gem/abc/comments
  // Expected status code: 201
  // Expected behavior: the feed failure is logged and the comment is still stored
  // Expected output: the new comment
  test('Feed failure does not fail POST /gem/:pk/comments', async () => {
    mockGemAt(UBC);
    mockedCommentModel.create.mockResolvedValue({});
    jest.spyOn(commentFeedService, 'publishCommentAdded').mockImplementation(() => { throw new Error('feed down'); });

    const response = await request(server).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: 'Great view!' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ body: 'Great view!' });
    expect(mockedCommentModel.create).toHaveBeenCalledTimes(1);
  });
});
