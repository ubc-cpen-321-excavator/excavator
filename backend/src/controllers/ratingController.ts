import { isValidStars } from "../domain/rating";
import express, { type Request, type Response } from "express";
import { currentUser } from "../services/userService";
import type GemService from "../services/gemService";
import RatingService from "../services/ratingService";
import type { ParamsDictionary } from "express-serve-static-core";
import { InvalidStarsError, NotFoundError } from "../errors";
import { asyncHandler, methodNotAllowed } from "../utils/http";
import { userService } from "./userController";
import { feedService, publishSafely } from "./feedController";
import { bodyOf, gemNameParam } from "./requestParams";

/** Route parameters inherited from the parent route `/gem/:pk`; `pk` is the Gem's place ID. */
interface GemParams extends ParamsDictionary {
  pk: string;
}

/**
 * Makes the router for the signed-in user's rating of a Gem, to be nested in the Gem router at `/:pk/rating`.
 * Every route requires login (`Authorization: Bearer <token>`).
 *
 * @param gemService the app's Gem service, used to check the Gem exists and rescore it.
 * @returns a router with `mergeParams`, so its handlers see the parent's `:pk`.
 */
export function createRatingRouter(gemService: GemService): express.Router {
  const ratingRouter = express.Router({ mergeParams: true });
  const ratingService = new RatingService(gemService);

  ratingRouter.use(userService.reqJwt);

  /**
   * GET /gem/:pk/rating
   *
   * Gets the signed-in user's rating of the Gem whose place ID is `pk`.
   * - 200 `{ stars }`
   * - 400 `{ message: 'Invalid Gem ID.' }`: `pk` is not a place ID.
   * - 401 `{ message }`: not signed in.
   * - 404 `{ message: 'No such Gem.' }` or `{ message: 'No rating.' }`: the Gem doesn't exist, or the user hasn't rated it.
   * - 500 `{ message: 'Get rating failed.' }`: database error.
   */
  ratingRouter.get('/', asyncHandler(async (req: Request<GemParams>, res: Response) => {
    const gem = gemNameParam(req.params.pk);
    const stars = await ratingService.getRating(currentUser(req).id, gem);
    if (stars === undefined) throw new NotFoundError('No rating.');
    res.json({ stars });
  }, 'Get rating failed.'));

  /**
   * PUT /gem/:pk/rating with JSON body `{ stars }`
   *
   * Sets the signed-in user's 1–5 star rating of the Gem whose place ID is `pk`, replacing any
   * earlier one. The Gem's GemScore is recomputed, and the updated Gem is pushed to live-feed
   * clients near it as `{ type: 'gem.updated', gem }`.
   * - 200 `{ stars, gem }`: `gem` with its new `ratingCount`, `ratingAverage` and `score`.
   * - 400 `{ message: 'Invalid Gem ID.' }` or `{ message: 'Invalid stars.' }`: `stars` is not a number divisible by 0.5 between 1 and 5.
   * - 401 `{ message }`: not signed in.
   * - 404 `{ message: 'No such Gem.' }`: nothing is stored.
   * - 500 `{ message: 'Rate Gem failed.' }`: database error.
   */
  ratingRouter.put('/', asyncHandler(async (req: Request<GemParams>, res: Response) => {
    const gem = gemNameParam(req.params.pk);
    const { stars } = bodyOf(req);
    if (!isValidStars(stars)) throw new InvalidStarsError();

    const updated = await ratingService.rate(currentUser(req).id, gem, stars);
    publishSafely(() => { feedService.publishGemUpdated(updated); });
    res.json({ stars, gem: updated });
  }, 'Rate Gem failed.'));

  ratingRouter.all('/', methodNotAllowed(['GET', 'PUT']));

  return ratingRouter;
}
