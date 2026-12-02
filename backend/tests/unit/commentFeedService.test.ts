import CommentFeedService from '../../src/services/commentFeedService';
import { Comment } from '../../src/services/commentService';
import type { FeedClient } from '../../src/services/feedService';
import { Gem, Place } from '../../src/services/gemService';

/** A client that records what it receives. */
function recordingClient(): FeedClient & { received: unknown[] } {
  const received: unknown[] = [];
  return { received, send: (data: string) => { received.push(JSON.parse(data)); } };
}

/** A Gem at the given point. */
function gemAt(latitude: number, longitude: number, name = 'places/abc'): Gem {
  return new Gem(name, new Place(name, latitude, longitude));
}

const UBC = { latitude: 49.2606, longitude: -123.246 };
const DOWNTOWN = { latitude: 49.2827, longitude: -123.1207 };
const POSTED = new Date('2026-12-01T18:39:00.000Z');
const COMMENT = new Comment('places/abc', 'c1', 'Great view!', { id: 'user-1', name: 'mermaid' }, POSTED);

// Interface CommentFeedService.publishCommentAdded
describe('CommentFeedService.publishCommentAdded', () => {
  // Input: one client subscribed 5 km around UBC; a comment posted on a Gem at UBC
  // Expected behavior: the client gets one comment.added message with the Gem and the comment
  // Expected output: 1 (clients sent to)
  test('Client in range', () => {
    const feed = new CommentFeedService();
    const client = recordingClient();
    feed.subscribe(client, { center: UBC, radius: 5000 });

    expect(feed.publishCommentAdded(gemAt(UBC.latitude, UBC.longitude), COMMENT)).toBe(1);

    expect(client.received).toEqual([{
      type: 'comment.added',
      gem: expect.objectContaining({ name: 'places/abc', place: expect.objectContaining(UBC) }),
      comment: { id: 'c1', body: 'Great view!', author: 'user-1', authorName: 'mermaid', dateAdded: '2026-12-01T18:39:00.000Z' },
    }]);
  });

  // Input: clients subscribed 1 km around UBC and 1 km around downtown; comments on Gems at both
  // Expected behavior: each client gets only the comment on the Gem near it, whichever Gem it is on
  // Expected output: 1 for each publish
  test('Comments on any Gem, only to clients near that Gem', () => {
    const feed = new CommentFeedService();
    const ubc = recordingClient();
    const downtown = recordingClient();
    feed.subscribe(ubc, { center: UBC, radius: 1000 });
    feed.subscribe(downtown, { center: DOWNTOWN, radius: 1000 });

    expect(feed.publishCommentAdded(gemAt(UBC.latitude, UBC.longitude, 'places/ubc'), COMMENT)).toBe(1);
    expect(feed.publishCommentAdded(gemAt(DOWNTOWN.latitude, DOWNTOWN.longitude, 'places/dt'), COMMENT)).toBe(1);

    expect(ubc.received).toEqual([expect.objectContaining({ gem: expect.objectContaining({ name: 'places/ubc' }) })]);
    expect(downtown.received).toEqual([expect.objectContaining({ gem: expect.objectContaining({ name: 'places/dt' }) })]);
  });

  // Input: a comment written before authors were recorded
  // Expected behavior: the pushed comment has no author fields
  // Expected output: comment { id, body }
  test('Comment without author', () => {
    const feed = new CommentFeedService();
    const client = recordingClient();
    feed.subscribe(client, { center: UBC, radius: 5000 });

    feed.publishCommentAdded(gemAt(UBC.latitude, UBC.longitude), new Comment('places/abc', 'c2', 'old', undefined, POSTED));

    expect(client.received).toEqual([expect.objectContaining({ comment: { id: 'c2', body: 'old', dateAdded: POSTED.toISOString() } })]);
  });

  // Input: two clients in range, one whose send throws
  // Expected behavior: the other still gets the comment; the broken one is unsubscribed
  // Expected output: 1; size() is 1 afterwards
  test('Broken client is dropped', () => {
    const feed = new CommentFeedService();
    const good = recordingClient();
    const broken: FeedClient = { send: () => { throw new Error('socket closed'); } };
    feed.subscribe(broken, { center: UBC, radius: 5000 });
    feed.subscribe(good, { center: UBC, radius: 5000 });

    expect(feed.publishCommentAdded(gemAt(UBC.latitude, UBC.longitude), COMMENT)).toBe(1);

    expect(good.received).toHaveLength(1);
    expect(feed.size()).toBe(1);
  });
});

// Interface CommentFeedService.publishCommentDeleted
describe('CommentFeedService.publishCommentDeleted', () => {
  // Input: clients subscribed 1 km around UBC and 1 km around downtown; a comment on a Gem at UBC is deleted
  // Expected behavior: only the UBC client is told, with the Gem and the comment ID
  // Expected output: 1
  test('Only clients near the Gem', () => {
    const feed = new CommentFeedService();
    const ubc = recordingClient();
    const downtown = recordingClient();
    feed.subscribe(ubc, { center: UBC, radius: 1000 });
    feed.subscribe(downtown, { center: DOWNTOWN, radius: 1000 });

    expect(feed.publishCommentDeleted(gemAt(UBC.latitude, UBC.longitude), 'c1')).toBe(1);

    expect(ubc.received).toEqual([{
      type: 'comment.deleted',
      gem: expect.objectContaining({ name: 'places/abc' }),
      commentId: 'c1',
    }]);
    expect(downtown.received).toEqual([]);
  });
});
