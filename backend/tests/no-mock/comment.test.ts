import request from 'supertest';

import { createApp } from '../../src/app';
import { CommentModel } from '../../src/models/commentModel';
import { DB_START_TIMEOUT_MS, DOWNTOWN, UBC, clearDb, seedGem, seedUser, startDb, stopDb } from '../helpers/db';
import { TEST_USER_ID, bearer } from '../helpers/auth';

beforeAll(startDb, DB_START_TIMEOUT_MS);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await seedGem('cafe', UBC);
  await seedUser();
});

// Interface POST /gem/:pk/comments
describe('Unmocked: POST /gem/:pk/comments', () => {
  // Input: POST /gem/cafe/comments with { body: "  Great view!  " }
  // Expected status code: 201
  // Expected behavior: the comment is stored under places/cafe with the trimmed body and the signed-in user as author
  // Expected output: { id, body: "Great view!", author, authorName }
  test('Valid comment', async () => {
    const response = await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: '  Great view!  ' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String), body: 'Great view!', author: TEST_USER_ID, authorName: 'mermaid', dateAdded: expect.any(String), isCreator: true,
    });
    const { dateAdded } = response.body as { dateAdded: string };
    // Today's date in UTC (or yesterday's, if the test ran across midnight).
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    expect([today, yesterday]).toContain(dateAdded);
    expect(await CommentModel.findOne({ gem: 'places/cafe', commentId: response.body.id }).lean())
      .toMatchObject({ body: 'Great view!', author: TEST_USER_ID, authorName: 'mermaid' });
  });

  // Input: POST /gem/cafe/comments with a valid body but no token
  // Expected status code: 401
  // Expected behavior: nothing is stored
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).post('/gem/cafe/comments').send({ body: 'hello' });

    expect(response.status).toBe(401);
    expect(await CommentModel.countDocuments()).toBe(0);
  });

  // Input: POST /gem/unknown/comments with a valid body
  // Expected status code: 404
  // Expected behavior: nothing is stored
  // Expected output: { message: "No such Gem." }
  test('Unknown Gem', async () => {
    const response = await request(createApp()).post('/gem/unknown/comments').set('Authorization', bearer()).send({ body: 'hello' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(await CommentModel.countDocuments()).toBe(0);
  });

  // Input: POST /gem/cafe/comments with a blank body
  // Expected status code: 400
  // Expected behavior: nothing is stored
  // Expected output: { message: "Invalid comment body." }
  test('Invalid body', async () => {
    const response = await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: '   ' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid comment body.' });
    expect(await CommentModel.countDocuments()).toBe(0);
  });
});

// Interface GET /gem/:pk/comments
describe('Unmocked: GET /gem/:pk/comments', () => {
  // Input: three comments posted to places/cafe in order, one to another Gem
  // Expected status code: 200
  // Expected behavior: only places/cafe's comments, newest first
  // Expected output: [third, second, first]
  test('Comments newest first', async () => {
    await seedGem('other', UBC);
    for (const body of ['first', 'second', 'third']) {
      await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body });
    }
    await request(createApp()).post('/gem/other/comments').set('Authorization', bearer()).send({ body: 'elsewhere' });

    const response = await request(createApp()).get('/gem/cafe/comments').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body.map((c: { body: string }) => c.body)).toEqual(['third', 'second', 'first']);
  });

  // Input: one comment by the signed-in user and one by another user, read by the signed-in user
  // Expected status code: 200
  // Expected behavior: isCreator tells the two apart; both have a dateAdded that is a date only (YYYY-MM-DD)
  // Expected output: [{ ...other, isCreator: false }, { ...mine, isCreator: true }]
  test('isCreator and dateAdded', async () => {
    await seedUser('google-sub-other', 'kyoko');
    await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'mine' });
    await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer('google-sub-other')).send({ body: 'theirs' });

    const response = await request(createApp()).get('/gem/cafe/comments').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({ body: 'theirs', author: 'google-sub-other', isCreator: false }),
      expect.objectContaining({ body: 'mine', author: TEST_USER_ID, isCreator: true }),
    ]);
    for (const comment of response.body as { dateAdded: string }[]) {
      expect(comment.dateAdded).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(comment.dateAdded).toISOString().slice(0, 10)).toBe(comment.dateAdded);
    }
  });

  // Input: GET /gem/cafe/comments without a token
  // Expected status code: 401
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).get('/gem/cafe/comments');

    expect(response.status).toBe(401);
  });

  // Input: GET /gem/cafe/comments with no comments
  // Expected status code: 200
  // Expected output: []
  test('No comments', async () => {
    const response = await request(createApp()).get('/gem/cafe/comments').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  // Input: GET /gem/unknown/comments
  // Expected status code: 404
  // Expected output: { message: "No such Gem." }
  test('Unknown Gem', async () => {
    const response = await request(createApp()).get('/gem/unknown/comments').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
  });
});

