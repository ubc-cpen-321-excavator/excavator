import request from 'supertest';

import { createApp } from '../../src/app';
import { CommentModel } from '../../src/models/commentModel';
import { GemModel } from '../../src/models/gemModel';
import { UserModel } from '../../src/models/userModel';
import { TEST_USER_DOC, bearer } from '../helpers/auth';

// The login check (UserService.reqJwt) looks the signed-in user up.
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

const mockedCommentModel = CommentModel as unknown as { create: jest.Mock; find: jest.Mock; findOne: jest.Mock; deleteOne: jest.Mock };
const mockedGemModel = GemModel as unknown as { exists: jest.Mock; find: jest.Mock; findOne: jest.Mock };

/** When the comments in these tests were posted. */
const T1 = new Date('2026-12-01T10:00:00.000Z');
const T2 = new Date('2026-12-01T11:30:00.000Z');

/** Makes `CommentModel.find(...).sort(...).lean()` resolve or reject with `docs`. */
function mockFind(docs: Promise<unknown>): void {
  mockedCommentModel.find.mockReturnValue({ sort: () => ({ lean: () => docs }) });
}

/** Makes `CommentModel.find(...).sort(...).limit(...).lean()` resolve or reject with `docs`. */
function mockFindNewest(docs: Promise<unknown>): void {
  mockedCommentModel.find.mockReturnValue({ sort: () => ({ limit: () => ({ lean: () => docs }) }) });
}

/** A stored Gem document at UBC. */
function gemDoc(name: string): Record<string, unknown> {
  return {
    name,
    place: { name, latitude: 49.2606, longitude: -123.246, location: { type: 'Point', coordinates: [-123.246, 49.2606] } },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (UserModel as unknown as { findOne: jest.Mock }).findOne.mockReturnValue({ lean: () => Promise.resolve(TEST_USER_DOC) });
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
});

// Interface GET /gem/:pk/comments
describe('Mocked: GET /gem/:pk/comments', () => {
  // Mocked behavior: the Gem exists; CommentModel.find returns two comments
  // Input: GET request to /gem/abc/comments
  // Expected status code: 200
  // Expected behavior: the Gem is looked up as places/abc; only its comments are read
  // Expected output: [{ id, body, author?, authorName?, dateAdded, isCreator }, ...] in the order read (newest first),
  //                  without the Gem name; isCreator only on the signed-in user's own comment
  test('Gem with comments', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockFind(Promise.resolve([
      { gem: 'places/abc', commentId: 'c3', body: 'mine', author: TEST_USER_DOC.googleId, authorName: 'mermaid', createdAt: T2 },
      { gem: 'places/abc', commentId: 'c2', body: 'second', author: 'google-sub-9', authorName: 'kyoko', createdAt: T1 },
      { gem: 'places/abc', commentId: 'c1', body: 'first', createdAt: T1 },
    ]));

    const response = await request(createApp()).get('/gem/abc/comments').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { id: 'c3', body: 'mine', author: TEST_USER_DOC.googleId, authorName: 'mermaid', dateAdded: T2.toISOString().slice(0, 10), isCreator: true },
      { id: 'c2', body: 'second', author: 'google-sub-9', authorName: 'kyoko', dateAdded: T1.toISOString().slice(0, 10), isCreator: false },
      { id: 'c1', body: 'first', dateAdded: T1.toISOString().slice(0, 10), isCreator: false },
    ]);
    expect(mockedGemModel.exists).toHaveBeenCalledWith({ name: 'places/abc' });
    expect(mockedCommentModel.find).toHaveBeenCalledWith({ gem: 'places/abc' });
  });

  // Mocked behavior: the Gem exists; CommentModel.find returns nothing
  // Input: GET request to /gem/abc/comments
  // Expected status code: 200
  // Expected behavior: no state is changed
  // Expected output: []
  test('Gem without comments', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockFind(Promise.resolve([]));

    const response = await request(createApp()).get('/gem/abc/comments').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  // Mocked behavior: the Gem does not exist
  // Input: GET request to /gem/unknown/comments
  // Expected status code: 404
  // Expected behavior: comments are not read
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    mockedGemModel.exists.mockResolvedValue(null);

    const response = await request(createApp()).get('/gem/unknown/comments').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(mockedCommentModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: GET request whose pk is not a place ID (contains a space, a dot, or an encoded slash)
  // Expected status code: 400
  // Expected behavior: the DB is not queried
  // Expected output: { message: "Invalid Gem ID." }
  test.each(['a%20b', 'a.b', 'places%2Fabc'])('Invalid pk: %s', async (pk) => {
    const response = await request(createApp()).get(`/gem/${pk}/comments`).set('Authorization', bearer());

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem ID.' });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem exists; CommentModel.find rejects (e.g. DB unreachable)
  // Input: GET request to /gem/abc/comments
  // Expected status code: 500
  // Expected behavior: error is logged
  // Expected output: { message: "Get comments failed." }
  test('Database error', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockFind(Promise.reject(new Error('connection refused')));

    const response = await request(createApp()).get('/gem/abc/comments').set('Authorization', bearer());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get comments failed.' });
  });

  // Mocked behavior: none
  // Input: GET request to /gem/abc/comments without an Authorization header
  // Expected status code: 401
  // Expected behavior: nothing is read
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).get('/gem/abc/comments');

    expect(response.status).toBe(401);
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockedCommentModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists rejects (e.g. DB unreachable) while checking the Gem
  // Input: GET request to /gem/abc/comments
  // Expected status code: 500, not 404
  // Expected behavior: error is logged; comments are not read
  // Expected output: { message: "Get comments failed." }
  test('Database error while checking the Gem', async () => {
    mockedGemModel.exists.mockRejectedValue(new Error('connection refused'));

    const response = await request(createApp()).get('/gem/abc/comments').set('Authorization', bearer());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get comments failed.' });
    expect(mockedCommentModel.find).not.toHaveBeenCalled();
  });
});

// Interface POST /gem/:pk/comments
describe('Mocked: POST /gem/:pk/comments', () => {
  // Mocked behavior: the Gem exists; CommentModel.create succeeds
  // Input: POST request to /gem/abc/comments with { body: "  Great view!  " }
  // Expected status code: 201
  // Expected behavior: one comment is stored under places/abc with a new ID, the trimmed body, and the signed-in
  //                    user as author (with their display name)
  // Expected output: { id, body: "Great view!", author, authorName, dateAdded, isCreator: true }
  test('Valid comment', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.create.mockResolvedValue({});

    const response = await request(createApp()).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: '  Great view!  ' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      body: 'Great view!',
      author: TEST_USER_DOC.googleId,
      authorName: 'mermaid',
      dateAdded: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      isCreator: true,
    });
    expect(mockedCommentModel.create).toHaveBeenCalledWith({
      gem: 'places/abc',
      commentId: response.body.id,
      body: 'Great view!',
      author: TEST_USER_DOC.googleId,
      authorName: 'mermaid',
      createdAt: expect.any(Date),
    });
    // The full time is stored; the response gives only its UTC date.
    const [{ createdAt }] = mockedCommentModel.create.mock.calls[0] as unknown as [{ createdAt: Date }];
    expect(createdAt.toISOString().slice(0, 10)).toBe((response.body as { dateAdded: string }).dateAdded);
  });

  // Mocked behavior: the Gem exists; CommentModel.create succeeds; looking the Gem up for the live feed fails
  // Input: POST request to /gem/abc/comments with { body: "hello" }
  // Expected status code: 201
  // Expected behavior: the comment is stored; the feed failure is only logged
  // Expected output: { id, body: "hello", author, authorName }
  test('Live feed failure does not fail the comment', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.create.mockResolvedValue({});
    (GemModel as unknown as { findOne: jest.Mock }).findOne.mockReturnValue({ lean: () => Promise.reject(new Error('db down')) });
    const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await request(createApp()).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: 'hello' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ body: 'hello' });
    expect(mockedCommentModel.create).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('Live comment feed publish failed'));
  });

  // Mocked behavior: none
  // Input: POST request to /gem/abc/comments with a valid body but no Authorization header
  // Expected status code: 401
  // Expected behavior: nothing is read or stored
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).post('/gem/abc/comments').send({ body: 'hello' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: 'Unauthorized request.' });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockedCommentModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: POST request with no body, an empty body, or a comment body that is not a valid string
  // Expected status code: 400
  // Expected behavior: the DB is not touched
  // Expected output: { message: "Invalid comment body." }
  test.each([
    ['no body', undefined],
    ['empty body', {}],
    ['non-string body', { body: 37 }],
    ['blank body', { body: '   ' }],
    ['too long', { body: 'a'.repeat(257) }],
    ['control character', { body: 'bell\u0007' }],
  ])('Invalid body: %s', async (_label, payload) => {
    const req = request(createApp()).post('/gem/abc/comments').set('Authorization', bearer());
    const response = payload === undefined ? await req : await req.send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid comment body.' });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockedCommentModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: POST request whose pk is not a place ID
  // Expected status code: 400
  // Expected behavior: the DB is not touched
  // Expected output: { message: "Invalid Gem ID." }
  test('Invalid pk', async () => {
    const response = await request(createApp()).post('/gem/a.b/comments').set('Authorization', bearer()).send({ body: 'hello' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem ID.' });
    expect(mockedCommentModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem does not exist
  // Input: POST request to /gem/unknown/comments with a valid body
  // Expected status code: 404
  // Expected behavior: nothing is stored
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    mockedGemModel.exists.mockResolvedValue(null);

    const response = await request(createApp()).post('/gem/unknown/comments').set('Authorization', bearer()).send({ body: 'hello' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(mockedCommentModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem exists; CommentModel.create rejects (e.g. DB unreachable)
  // Input: POST request to /gem/abc/comments with a valid body
  // Expected status code: 500
  // Expected behavior: error is logged
  // Expected output: { message: "Add comment failed." }
  test('Database error', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.create.mockRejectedValue(new Error('connection refused'));

    const response = await request(createApp()).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: 'hello' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Add comment failed.' });
  });

  // Mocked behavior: GemModel.exists rejects (e.g. DB unreachable) while checking the Gem
  // Input: POST request to /gem/abc/comments with a valid body
  // Expected status code: 500, not 404
  // Expected behavior: error is logged; nothing is stored
  // Expected output: { message: "Add comment failed." }
  test('Database error while checking the Gem', async () => {
    mockedGemModel.exists.mockRejectedValue(new Error('connection refused'));

    const response = await request(createApp()).post('/gem/abc/comments').set('Authorization', bearer()).send({ body: 'hello' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Add comment failed.' });
    expect(mockedCommentModel.create).not.toHaveBeenCalled();
  });
});

// Interface DELETE /gem/:pk/comments/:commentId
describe('Mocked: DELETE /gem/:pk/comments/:commentId', () => {
  // Mocked behavior: the Gem exists; the comment was written by the signed-in user; deleteOne deletes it
  // Input: DELETE request to /gem/abc/comments/c1
  // Expected status code: 204
  // Expected behavior: only that comment, and only if the signed-in user wrote it, is deleted
  // Expected output: empty body
  test('Own comment', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.findOne.mockReturnValue({
      lean: () => Promise.resolve({ gem: 'places/abc', commentId: 'c1', body: 'hi', author: TEST_USER_DOC.googleId, createdAt: T1 }),
    });
    mockedCommentModel.deleteOne.mockResolvedValue({ deletedCount: 1 });

    const response = await request(createApp()).delete('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(mockedCommentModel.deleteOne).toHaveBeenCalledWith({ gem: 'places/abc', commentId: 'c1', author: TEST_USER_DOC.googleId });
  });

  // Mocked behavior: the Gem exists; the comment was written by someone else
  // Input: DELETE request to /gem/abc/comments/c1
  // Expected status code: 403
  // Expected behavior: nothing is deleted
  // Expected output: { message: "Not your comment." }
  test("Someone else's comment", async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.findOne.mockReturnValue({
      lean: () => Promise.resolve({ gem: 'places/abc', commentId: 'c1', body: 'hi', author: 'google-sub-9', createdAt: T1 }),
    });

    const response = await request(createApp()).delete('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ message: 'Not your comment.' });
    expect(mockedCommentModel.deleteOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem exists; the comment has no recorded author
  // Input: DELETE request to /gem/abc/comments/c1
  // Expected status code: 403
  // Expected behavior: nothing is deleted
  // Expected output: { message: "Not your comment." }
  test('Comment without author', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.findOne.mockReturnValue({
      lean: () => Promise.resolve({ gem: 'places/abc', commentId: 'c1', body: 'hi', createdAt: T1 }),
    });

    const response = await request(createApp()).delete('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(403);
    expect(mockedCommentModel.deleteOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem exists; it has no such comment
  // Input: DELETE request to /gem/abc/comments/nope
  // Expected status code: 404
  // Expected behavior: nothing is deleted
  // Expected output: { message: "No such comment." }
  test('No such comment', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });

    const response = await request(createApp()).delete('/gem/abc/comments/nope').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such comment.' });
    expect(mockedCommentModel.deleteOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: the comment is found, but deleteOne deletes nothing (a concurrent delete got there first)
  // Input: DELETE request to /gem/abc/comments/c1
  // Expected status code: 404
  // Expected behavior: answered as if this delete came second
  // Expected output: { message: "No such comment." }
  test('Deleted meanwhile', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.findOne.mockReturnValue({
      lean: () => Promise.resolve({ gem: 'places/abc', commentId: 'c1', body: 'hi', author: TEST_USER_DOC.googleId, createdAt: T1 }),
    });
    mockedCommentModel.deleteOne.mockResolvedValue({ deletedCount: 0 });

    const response = await request(createApp()).delete('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such comment.' });
  });

  // Mocked behavior: the Gem does not exist
  // Input: DELETE request to /gem/unknown/comments/c1
  // Expected status code: 404
  // Expected behavior: comments are not read
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    mockedGemModel.exists.mockResolvedValue(null);

    const response = await request(createApp()).delete('/gem/unknown/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(mockedCommentModel.findOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: DELETE request whose commentId is not a comment ID (a dot, an encoded slash)
  // Expected status code: 400
  // Expected behavior: the DB is not queried
  // Expected output: { message: "Invalid comment ID." }
  test.each(['a.b', 'a%2Fb'])('Invalid commentId: %s', async (commentId) => {
    const response = await request(createApp()).delete(`/gem/abc/comments/${commentId}`).set('Authorization', bearer());

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid comment ID.' });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: DELETE request whose pk is not a place ID
  // Expected status code: 400
  // Expected behavior: the DB is not queried
  // Expected output: { message: "Invalid Gem ID." }
  test('Invalid pk', async () => {
    const response = await request(createApp()).delete('/gem/a.b/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem ID.' });
  });

  // Mocked behavior: none
  // Input: DELETE request to /gem/abc/comments/c1 without an Authorization header
  // Expected status code: 401
  // Expected behavior: nothing is read or deleted
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).delete('/gem/abc/comments/c1');

    expect(response.status).toBe(401);
    expect(mockedCommentModel.deleteOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem exists; CommentModel.findOne rejects (e.g. DB unreachable)
  // Input: DELETE request to /gem/abc/comments/c1
  // Expected status code: 500
  // Expected behavior: error is logged; nothing is deleted
  // Expected output: { message: "Delete comment failed." }
  test('Database error', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedCommentModel.findOne.mockReturnValue({ lean: () => Promise.reject(new Error('connection refused')) });
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await request(createApp()).delete('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Delete comment failed.' });
    expect(mockedCommentModel.deleteOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: PUT request to /gem/abc/comments/c1
  // Expected status code: 405
  // Expected behavior: nothing is read or changed
  // Expected output: Allow: DELETE
  test('Other method', async () => {
    const response = await request(createApp()).put('/gem/abc/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(405);
    expect(response.headers.allow).toBe('DELETE');
  });
});

// Interface GET /comments/newest
describe('Mocked: GET /comments/newest', () => {
  // Mocked behavior: one Gem near the user; CommentModel returns two of its comments, one by the signed-in user
  // Input: GET request to /comments/newest?lat=49.2606&lng=-123.246&radius=1000&limit=5
  // Expected status code: 200
  // Expected behavior: comments are read only for the Gems near the user, newest first, at most 5
  // Expected output: [{ gem, comment }, ...] in the order read, each comment with dateAdded and isCreator
  test('Comments near the user', async () => {
    mockedGemModel.find
      .mockReturnValueOnce({ lean: () => Promise.resolve([{ name: 'places/abc' }]) }) // Gems near the user
      .mockReturnValueOnce({ lean: () => Promise.resolve([gemDoc('places/abc')]) }); // those Gems, loaded
    const limit = jest.fn().mockReturnValue({
      lean: () => Promise.resolve([
        { gem: 'places/abc', commentId: 'c2', body: 'new', author: TEST_USER_DOC.googleId, authorName: 'mermaid', createdAt: T2 },
        { gem: 'places/abc', commentId: 'c1', body: 'old', author: 'google-sub-9', authorName: 'kyoko', createdAt: T1 },
      ]),
    });
    const sort = jest.fn().mockReturnValue({ limit });
    mockedCommentModel.find.mockReturnValue({ sort });

    const response = await request(createApp())
      .get('/comments/newest?lat=49.2606&lng=-123.246&radius=1000&limit=5')
      .set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        gem: expect.objectContaining({ name: 'places/abc' }),
        comment: { id: 'c2', body: 'new', author: TEST_USER_DOC.googleId, authorName: 'mermaid', dateAdded: T2.toISOString().slice(0, 10), isCreator: true },
      },
      {
        gem: expect.objectContaining({ name: 'places/abc' }),
        comment: { id: 'c1', body: 'old', author: 'google-sub-9', authorName: 'kyoko', dateAdded: T1.toISOString().slice(0, 10), isCreator: false },
      },
    ]);
    expect(mockedCommentModel.find).toHaveBeenCalledWith({ gem: { $in: ['places/abc'] } });
    expect(sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(limit).toHaveBeenCalledWith(5);
  });

  // Mocked behavior: no Gems near the user
  // Input: GET request to /comments/newest?lat=49.2606&lng=-123.246
  // Expected status code: 200
  // Expected behavior: comments are not read
  // Expected output: []
  test('No Gems nearby', async () => {
    mockedGemModel.find.mockReturnValueOnce({ lean: () => Promise.resolve([]) });

    const response = await request(createApp()).get('/comments/newest?lat=49.2606&lng=-123.246').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
    expect(mockedCommentModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: CommentModel returns a comment whose Gem is no longer stored
  // Input: GET request to /comments/newest (no location: comments anywhere)
  // Expected status code: 200
  // Expected behavior: comments are read without a Gem filter; the orphan is left out
  // Expected output: []
  test('Anywhere, orphan comment left out', async () => {
    mockFindNewest(Promise.resolve([{ gem: 'places/gone', commentId: 'c1', body: 'x', createdAt: T1 }]));
    mockedGemModel.find.mockReturnValueOnce({ lean: () => Promise.resolve([]) });

    const response = await request(createApp()).get('/comments/newest').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
    expect(mockedCommentModel.find).toHaveBeenCalledWith({});
  });

  // Mocked behavior: none
  // Input: GET request with only lat, an out-of-range radius, or a limit over 50
  // Expected status code: 400
  // Expected behavior: the DB is not queried
  // Expected output: the matching { message }
  test.each([
    ['?lat=49.26', 'Invalid location.'],
    ['?lat=49.26&lng=-123.25&radius=50001', 'Invalid radius.'],
    ['?limit=51', 'Invalid limit.'],
  ])('Invalid query %s', async (query, message) => {
    const response = await request(createApp()).get(`/comments/newest${query}`).set('Authorization', bearer());

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
    expect(mockedCommentModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: GET request to /comments/newest without an Authorization header
  // Expected status code: 401
  // Expected behavior: nothing is read
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).get('/comments/newest');

    expect(response.status).toBe(401);
    expect(mockedCommentModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: CommentModel.find rejects (e.g. DB unreachable)
  // Input: GET request to /comments/newest
  // Expected status code: 500
  // Expected behavior: error is logged
  // Expected output: { message: "Get comments failed." }
  test('Database error', async () => {
    mockFindNewest(Promise.reject(new Error('connection refused')));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await request(createApp()).get('/comments/newest').set('Authorization', bearer());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get comments failed.' });
  });
});