// Interface DELETE /gem/:pk/comments/:commentId
describe('Unmocked: DELETE /gem/:pk/comments/:commentId', () => {
  // Input: the signed-in user deletes their own comment
  // Expected status code: 204
  // Expected behavior: the comment is gone; the Gem's other comments stay
  // Expected output: empty body
  test('Own comment', async () => {
    const mine = await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'mine' });
    await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'keep' });

    const response = await request(createApp()).delete(`/gem/cafe/comments/${mine.body.id}`).set('Authorization', bearer());

    expect(response.status).toBe(204);
    expect(await CommentModel.find({ gem: 'places/cafe' }).distinct('body')).toEqual(['keep']);
  });

  // Input: another user tries to delete the signed-in user's comment
  // Expected status code: 403
  // Expected behavior: nothing is deleted
  // Expected output: { message: "Not your comment." }
  test("Someone else's comment", async () => {
    await seedUser('google-sub-other', 'kyoko');
    const mine = await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'mine' });

    const response = await request(createApp()).delete(`/gem/cafe/comments/${mine.body.id}`).set('Authorization', bearer('google-sub-other'));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ message: 'Not your comment.' });
    expect(await CommentModel.countDocuments()).toBe(1);
  });

  // Input: the same comment deleted twice
  // Expected status code: 204, then 404
  // Expected output: { message: "No such comment." } the second time
  test('Already deleted', async () => {
    const mine = await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'mine' });
    await request(createApp()).delete(`/gem/cafe/comments/${mine.body.id}`).set('Authorization', bearer());

    const again = await request(createApp()).delete(`/gem/cafe/comments/${mine.body.id}`).set('Authorization', bearer());

    expect(again.status).toBe(404);
    expect(again.body).toEqual({ message: 'No such comment.' });
  });

  // Input: a comment's ID used on a different Gem
  // Expected status code: 404
  // Expected behavior: comment IDs are only unique within their Gem, so nothing is deleted
  // Expected output: { message: "No such comment." }
  test('Comment on another Gem', async () => {
    await seedGem('other', UBC);
    const mine = await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'mine' });

    const response = await request(createApp()).delete(`/gem/other/comments/${mine.body.id}`).set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(await CommentModel.countDocuments()).toBe(1);
  });

  // Input: DELETE on an unknown Gem
  // Expected status code: 404
  // Expected output: { message: "No such Gem." }
  test('Unknown Gem', async () => {
    const response = await request(createApp()).delete('/gem/unknown/comments/c1').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
  });
});

// Interface GET /comments/newest
describe('Unmocked: GET /comments/newest', () => {
  // Input: comments on the cafe (UBC) and a tower downtown, read from UBC within 1 km
  // Expected status code: 200
  // Expected behavior: only comments on Gems near the user, newest first, each with its Gem
  // Expected output: [{ gem: cafe, comment: second }, { gem: cafe, comment: first }]
  test('Comments near the user', async () => {
    await seedGem('tower', DOWNTOWN);
    for (const body of ['first', 'second']) {
      await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body });
    }
    await request(createApp()).post('/gem/tower/comments').set('Authorization', bearer()).send({ body: 'downtown' });

    const response = await request(createApp())
      .get('/comments/newest')
      .query({ lat: UBC.latitude, lng: UBC.longitude, radius: 1000 })
      .set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { gem: expect.objectContaining({ name: 'places/cafe' }), comment: expect.objectContaining({ body: 'second', isCreator: true }) },
      { gem: expect.objectContaining({ name: 'places/cafe' }), comment: expect.objectContaining({ body: 'first', isCreator: true }) },
    ]);
  });

  // Input: comments on two Gems, no location, limit 2
  // Expected status code: 200
  // Expected behavior: the 2 newest comments anywhere, across Gems
  // Expected output: [c3 on tower, c2 on cafe]
  test('Anywhere, with a limit', async () => {
    await seedGem('tower', DOWNTOWN);
    await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'c1' });
    await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'c2' });
    await request(createApp()).post('/gem/tower/comments').set('Authorization', bearer()).send({ body: 'c3' });

    const response = await request(createApp()).get('/comments/newest').query({ limit: 2 }).set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body.map((c: { gem: { name: string }; comment: { body: string } }) => [c.gem.name, c.comment.body]))
      .toEqual([['places/tower', 'c3'], ['places/cafe', 'c2']]);
  });

  // Input: a deleted comment
  // Expected status code: 200
  // Expected behavior: deleted comments are not listed
  // Expected output: []
  test('Deleted comment not listed', async () => {
    const mine = await request(createApp()).post('/gem/cafe/comments').set('Authorization', bearer()).send({ body: 'gone' });
    await request(createApp()).delete(`/gem/cafe/comments/${mine.body.id}`).set('Authorization', bearer());

    const response = await request(createApp()).get('/comments/newest').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  // Input: GET /comments/newest without a token
  // Expected status code: 401
  test('Not signed in', async () => {
    const response = await request(createApp()).get('/comments/newest');

    expect(response.status).toBe(401);
  });
});
