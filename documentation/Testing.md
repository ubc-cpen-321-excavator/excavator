# Testing

## 1. Change History

| **Change Date**   | **Modified Sections** | **Rationale** |
| ----------------- | --------------------- | ------------- |
| 2026-10-31 | 2.1, 2.2, 2.5 | Listed every backend interface's test groups, how to run them, and the CI workflow. |
| 2026-10-31 | 3 | Added the two non-functional requirement tests and how they verify the requirements. |
| 2026-11-03 | 2.3, 2.4, 2.5 | Added the coverage of the mocked, unmocked and combined interface tests, and why the remaining lines are not covered. Coverage now maps to the TypeScript source lines (source maps enabled for the tests). |
| 2026-11-17 | 2.1 | Added the tests of `GET /gem/:pk/photo`; updated the gem test locations. |
| 2026-11-18 | 2.1 | `POST /user/favorites` tests expect the whole gem; updated the favorites test locations. |
| 2026-11-18 | 2.1, 2.4 | Added a test of two users rating a gem at once (`PUT /gem/:pk/rating`, found in peer review); updated the rating test locations and the uncovered line in `ratingService.ts`. |
| 2026-11-18 | 2.1.2, 2.3, 2.4, 2.5, 3.2 | Re-ran every backend test on the current code: new coverage screenshots and numbers, uncovered lines updated after `gemService.ts` was split into five files, two new mocked tests of `GET /gem/:pk/photo` for Google failing while it looks up or searches for the photo (those lines were not covered before), and new non-functional requirement logs. |
| 2026-11-18 | 4.1, 4.2 | Replaced the template with the front-end end-to-end tests: where they are, how to run them, and the expected behaviours of Add a Gem, Make comments, Mark a Gem as favorite and Remove a favorite. |
| 2026-11-27 | 4.1, 4.2 | Added three Make comments tests (Send disabled on an empty field, the empty-list message, the field's 256-character limit), the phone setup and how to rerun one test, the data each run creates, User B's manual step for Add a Gem, and the scenarios left out with their reasons. |
| 2026-11-29 | 4.1, 4.2, 4.3 | Added the four Contribute to GemScore tests (Submit and Cancel appear, the submitted rating is shown, the Gem Score updates, Cancel restores the rating), User B's manual step for live Gem Score updates, the scenarios left out with their reasons, and a new section for the known bugs the tests found. |
| 2026-12-01 | 4.1, 4.2, 4.3 | Followed the updated Use Cases 3 and 5. Contribute to GemScore: replaced the Gem Score update test with `ratingStaysAfterReopening` (the rating stays after the gem is reopened, step 4), mapped `cancelRestoresPreviousRating` to success scenario 2 (cancel a rating), updated the scenario steps, and removed the Gem Score bar from the known bugs (accepted behaviour). Add a Gem: `addNewGem` now also checks that the added place is no longer in the list of places (step 4). Make comments: 2b1 now matches the app's "No comments yet!", and the steps say "Send" instead of "Post". UC3 step 4 now says the stars show the gem's updated rating. The UC1 5e left-out row matches the spec, and its 5a row points to the new step 4 check. The Favorites tests are marked as additional tests without numbered steps, since Favorites has no formal use case. |
| 2026-12-01 | 4.2, 4.3 | Followed the new Discovery UI. Add a Gem: `addNewGem` waits for the map's loading screen before tapping "Add gem", confirms the place in the new "Add gem: &lt;place&gt;?" dialog, checks that the new gem's info sheet opens with the place's name, and closes it before going to the Dashboard. Make comments: the Send button fix is merged, so `sendDisabledWhenFieldEmpty` is expected to pass. Known bugs: the Send button bug is marked as fixed, and the Dashboard gem card that doesn't open the info sheet after a fresh app start is added. |
| 2026-12-01 | 4.1, 4.2 | `showsNoCommentsMessage`, `addGemAsFavorite`, `removeGemFromFavorites` and `ratingStaysAfterReopening` now use the newest gem, which `addNewGem` has just added, instead of asking the backend for the gems near the phone's location (some phones gave the tests no location fix). Documented the run order, that the suite must run in that order, and that `addNewGem` must run first when rerunning these tests on their own; updated their setup steps. `showsNoCommentsMessage` now runs before `addCommentToExistingGem`, which comments on the same gem. |
| 2026-12-02 | 2.1.1 | API table: added `PATCH /user/me`, `DELETE /gem/:pk/comments/:commentId`, `GET /comments/newest` and `WebSocket /feed/comments` (with a new mocked group, `tests/mock/commentFeed.test.ts`), and pointed every link at its current `describe` line. |
| 2026-12-02 | 4.1, 4.2 | Added the Sign out tests (`SignOutE2ETest`: signing out, and cancelling it). |
| 2026-12-02 | 2.1, 2.5 | Rater credibility: `PUT /gem/:pk/rating` tests now also cover the credibility-weighted Gem Score (mocked, and "Credibility weighs down an outlier" without mocks, which runs the hourly update on a real database); updated the rating test locations, its mocked components and the uncovered lines of `gemService.ts`, `gem.ts`, `gemRepo.ts`, `commentService.ts` and `ratingService.ts`. The algorithm has its own unit tests in `tests/unit/credibility.test.ts`. |
| 2026-12-02 | 4.1, 4.2, 4.3 | Added the View a Gem photo tests (`GemPhotoE2ETest`: the photo or "No photo" on the Dashboard card and on the info sheet). |
| 2026-12-02 | 4.1, 4.2 | Sign out moved to the navigation bar: new `signOutIconOnEveryScreen`, the sign-out steps tap the navigation bar icon, and signing in again is a manual check. |
| 2026-12-02 | 4.2 | Mark a Gem as favorite and Remove a favorite: the star now changes only once the server has saved the change, so a failed add or removal leaves it as it was. |
| 2026-12-02 | 4.2 | Contribute to GemScore, step 5: followed the updated use case. User A checks that their own sheet shows the new Gem Score right after Submit; User B sees it after reopening the gem, not live. |
| 2026-12-02 | 4.1, 4.2, 4.3 | Favorites is now a feature section mapped to the new Use Case 6 (Manage favorites) instead of additional tests: numbered steps for `addGemAsFavorite` and `removeGemFromFavorites` (success scenario 2), the new tests `longPressRemoveConfirm` (steps 3–8), `longPressRemoveCancel` (7a) and `favoritesNewestFirst` (step 4, newest first), and the scenarios left out. |
| 2026-12-02 | 4.2 | Followed the error messages of the updated use cases: Add a Gem 4c now also covers server and network failures, Make comments 3a1 names the "Send Comment" button, and the Add a Gem test expects "No gem candidates found! Check back later" (the app's typo is fixed). |
| 2026-12-02 | 2.1 | Comment tests expect `dateAdded` as a date only (`YYYY-MM-DD`); updated the comment test locations and the uncovered lines of `commentService.ts` (47–48, 219). |
| 2026-12-02 | 4.1, 4.2 | Added the Delete a comment tests (Use Case 7): `deleteOwnComment` (steps 1–6) and `cancelDeleteKeepsComment` (5a), and the scenarios left out. The run order lists every test in each file. |
| 2026-12-02 | 2.1, 2.5, 4.2 | Backend refactor (errors, layers, names): updated the describe-group locations that had moved, and the uncovered lines for the new file layout (`domain/`, `repositories/`, `userService.ts`, `errors.ts`). Add a Gem 4a: the app no longer loses the selected filters. |
| 2026-12-02 | 2.1, 2.5, 3.2 | `GET /gem/nearby` has no default limit: new test "No limit by default", the map speed test asks for every gem within 5 km (new log), and updated test and line locations. |
| 2026-12-03 | 4.1, 4.2 | Front-end run on a physical phone (22 of 25 passed): removed `commentsNewestFirst` (team decision). `signOut` is now `signOutLast` and is the last of the 24 tests: the run scripts run `SignOutE2ETest` after every other file and its tests in name order, since signing out left the next test on the sign-in screen. The prerequisites and run instructions say to sign in again before each run. Opening the Dashboard now waits up to 30 s and, if it fails, says what is on screen. |
| 2026-12-03 | 4.1 | Make comments data: the app can delete comments now, so `deleteOwnComment` and `cancelDeleteKeepsComment` delete theirs; `addCommentToExistingGem` and `postedCommentShowsAuthorOnTop` each leave one, so a full run creates one gem and two comments. |
| 2026-12-03 | 4.1, 4.2 | Dashboard and Favorites UI changes: the Favorites screen no longer shows "Your favorites:", so the tests find each screen by its title ("Dashboard", "Favorites") and print the Compose semantics tree if it doesn't appear; updated the affected test steps and the launch failure message. Removed `signOutIconOnEveryScreen` (team decision); the run has 23 tests. |
| 2026-12-03 | 4.1, 4.2 | Documented `postedCommentShowsAuthorOnTop`, `sendDisabledForSpacesOnly` and `cancelSendsNothing`, which were in the run but not described. `addCommentToExistingGem` follows Use Case 5 (newest first, the comment added at the top, "Send Comment"). Corrected the rating notes (Cancel sending nothing is now checked; the star bar allows half stars from 1 to 5 and can't go below 1), the spelling of "No gem candidates found! Check back later", and the reason Add a Gem 5b is left out (the app sends the User's own location). The Favorites steps follow the updated Use Case 6 ("Favorites" screen). |
| 2026-12-03 | 4.1, 4.2, 4.3 | Final front-end run on a physical Android phone against the deployed backend: all 23 tests passed. Added the run's summary and results table (4.1), replaced each test's log placeholder, screenshot or note with its result and its block from the run's log (4.2), and marked the two open known bugs as fixed: Cancel restoring the unrounded average, and the Dashboard gem card not opening the info sheet after a fresh start (4.2, 4.3). |
| 2026-12-03 | 2.1, 2.3, 2.4, 2.5, 3.2 | Re-ran every backend test on commit `9ff979f` (all pass; the 7 tests that call the real Google Places API are skipped without a key): new commit hash, coverage numbers and screenshots for the mocked (192 tests), unmocked (102) and combined (294) runs, and a screenshot for the combined run in 2.5. Corrected the two `tests/no-mock/auth.test.ts` links, which pointed one line below their `describe`, the uncovered lines of `userService.ts` (shifted by the refactor) and the branch-only gaps. New non-functional requirement logs. |

---

## 2. Back-end Test Specification: APIs

### 2.1. Locations of Back-end Tests and Instructions to Run Them

#### 2.1.1. Tests

Every interface has one `describe` group without mocks (real app, real in-memory MongoDB) and one with mocks (database, Google and the login check's user lookup replaced to force errors and edge cases). Each test is annotated with its input, expected status code, expected behavior, expected output and, for mocked tests, what the mock does. Unit tests of the services and of the GemScore and distance calculations are in `backend/tests/unit/`.

The no-mock tests that call the real Google Places API (marked "with Google Places") run only when `GOOGLE_API_KEY` is set; without it they are skipped, and the same behavior is covered with Google mocked.

| **Interface** | **Describe Group Location, No Mocks** | **Describe Group Location, With Mocks** | **Mocked Components** |
| --- | --- | --- | --- |
| **GET /gem** | [`tests/no-mock/gem.test.ts#L32`](../backend/tests/no-mock/gem.test.ts#L32) | [`tests/mock/gem.test.ts#L66`](../backend/tests/mock/gem.test.ts#L66) | gems collection |
| **POST /gem** | [`tests/no-mock/gem.test.ts#L76`](../backend/tests/no-mock/gem.test.ts#L76), [`tests/no-mock/gem.test.ts#L128`](../backend/tests/no-mock/gem.test.ts#L128) | [`tests/mock/gem.test.ts#L196`](../backend/tests/mock/gem.test.ts#L196), [`tests/mock/gem.test.ts#L312`](../backend/tests/mock/gem.test.ts#L312), [`tests/mock/gem.test.ts#L350`](../backend/tests/mock/gem.test.ts#L350) | gems collection, users collection (login check), Google Places API |
| **GET /gem/nearby** | [`tests/no-mock/gem.test.ts#L170`](../backend/tests/no-mock/gem.test.ts#L170) | [`tests/mock/gem.test.ts#L421`](../backend/tests/mock/gem.test.ts#L421) | gems collection |
| **GET /gem/within** | [`tests/no-mock/gem.test.ts#L240`](../backend/tests/no-mock/gem.test.ts#L240) | [`tests/mock/gem.test.ts#L493`](../backend/tests/mock/gem.test.ts#L493) | gems collection |
| **GET /gem/newest** | [`tests/no-mock/gem.test.ts#L283`](../backend/tests/no-mock/gem.test.ts#L283) | [`tests/mock/gem.test.ts#L546`](../backend/tests/mock/gem.test.ts#L546) | gems collection |
| **GET /gem/:pk/photo** | [`tests/no-mock/gem.test.ts#L352`](../backend/tests/no-mock/gem.test.ts#L352), [`tests/no-mock/gem.test.ts#L382`](../backend/tests/no-mock/gem.test.ts#L382) | [`tests/mock/gemPhoto.test.ts#L52`](../backend/tests/mock/gemPhoto.test.ts#L52) | gems collection, Google Places API |
| **GET /gem/:pk/comments** | [`tests/no-mock/comment.test.ts#L75`](../backend/tests/no-mock/comment.test.ts#L75) | [`tests/mock/comment.test.ts#L71`](../backend/tests/mock/comment.test.ts#L71) | comments collection, gems collection, users collection (login check) |
| **POST /gem/:pk/comments** | [`tests/no-mock/comment.test.ts#L17`](../backend/tests/no-mock/comment.test.ts#L17) | [`tests/mock/comment.test.ts#L186`](../backend/tests/mock/comment.test.ts#L186) | comments collection, gems collection, users collection (login check) |
| **DELETE /gem/:pk/comments/:commentId** | [`tests/no-mock/comment.test.ts#L146`](../backend/tests/no-mock/comment.test.ts#L146) | [`tests/mock/comment.test.ts#L336`](../backend/tests/mock/comment.test.ts#L336) | comments collection, gems collection, users collection (login check) |
| **GET /comments/newest** | [`tests/no-mock/comment.test.ts#L215`](../backend/tests/no-mock/comment.test.ts#L215) | [`tests/mock/comment.test.ts#L508`](../backend/tests/mock/comment.test.ts#L508) | comments collection, gems collection, users collection (login check) |
| **PUT /gem/:pk/rating** | [`tests/no-mock/rating.test.ts#L29`](../backend/tests/no-mock/rating.test.ts#L29) | [`tests/mock/rating.test.ts#L62`](../backend/tests/mock/rating.test.ts#L62) | ratings collection, gems collection, users collection (login check, raters' credibility), Live Feed |
| **GET /gem/:pk/rating** | [`tests/no-mock/rating.test.ts#L163`](../backend/tests/no-mock/rating.test.ts#L163) | [`tests/mock/rating.test.ts#L196`](../backend/tests/mock/rating.test.ts#L196) | ratings collection, gems collection, users collection (login check) |
| **GET /place/nearby** | [`tests/no-mock/place.test.ts#L11`](../backend/tests/no-mock/place.test.ts#L11), [`tests/no-mock/place.test.ts#L34`](../backend/tests/no-mock/place.test.ts#L34) | [`tests/mock/place.test.ts#L40`](../backend/tests/mock/place.test.ts#L40) | Google Places API, gems collection |
| **POST /user/auth/google** | [`tests/no-mock/auth.test.ts#L15`](../backend/tests/no-mock/auth.test.ts#L15) | [`tests/mock/auth.test.ts#L35`](../backend/tests/mock/auth.test.ts#L35) | Google Sign-In, users collection |
| **Login check (`reqJwt`, all routes requiring login)** | [`tests/no-mock/auth.test.ts#L47`](../backend/tests/no-mock/auth.test.ts#L47) | [`tests/mock/auth.test.ts#L119`](../backend/tests/mock/auth.test.ts#L119) | users collection |
| **GET /user/me** | [`tests/no-mock/profile.test.ts#L16`](../backend/tests/no-mock/profile.test.ts#L16) | [`tests/mock/auth.test.ts#L119`](../backend/tests/mock/auth.test.ts#L119) | users collection |
| **PATCH /user/me** | [`tests/no-mock/profile.test.ts#L39`](../backend/tests/no-mock/profile.test.ts#L39) | [`tests/mock/auth.test.ts#L146`](../backend/tests/mock/auth.test.ts#L146) | users collection |
| **GET /user/favorites** | [`tests/no-mock/favorite.test.ts#L85`](../backend/tests/no-mock/favorite.test.ts#L85) | [`tests/mock/favorite.test.ts#L69`](../backend/tests/mock/favorite.test.ts#L69) | favorites collection, gems collection, users collection (login check) |
| **POST /user/favorites** | [`tests/no-mock/favorite.test.ts#L32`](../backend/tests/no-mock/favorite.test.ts#L32) | [`tests/mock/favorite.test.ts#L147`](../backend/tests/mock/favorite.test.ts#L147) | favorites collection, gems collection, users collection (login check) |
| **DELETE /user/favorites/:placeId** | [`tests/no-mock/favorite.test.ts#L120`](../backend/tests/no-mock/favorite.test.ts#L120) | [`tests/mock/favorite.test.ts#L244`](../backend/tests/mock/favorite.test.ts#L244) | favorites collection, users collection (login check) |
| **WebSocket /feed** | [`tests/no-mock/feed.test.ts#L41`](../backend/tests/no-mock/feed.test.ts#L41) | [`tests/mock/feed.test.ts#L73`](../backend/tests/mock/feed.test.ts#L73) | gems collection, users collection, Google Places API (gems are added through POST /gem) |
| **WebSocket /feed/comments** | [`tests/no-mock/commentFeed.test.ts#L50`](../backend/tests/no-mock/commentFeed.test.ts#L50) | [`tests/mock/commentFeed.test.ts#L88`](../backend/tests/mock/commentFeed.test.ts#L88) | comments collection, gems collection, users collection (comments are added and deleted through the comment routes) |

#### 2.1.2. Commit Hash Where Tests Run

`9ff979f562a8209130f7f473428095a8adde08ef`

#### 2.1.3. Explanation on How to Run the Tests

1. **Clone the repository and install the backend's dependencies** (Node.js 22):
   ```
   git clone https://github.com/ubc-cpen-321-excavator/excavator.git
   cd excavator/backend
   npm install
   ```
2. **Run the interface tests** (with mocks, without mocks, then both together, each with a coverage report in `backend/coverage/`):
   ```
   cd ..
   ./scripts/run-backend-interface-tests.sh
   ```
   Or all backend tests at once from `backend/`: `npm test`. The tests need no `.env` file and no running database: the no-mock tests start their own MongoDB in memory (downloaded once on the first run, which takes about a minute) and use a test JWT secret.
3. **Optional, to include the tests that call the real Google Places API:** set `GOOGLE_API_KEY` to a key with Places API (New) enabled, e.g. `GOOGLE_API_KEY=... npm test`.

### 2.2. GitHub Actions Configuration Location

`.github/workflows/backend-tests.yml` — runs the typecheck, the interface tests (mock, no-mock, combined, with coverage), the non-functional requirement tests and the unit tests on every push to `main` and on pull requests into `main` and `develop`. The coverage reports are kept as a downloadable artifact of each run.

### 2.3. Jest Coverage Report Screenshots With Mocks

`tests/mock/` only: 86.0% of lines, 73.6% of branches (192 tests, all passed).

![Coverage with mocks](images/coverage_mock.png)

### 2.4. Jest Coverage Report Screenshots Without Mocks

`tests/no-mock/` only: 81.3% of lines, 60.6% of branches (102 tests: 95 passed, and the 7 that call the real Google Places API are skipped without a key). Lower than with mocks because database and Google failures can only be produced with mocks.

![Coverage without mocks](images/coverage_no_mock.png)

### 2.5. Jest Coverage Report Screenshots With and Without Mocks Combined

`tests/mock/` and `tests/no-mock/` together: 92.8% of lines, 81.3% of branches (294 tests: 287 passed, 7 skipped without a Google key). All five models are at 100%, and all seven controllers except the Live Feed are at 100% of lines. The backend's unit tests (`tests/unit/`, not part of these interface runs) cover most of the remaining lines: with them, the whole suite (`npx jest --coverage`, 566 tests: 559 passed, 7 skipped) reaches 95.6% of lines and 90.7% of branches, and only the lines marked "not covered by any test" below remain, besides `index.ts`, `db.ts`, `env.ts` 17 and `log.ts` 31.

![Coverage with and without mocks combined](images/coverage_combined.png)

**Why the remaining lines are not covered by the interface tests** (line numbers from the combined run above):

| File | Lines | Why not covered |
| ---- | ----- | --------------- |
| `src/index.ts` | all | Starts the real server: listens on `PORT`, connects to the production MongoDB, runs the hourly credibility update, and handles `SIGINT`/`SIGTERM`. The tests import the app from `createApp()` in `app.ts` instead, so every route is still tested without opening a port or a real database. |
| `src/config/db.ts` | all | Connects to `MONGODB_URI`; only called by `index.ts`. The no-mock tests connect Mongoose to an in-memory MongoDB in `tests/helpers/db.ts`. |
| `src/config/env.ts` | 17 | Throws when `PORT` is not a valid port. It runs once when the module loads, so testing it would stop the test process. |
| `src/app.ts` | 47–48, 65–71 | The error handler's fallbacks: a response that was already started (47–48), and an error that is not one of the API's own (`HttpError`, see `errors.ts`) (65–71). Every route turns its unexpected errors into a `ServerError` first, so the latter only covers errors Express raises itself other than malformed JSON (which is tested in `tests/no-mock/errors.test.ts`). Not covered by any test. |
| `src/utils/log.ts` | 31 | `logInfo`, only used by `index.ts` at start-up. |
| `src/controllers/feedController.ts` | 91, 94, 108, 116, 158–159, 163–164 | Lines 91 and 94 decode WebSocket messages delivered as an array of Buffers or an ArrayBuffer; `ws` delivers a single Buffer with our settings. Line 116 rethrows an error other than malformed JSON from `JSON.parse`, which a string can't cause. These three are not covered by any test. Lines 108 and 158–164 reject binary messages, invalid radii and too-frequent subscriptions; the interface tests cover invalid JSON and locations, and these cases are covered by the unit tests of `parseMessage` and `handleFeedMessage` in `tests/unit/feedMessage.test.ts`. |
| `src/domain/gem.ts` | 73 | `parsePlaceTypes` rejecting a `type` that is not a string. Express only gives the route strings or lists of strings, so this can't come from a request. Covered by the unit tests. |
| `src/repositories/gemRepository.ts` | 57, 145–148 | A stored gem without coordinates (57; the schema requires them, so not covered by any test), and two users adding the same gem at the same instant (145–148; covered by the unit tests). |
| `src/repositories/favoriteRepository.ts`, `mongoErrors.ts` | 44–47; 9 | Two requests adding the same favorite at the same instant (a duplicate-key error), the only case that calls `isDuplicateKeyError`. Covered by the unit tests. |
| `src/services/gemService.ts` | 114, 139, 153, 174, 288 | The service's own input checks, which the controllers already make: the routes answer 400 before calling the service, so these can't be reached through the API. They are kept so the service is safe when called from other code. Covered by `tests/unit/gemService.test.ts`, except 114 and 153, which are not covered by any test: their only callers (`addGem` for 114; comments, ratings and favorites for 153) always check the name first. |
| `src/services/gemService.ts` | 199, 224, 236 | A gem deleted while it is being rated, which the API can't produce on demand. 199 and 224 are covered by the unit tests; 236 (the gem deleted between saving its new totals and reading it back) is not covered by any test. |
| `src/services/gemService.ts` | 498 | Google giving a photo without a URL, which can't be produced on demand. Not covered by any test. |
| `src/services/googlePlaces.ts` | 89, 123, 152 | Google returning a place without a name or location, which the API can't produce on demand. Covered by the unit tests with mocked Google responses. |
| `src/services/userService.ts` | 35, 67, 110, 165–166, 180, 195, 200 | Guards the API can't reach: `currentUser` before `reqJwt` (35, a programming error), `JWT_SECRET` missing (67; the tests set it), a Google token without an account ID (110), a valid token without a user ID (165–166; the server never issues one), a database failure during the login check (180), and an invalid profile update or a user deleted mid-request in the service (195, 200; the route checks first). All are covered by `tests/unit/userService.test.ts`. |
| `src/services/commentService.ts`, `ratingService.ts` | 67; 55 | The services' own body and star checks; the routes reject invalid input with 400 first. Covered by the unit tests. |
| `src/services/ratingService.ts` | 110–111 | The hourly credibility update (`updateCredibility`) skipping a gem deleted since its ratings were read, or stopping on a database error. It runs on a timer, not through a route; its database writes are tested without mocks in `tests/no-mock/rating.test.ts` ("Credibility weighs down an outlier"), and these cases by the unit tests. |
| `src/services/feedService.ts` | 88–89 | Drops a client whose socket throws while sending, which a real socket in the tests doesn't do. Covered by the unit tests. |

Branch-only gaps (lines that run, with one side of a condition never taken) are of the same kinds: a Gem Score input without an Excavator average (`gemScore.ts` 70) or a non-finite number (`geo.ts` 37), which the routes reject first; a rater with no stored credibility, or a gem whose other raters have no weight (`credibility.ts` 123, 132–136; 144–145 and 177 are covered by the unit tests); a credibility lookup or save with no users, or a rating stored without a timestamp (`ratingRepository.ts` 48, 58, 67); a comment whose gem is gone by the time the live comment feed publishes it (`commentController.ts` 45); a user shown by their Google name because they have not chosen a display name (`user.ts` 30); and optional fields Google or MongoDB always return in the tests.

---

## 3. Tests of Non-Functional Requirements

### 3.1. Test Locations in Git

| **Non-Functional Requirement** | **Location in Git** |
| --- | --- |
| **Live updates arrive within 1 second** | [`backend/tests/nfr/feedLatency.test.ts`](../backend/tests/nfr/feedLatency.test.ts) |
| **The map stays fast with many gems** | [`backend/tests/nfr/mapQueryTime.test.ts`](../backend/tests/nfr/mapQueryTime.test.ts) |

Run them with `./scripts/run-backend-nfr-tests.sh`, or `npm test -- tests/nfr/` from `backend/`. Like the no-mock tests, they start their own in-memory MongoDB.

### 3.2. Test Verification and Logs

- **Live updates arrive within 1 second**

  - **Verification:** The test starts the real server with its real WebSocket feed and a real in-memory MongoDB, then connects 250 WebSocket clients: 200 subscribed 5 km around UBC and 50 around Toronto. It adds a gem at UBC through `POST /gem` (signed in, as the app does) and records when each client receives it, measured from the moment the request is sent; it then rates the gem through `PUT /gem/:pk/rating` and measures the `gem.updated` messages the same way. The requirement is met when all 200 UBC clients receive each update, the slowest within 1000 ms, the update carries the new data (the rescored gem), and none of the Toronto clients receive anything. Only Google Places is mocked, since its response time is Google's rather than ours. The test logs the median and maximum latency of each run.
  - **Log Output**
    ```
    $ npx jest tests/nfr --verbose   (2026-12-03, Windows 11, 8 threads, Node 22)
     PASS  tests/nfr/feedLatency.test.ts
      [NFR1] gem.added: 200 clients, median 55 ms, max 58 ms (limit 1000 ms)
      [NFR1] gem.updated: 200 clients, median 69 ms, max 75 ms (limit 1000 ms)
    ```
    Every one of the 200 nearby clients received both updates, the slowest within 75 ms, and none of the 50 far-away clients received anything, so the requirement is met with a wide margin.

- **The map stays fast with many gems**
  - **Verification:** The test stores 10,000 gems spread over Metro Vancouver (generated from a fixed seed, so every run uses the same data) in a real in-memory MongoDB with the app's indexes, then times 50 requests to `GET /gem/within`, over map areas from neighbourhood size (about 1 km) to city size (about 20 km), and 50 requests to `GET /gem/nearby` with a 5 km radius at random points. The area queries ask for the maximum of 50 gems; the 5 km queries have no limit, as in the app. Each request goes through the full app (routing, validation, query, JSON). The requirement is met when the 95th-percentile response time of each query type is under 500 ms; nothing is mocked. The test logs the median, 95th-percentile and maximum response times.
  - **Log Output**
    ```
    $ npx jest tests/nfr --verbose   (2026-12-03, Windows 11, 8 threads, Node 22)
     PASS  tests/nfr/mapQueryTime.test.ts
      [NFR2] GET /gem/within: 50 requests on 10000 Gems, median 10.6 ms, p95 21.6 ms, max 50.9 ms (limit p95 500 ms)
      [NFR2] GET /gem/nearby: 50 requests on 10000 Gems, median 14.8 ms, p95 17.5 ms, max 20.0 ms (limit p95 500 ms)
    ```
    Both query types answer far under the 500 ms limit at the 95th percentile, so the requirement is met with a wide margin.

---

## 4. Front-end Test Specification

### 4.1. Location in Git of Front-end Test Suite:

`frontend/app/src/androidTest/e2e/`

| **File** | **Contents** |
| -------- | ------------ |
| [`AddGemE2ETest.kt`](../frontend/app/src/androidTest/e2e/AddGemE2ETest.kt) | Use Case 1: Add a Gem, including that the added place is no longer in the list of places. |
| [`RateGemE2ETest.kt`](../frontend/app/src/androidTest/e2e/RateGemE2ETest.kt) | Use Case 3: Contribute to GemScore: Submit and Cancel appear, the submitted rating is shown, the rating stays after reopening the gem, and Cancel restores the rating and sends nothing (success scenario 2). |
| [`CommentOnGemE2ETest.kt`](../frontend/app/src/androidTest/e2e/CommentOnGemE2ETest.kt) | Use Case 5: Make comments: posting a comment, the posted comment on top with the User's name, Send disabled on an empty field or only spaces (3a), the empty-list message (2b) and the field's 256-character limit. Use Case 7: Delete a comment: deleting the user's own comment, and cancelling the deletion (5a). |
| [`FavoriteGemE2ETest.kt`](../frontend/app/src/androidTest/e2e/FavoriteGemE2ETest.kt) | Feature Favorites, Use Case 6: Manage favorites: marking a gem as a favorite, favorites newest first, removing a favorite from the gem's star (success scenario 2), and removing one by long-pressing its card, confirmed or cancelled (7a). |
| [`GemPhotoE2ETest.kt`](../frontend/app/src/androidTest/e2e/GemPhotoE2ETest.kt) | Use Case 2: View a Gem, step 6 and failure 6a: the gem's photo, or the grey "No photo" box, on its Dashboard card and on its info sheet. |
| [`SignOutE2ETest.kt`](../frontend/app/src/androidTest/e2e/SignOutE2ETest.kt) | Sign out: cancelling it, and signing out (`signOutLast`, the last test of the run). |
| [`E2ETestBase.kt`](../frontend/app/src/androidTest/e2e/E2ETestBase.kt) | Setup shared by every test (location on, location permission granted, app opened on the Dashboard, waiting up to 30 s and saying what is on screen if it doesn't appear) and the UI helpers (waiting for the Dashboard or the Favorites screen by its title, with the screen's Compose semantics tree in the failure message if it doesn't appear; waiting for elements, opening and expanding a gem's info sheet, reading the star's colour). |
| [`BackendClient.kt`](../frontend/app/src/androidTest/e2e/BackendClient.kt) | Calls the backend as the signed-in user. Only used to check that the newest gem fits the test (no comments for `showsNoCommentsMessage`, rated only by the test account for `ratingStaysAfterReopening`), to know whether a gem has a photo (`GemPhotoE2ETest`), to set up and clean up the favorites tests, and to wait until the server has saved that test's rating, never to check a result. |

**Commit hash on main where the tests run:** `<to be filled in after the merge into main>`

`frontend/app/build.gradle.kts` adds `src/androidTest/e2e` to the `androidTest` source set. The tests use the Compose UI test framework with UI Automator, and find elements by the test tags in `TestTags`.

The tests run the real app against the real backend, with no mocks, as the user who is signed in on the device. The tests never sign in themselves.

**Before running, on the phone:**

- USB debugging is on.
- Developer options → **Stay awake** is on, and the phone stays plugged in, so the screen doesn't turn off during the run.
- There is no screen lock, or the phone stays unlocked for the whole run.
- WiFi and location are on.
- The test account is signed in to the app. The last test, `SignOutE2ETest.signOutLast`, signs it out, so after every run, sign in on the phone again before the next run.
- Optional: in Developer options, set the window, transition and animator animation scales to off. The tests don't rely on it.

**How to run the tests:**

1. Connect a phone (USB debugging on) or start an emulator. If several are connected, set `ANDROID_SERIAL`.
2. Set `API_BASE_URL` in `frontend/local.properties` to the backend. If it is `10.0.2.2`, `localhost` or `127.0.0.1`, the script starts the local backend (`scripts/run-backend.sh`, which needs Docker and `backend/.env`); set `E2E_START_BACKEND=yes|no` to override. `10.0.2.2` only works on an emulator.
3. Run the script from the repository root, on the computer whose debug key Google Sign-In trusts (the script builds and installs both the app and the test APK):
   - macOS/Linux: `./scripts/run-frontend-e2e-tests.sh`
   - Windows: `.\scripts\run-frontend-e2e-tests.ps1`
4. Sign in to the app on the device when asked. The script waits up to `E2E_SIGNIN_TIMEOUT` seconds (default 300).

The script runs each test in its own instrumentation process, prints a pass/fail table, saves the full log in `frontend/app/build/e2e-logs/`, and exits non-zero unless every test passed. It never uninstalls the app or clears its data.

The last test, `SignOutE2ETest.signOutLast`, signs the test account out, so the phone is left on the sign-in screen. Sign in again before the next run (step 4), and before rerunning any test on its own. If a test opens the app while the account is signed out, it fails after 30 s with "The screen titled \"Dashboard\" was not displayed after 30 s. On screen: the sign-in screen (the test account is signed out: sign in on the phone, then rerun); …", followed by the screen's Compose semantics tree.

**Rerunning one test:** after the script has installed the app and the test APK once, run a single test with:

```
adb shell am instrument -w -r -e class e2e.CommentOnGemE2ETest#sendDisabledWhenFieldEmpty com.example.cpen321application.test/androidx.test.runner.AndroidJUnitRunner
```

Replace `CommentOnGemE2ETest#sendDisabledWhenFieldEmpty` with any other class and test, e.g. `AddGemE2ETest#addNewGem`. After changing the code, reinstall both APKs without uninstalling, so the sign-in is kept: `cd frontend`, then `./gradlew installDebug installDebugAndroidTest` (`.\gradlew installDebug installDebugAndroidTest` on Windows).

**Rerunning a test that uses the newest gem:** `showsNoCommentsMessage`, `addGemAsFavorite`, `removeGemFromFavorites` and `ratingStaysAfterReopening` use the gem that `addNewGem` has just added (see below). To rerun one of them on its own, run `AddGemE2ETest#addNewGem` first, then the test:

```
adb shell am instrument -w -r -e class e2e.AddGemE2ETest#addNewGem com.example.cpen321application.test/androidx.test.runner.AndroidJUnitRunner
adb shell am instrument -w -r -e class e2e.CommentOnGemE2ETest#showsNoCommentsMessage com.example.cpen321application.test/androidx.test.runner.AndroidJUnitRunner
```

Rerun them one test at a time like this, not as a whole class from Android Studio or Gradle: those run a class's tests in JUnit's order, not in the file order the script uses, so `addCommentToExistingGem` could comment on the new gem before `showsNoCommentsMessage` runs.

**Data the tests need on the device:**

- *Add a Gem*: the device needs a location fix with at least one place within 200 m that is not a gem yet. Gems can't be deleted, so each run leaves one new gem behind.
- *The newest gem*: `showsNoCommentsMessage`, `addGemAsFavorite`, `removeGemFromFavorites` and `ratingStaysAfterReopening` use the newest gem, the first card under "Latest Gems:" on the Dashboard, which `addNewGem` has just added: it has no comments, no ratings and isn't a favorite. They find it on the backend by its title among the newest gems (`GET /gem/newest`, asked without a location, so the tests need no location fix). So the suite must run in the script's order, and when rerunning one of these tests on its own, `AddGemE2ETest#addNewGem` must run first (see "Rerunning a test that uses the newest gem" above). If the newest gem doesn't fit, the test fails with "Setup: the newest Dashboard gem isn't fresh. Run AddGemE2ETest.addNewGem first (the run script does this)." No one else may add a gem near the phone during the run, since that gem would become the first card.
- *Run order*: the script runs the test files in alphabetical order, and the tests in each file from top to bottom: `addNewGem`; `showsNoCommentsMessage`, `addCommentToExistingGem`, `postedCommentShowsAuthorOnTop`, `deleteOwnComment`, `cancelDeleteKeepsComment`, `sendDisabledWhenFieldEmpty`, `sendDisabledForSpacesOnly`, `commentStopsAt256Characters`; `addGemAsFavorite`, `removeGemFromFavorites`, `longPressRemoveConfirm`, `longPressRemoveCancel`, `favoritesNewestFirst`; `dashboardCardShowsPhoto`, `infoSheetShowsPhoto`; `ratingShowsSubmitAndCancel`, `submittedRatingIsShown`, `ratingStaysAfterReopening`, `cancelRestoresPreviousRating`, `cancelSendsNothing`; `cancelSignOut`, `signOutLast` (23 tests). `SignOutE2ETest` is the exception to the alphabetical order: the scripts always run it after every other file, and its tests run in name order (`@FixMethodOrder`), so `signOutLast`, which signs the test account out, is the last test of the run. `showsNoCommentsMessage` comes first in its file because the comment tests after it comment on the same gem; `deleteOwnComment` and `cancelDeleteKeepsComment` delete the comments they post. The favorites tests leave no favorite behind, and the rating `submittedRatingIsShown` leaves is the test account's, which `ratingStaysAfterReopening` accepts.
- *Make comments*: the Dashboard must list at least one gem. `addCommentToExistingGem` and `postedCommentShowsAuthorOnTop` each leave one comment starting with "UI test comment" on the newest gem. `deleteOwnComment` and `cancelDeleteKeepsComment` delete the comments they post, and the other comment tests post nothing. `showsNoCommentsMessage` uses the newest gem (see above), and never creates a gem.
- *View a Gem (photos)*: the Dashboard must list at least one gem. Whether its place has a photo depends on Google Places, so before each test the backend is asked (`GET /gem/:pk/photo`) which of the photo and "No photo" the app should show; the server needs `GOOGLE_API_KEY` for any photo to show. The tests change nothing.
- *Sign out*: each test saves the test account's login token first and stores it again afterwards. Even so, the app can open on the sign-in screen after `signOutLast`, so it runs last, and the test account must sign in again before the next run.
- *Favorites*: the tests use the newest gem (see above). It is removed from the user's favorites through the backend before and after each test, so its star starts grey and no favorite is left behind.
- *Contribute to GemScore*: the Dashboard must list at least one gem. `submittedRatingIsShown` submits a rating for the first gem on the Dashboard, the newest gem. `ratingStaysAfterReopening` uses the newest gem (see above), and also accepts one rating on it by the test account, such as the one `submittedRatingIsShown` just submitted. It never creates a gem. A new rating replaces the user's old one, so the runs leave at most one rating by the test account on each gem they rate. `ratingShowsSubmitAndCancel` and `cancelRestoresPreviousRating` submit nothing.

Each full run of the Add a Gem and Make comments tests creates **one gem and two comments**. Gems can't be deleted; the comments can be, by the test account (`DELETE /gem/:pk/comments/:commentId`), but the tests leave them.

**Latest full run (2026-12-03):** all 23 tests passed (23 passed, 0 failed, 0 crashed, 0 blocked, 0 not run), on a physical Android phone against the deployed backend. Each test's own log is under its table in 4.2. The results table from the end of the run's log:

```
Frontend E2E test results (2026-12-03 02:03:08)

| # | Test | Result |
| --- | --- | --- |
| 1 | `e2e.AddGemE2ETest#addNewGem` | PASS |
| 2 | `e2e.CommentOnGemE2ETest#showsNoCommentsMessage` | PASS |
| 3 | `e2e.CommentOnGemE2ETest#addCommentToExistingGem` | PASS |
| 4 | `e2e.CommentOnGemE2ETest#postedCommentShowsAuthorOnTop` | PASS |
| 5 | `e2e.CommentOnGemE2ETest#deleteOwnComment` | PASS |
| 6 | `e2e.CommentOnGemE2ETest#cancelDeleteKeepsComment` | PASS |
| 7 | `e2e.CommentOnGemE2ETest#sendDisabledWhenFieldEmpty` | PASS |
| 8 | `e2e.CommentOnGemE2ETest#sendDisabledForSpacesOnly` | PASS |
| 9 | `e2e.CommentOnGemE2ETest#commentStopsAt256Characters` | PASS |
| 10 | `e2e.FavoriteGemE2ETest#addGemAsFavorite` | PASS |
| 11 | `e2e.FavoriteGemE2ETest#removeGemFromFavorites` | PASS |
| 12 | `e2e.FavoriteGemE2ETest#longPressRemoveConfirm` | PASS |
| 13 | `e2e.FavoriteGemE2ETest#longPressRemoveCancel` | PASS |
| 14 | `e2e.FavoriteGemE2ETest#favoritesNewestFirst` | PASS |
| 15 | `e2e.GemPhotoE2ETest#dashboardCardShowsPhoto` | PASS |
| 16 | `e2e.GemPhotoE2ETest#infoSheetShowsPhoto` | PASS |
| 17 | `e2e.RateGemE2ETest#ratingShowsSubmitAndCancel` | PASS |
| 18 | `e2e.RateGemE2ETest#submittedRatingIsShown` | PASS |
| 19 | `e2e.RateGemE2ETest#ratingStaysAfterReopening` | PASS |
| 20 | `e2e.RateGemE2ETest#cancelRestoresPreviousRating` | PASS |
| 21 | `e2e.RateGemE2ETest#cancelSendsNothing` | PASS |
| 22 | `e2e.SignOutE2ETest#cancelSignOut` | PASS |
| 23 | `e2e.SignOutE2ETest#signOutLast` | PASS |

Passed: 23, failed: 0, crashed: 0, blocked: 0, not run: 0, total: 23
```

### 4.2. Tests

- **Use Case: Add a Gem (Use Case 1)**

  - **Test:** `AddGemE2ETest.addNewGem`
  - **Expected Behaviors:** After adding the gem, the test lists the places again and checks that the added place is no longer among them (step 4, last row). The check is part of this test so each run still adds only one gem.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User taps "Add gem" on the Discovery screen. | Open the app on the Dashboard.<br>Tap "Discovery" in the navigation bar.<br>Wait, up to 30 s, until the "Loading Discovery Screen" loading screen is gone (it covers the map and takes every tap until the map has loaded).<br>Tap the "Add gem" button (`ADD_GEM_BUTTON`).<br>Check that the "Add New Gem" sheet is displayed. |
    | 2. The app gets the User's location, asking for location permission if it hasn't been granted. | Before the test, switch on the device's location and grant the app `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION`, so no system dialog covers the app. |
    | 3. The User optionally selects type filters (e.g. café, park). | Select no filter.<br>Tap "Submit" (`SUBMIT_BUTTON`). |
    | 4. The app lists the places within 200 m of the User that aren't gems yet, nearest first. | Check that at least one place card (`CANDIDATE_CARD`) is displayed within 30 s.<br>Read the name of the first place. |
    | 5. The User picks a place and confirms adding it. | Tap the first place card.<br>Check that the "Add gem: &lt;place&gt;?" dialog is displayed, with the name of the place.<br>Tap "Confirm".<br>Check that the list of places closes. |
    | 6. The app shows the new gem, with its Gem Score, on the map. | Check that the new gem's info sheet opens and shows the name of the picked place.<br>Close the info sheet with the Back button.<br>Tap "Dashboard" in the navigation bar.<br>Check that the Dashboard is displayed (its title, "Dashboard").<br>Check that "Latest Gems:" is displayed.<br>Check that the first gem card (`GEM_CARD`) under "Latest Gems:" has the name of the picked place. |
    | 7. Other users with that area open see the new gem appear without refreshing. | Manual, as User B (steps below). |
    | 4. (again, after the gem is added) The app lists only places that aren't gems yet. | Tap "Discovery" in the navigation bar.<br>Wait until the loading screen, if shown, is gone.<br>Tap the "Add gem" button (`ADD_GEM_BUTTON`).<br>Tap "Submit" (`SUBMIT_BUTTON`).<br>Check, within 15 s, that the list of places shows either "No gem candidates found! Check back later" or place cards (`CANDIDATE_CARD`) of which none, scrolling through the whole list, has the name of the added place. The sheet can first show the list from before, which still has the place, so the test waits for the new list. |

  - **Manual steps for User B (step 7):**
    1. User B signs in on a second phone, within 2 km of User A's phone, and opens the Dashboard.
    2. User A runs `AddGemE2ETest#addNewGem`.
    3. User B checks, without refreshing, that the gem User A added appears first under "Latest Gems:".

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.AddGemE2ETest#addNewGem =====
    INSTRUMENTATION_STATUS: class=e2e.AddGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.AddGemE2ETest:
    INSTRUMENTATION_STATUS: test=addNewGem
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.AddGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=addNewGem
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 12.261

    OK (1 test)
    ```

  - **Scenarios left out:**

    | **Scenario** | **Reason** |
    | ------------ | ---------- |
    | 2a. The User denies location permission. | Team decision: testing with location permission denied is deferred to M3. The tests run with location on and permission granted. |
    | 4a. There are no places within 200 m. | Needs either a location with no places nearby, which would mean faking the phone's location, or a filter that leaves the list empty, which depends on what Google Places has around the phone. (The app used to lose the selected filters on Submit; that is fixed, so a filter test is possible on a known location.) |
    | 4b. A selected filter is not a type Google Places knows. | Can't happen from the app: the filters are a fixed list of types. |
    | 4c. The places can't be loaded (Google Places is unavailable, a server error, or no connection). | Needs a forced failure of Google Places, the server or the network (mocking). |
    | 5a. The place is already a gem. | Would add a second gem per run (gems can't be deleted), and the app shows this error ("Error: Gem already exists.") as a Toast, which is outside the Compose UI. The last steps of `addNewGem` do check that the added gem no longer appears in the list of places (step 4). |
    | 5b. The User is more than 200 m from the place. | The app sends the User's own location, so this needs the phone to be more than 200 m from the place it picked: either faking the phone's location or moving it between loading the list and confirming, neither of which a test run can do reliably. |
    | 5c. The place no longer exists on Google Places. | Can't be produced on demand. |
    | 5d. The User's login has expired. | Expiring the login would sign out the account the tests run as, so the remaining tests couldn't run. |
    | 5e. The gem can't be added (no connection, a server error, or Google Places is unavailable). | Needs a forced network or server failure. |


- **Use Case: View a Gem (Use Case 2)**

  - **Test:** `GemPhotoE2ETest.dashboardCardShowsPhoto`
  - **Expected Behaviors:** Covers the photo of step 6 and failure 6a as the Dashboard's gem cards show it.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 3. The User sees a gem card on the Dashboard. | Open the app on the Dashboard.<br>Check that "Latest Gems:" is displayed.<br>Read the title of the first gem card (`GEM_CARD`) and find the gem on the backend among the newest gems.<br>Ask the backend whether the gem has a photo (`GET /gem/:pk/photo`). |
    | 6. The app shows the gem's photo. | If it has one: check that the card shows a photo described by the gem's title, and not "No photo". |
    | 6a. The gem has no photo, or it can't be loaded.<br>6a1. The app shows a grey "No photo" box instead. | If it has none: check that the card shows "No photo". |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.GemPhotoE2ETest#dashboardCardShowsPhoto =====
    INSTRUMENTATION_STATUS: class=e2e.GemPhotoE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.GemPhotoE2ETest:
    INSTRUMENTATION_STATUS: test=dashboardCardShowsPhoto
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.GemPhotoE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=dashboardCardShowsPhoto
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 3.002

    OK (1 test)
    ```

  - **Test:** `GemPhotoE2ETest.infoSheetShowsPhoto`
  - **Expected Behaviors:** The same for the gem's info sheet, which loads a larger photo through `GET /gem/:pk/photo` each time it opens.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 3. The User taps a gem card on the Dashboard. | As above, pick the first Dashboard gem and ask the backend whether it has a photo.<br>Tap the gem's card.<br>Check that the gem's info sheet opens, showing its title and the favorite star. |
    | 6. The app shows the gem's photo. | If it has one: check that the sheet shows the photo (`GEM_PHOTO`) described by the gem's title, and not "No photo" (`NO_PHOTO`). |
    | 6a. The gem has no photo, or it can't be loaded.<br>6a1. The app shows a grey "No photo" box instead; the rest of the details still show. | If it has none: check that the sheet shows "No photo" (`NO_PHOTO`) and no photo. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.GemPhotoE2ETest#infoSheetShowsPhoto =====
    INSTRUMENTATION_STATUS: class=e2e.GemPhotoE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.GemPhotoE2ETest:
    INSTRUMENTATION_STATUS: test=infoSheetShowsPhoto
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.GemPhotoE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=infoSheetShowsPhoto
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 5.771

    OK (1 test)
    ```

  - **Scenarios left out:**

    | **Scenario** | **Reason** |
    | ------------ | ---------- |
    | 6a. The photo can't be loaded (rather than the place having none). | Needs a forced network or Google failure; the app shows the same "No photo" box either way. |

- **Use Case: Contribute to GemScore (Use Case 3)**

  - **Test:** `RateGemE2ETest.ratingShowsSubmitAndCancel`
  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2). | Open the app on the Dashboard.<br>Check that "Latest Gems:" is displayed.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and drag its handle to the top of the screen.<br>Check that the sheet is fully expanded.<br>Check that the star bar ("Rating: X out of 5 stars") is displayed. |
    | 2. The User taps and drags the star rating bar to their desired rating, from 1 to 5 stars in half-star steps. When they let go, the app shows a Submit button and a Cancel button. | Read the rating the star bar shows.<br>Tap the star bar at 4 stars, or at 3 stars if it already shows 4.<br>Check that the star bar says "Rating: 4.0 out of 5 stars" (or "Rating: 3.0 out of 5 stars").<br>Check that "Submit" and "Cancel" are displayed. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.RateGemE2ETest#ratingShowsSubmitAndCancel =====
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.RateGemE2ETest:
    INSTRUMENTATION_STATUS: test=ratingShowsSubmitAndCancel
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=ratingShowsSubmitAndCancel
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 6.216

    OK (1 test)
    ```

  - **Test:** `RateGemE2ETest.submittedRatingIsShown`
  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2). | Open the app on the Dashboard.<br>Check that "Latest Gems:" is displayed.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and drag its handle to the top of the screen.<br>Check that the sheet is fully expanded.<br>Check that the star bar ("Rating: X out of 5 stars") is displayed. |
    | 2. The User taps and drags the star rating bar to their desired rating, from 1 to 5 stars in half-star steps. When they let go, the app shows a Submit button and a Cancel button. | Read the rating the star bar shows.<br>Tap the star bar at 4 stars, or at 3 stars if it already shows 4.<br>Check that the star bar says "Rating: 4.0 out of 5 stars" (or "Rating: 3.0 out of 5 stars").<br>Check that "Submit" is displayed. |
    | 3. The User taps Submit, and the app sends the rating to the server. | Tap "Submit".<br>Check that "Submit" and "Cancel" are no longer displayed. |
    | 4. The star rating on the gem info sheet shows the gem's updated rating, which now includes the User's rating, and it stays the same after the User closes and reopens the gem. If the User had rated the gem before, the new rating replaces the old one. | Check that the star bar still says the new rating. (Reopening the gem is checked by `ratingStaysAfterReopening`.) |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.RateGemE2ETest#submittedRatingIsShown =====
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.RateGemE2ETest:
    INSTRUMENTATION_STATUS: test=submittedRatingIsShown
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=submittedRatingIsShown
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 11.675

    OK (1 test)
    ```

  - **Test:** `RateGemE2ETest.ratingStaysAfterReopening`
  - **Expected Behaviors:** The stars show the gem's average rating from all users, so the test uses a gem the test account alone has rated (or that no one has rated yet): after Submit, the gem's rating is then exactly the test account's rating.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2). | Before the test, open the app on the Dashboard and read the first card under "Latest Gems:": the newest gem, which `addNewGem` has just added. Find it on the backend by its title among the newest gems (`GET /gem/newest`, without a location) and check that the test account alone has rated it: no ratings yet, or one rating, which is the test account's (`GET /gem/:pk/rating`). If not, fail with a setup message saying to run `AddGemE2ETest.addNewGem` first.<br>Scroll the "Latest Gems:" grid to that gem's card and tap it.<br>Check that the gem's info sheet opens, and fully expand it.<br>Check that the star bar ("Rating: X out of 5 stars") is displayed. |
    | 2. The User taps and drags the star rating bar to their desired rating, from 1 to 5 stars in half-star steps. When they let go, the app shows a Submit button and a Cancel button. | Read the rating the star bar shows.<br>Tap the star bar at 4 stars, or at 3 stars if it already shows 4.<br>Check that the star bar says "Rating: 4.0 out of 5 stars" (or "Rating: 3.0 out of 5 stars"). |
    | 3. The User taps Submit, and the app sends the rating to the server. | Tap "Submit".<br>Check that "Submit" is no longer displayed. |
    | 4. The star rating on the gem info sheet shows the gem's updated rating, which now includes the User's rating, and it stays the same after the User closes and reopens the gem. If the User had rated the gem before, the new rating replaces the old one. | Close the info sheet with the Back button.<br>Wait up to 15 s until the backend has the new rating for the test account (`GET /gem/:pk/rating`), so closing the app doesn't cancel the request.<br>Close the app and open it again on the Dashboard, so the gem cards are loaded again.<br>Scroll the "Latest Gems:" grid to the same gem's card and tap it.<br>Check that the star bar says the submitted rating. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.RateGemE2ETest#ratingStaysAfterReopening =====
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.RateGemE2ETest:
    INSTRUMENTATION_STATUS: test=ratingStaysAfterReopening
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=ratingStaysAfterReopening
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 12.543

    OK (1 test)
    ```

  - **Test:** `RateGemE2ETest.cancelRestoresPreviousRating`
  - **Expected Behaviors:** Success scenario 2 (cancel a rating). Expected to pass on any gem: the fix that makes Cancel restore the rounded rating, not the unrounded average, is merged (see 4.3).

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2). | Open the app on the Dashboard.<br>Check that "Latest Gems:" is displayed.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and drag its handle to the top of the screen.<br>Check that the sheet is fully expanded.<br>Check that the star bar ("Rating: X out of 5 stars") is displayed. |
    | 2. The User drags the star rating bar to a new rating; the app shows Submit and Cancel. | Read the star bar's description ("Rating: X out of 5 stars").<br>Read the rating the star bar shows.<br>Tap the star bar at 4 stars, or at 3 stars if it already shows 4.<br>Check that the star bar says "Rating: 4.0 out of 5 stars" (or "Rating: 3.0 out of 5 stars"). |
    | 3. The User taps Cancel. | Tap "Cancel". |
    | 4. The app hides the Submit and Cancel buttons, and the star rating returns to its previous value. Nothing is sent to the server. | Check that "Submit" and "Cancel" are no longer displayed.<br>Check that the star bar's description is the one read in step 2. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.RateGemE2ETest#cancelRestoresPreviousRating =====
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.RateGemE2ETest:
    INSTRUMENTATION_STATUS: test=cancelRestoresPreviousRating
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=cancelRestoresPreviousRating
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 6.77

    OK (1 test)
    ```

  - **Test:** `RateGemE2ETest.cancelSendsNothing`
  - **Expected Behaviors:** Success scenario 2 (cancel a rating), step 4: nothing is sent to the server. This can't be seen on screen, so the test asks the server for the test account's rating before and after.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2). | Before the test, open the app on the Dashboard and read the first card under "Latest Gems:", the newest gem. Find it on the backend by its title among the newest gems (`GET /gem/newest`, without a location) and read the test account's rating of it (`GET /gem/:pk/rating`; none if it hasn't rated it).<br>Tap the gem's card.<br>Check that the gem's info sheet opens, and fully expand it. |
    | 2. The User drags the star rating bar to a new rating; the app shows Submit and Cancel. | Read the rating the star bar shows.<br>Tap the star bar at 4 stars, or at 3 stars if it already shows 4.<br>Check that the star bar says the new rating. |
    | 3. The User taps Cancel. | Tap "Cancel".<br>Check that "Cancel" is no longer displayed. |
    | 4. The app hides the Submit and Cancel buttons, and the star rating returns to its previous value. Nothing is sent to the server. | Wait 3 s, so a rating sent by mistake has time to reach the server.<br>Ask the backend for the test account's rating of the gem again (`GET /gem/:pk/rating`).<br>Check that it is the same as before the test (or still none). |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.RateGemE2ETest#cancelSendsNothing =====
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.RateGemE2ETest:
    INSTRUMENTATION_STATUS: test=cancelSendsNothing
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.RateGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=cancelSendsNothing
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 10.63

    OK (1 test)
    ```

  - **Manual steps for User B (step 5):**
    1. User B signs in on a second phone, within 2 km of User A's phone, opens the Dashboard and taps the same gem User A's tests use (the first card under "Latest Gems:" on User A's phone), so the gem's info sheet is open on the Discovery map. User B notes the Gem Score.
    2. User A runs `RateGemE2ETest#submittedRatingIsShown`. User A checks that the Gem Score bar on their info sheet changes right after Submit, without closing the gem.
    3. User B closes the gem's info sheet (the map then reloads its gems) and taps the gem's marker again, and checks that it shows the new Gem Score. By design, User B's open sheet does not change on its own (Use Case 3, step 5).

  - **Notes:**
    - The tests set the rating by tapping the star bar at one spot instead of dragging. The bar treats a tap like a drag that ends there: it shows the rating under the finger and, when the finger lifts, Submit and Cancel.
    - The stars show the gem's average rating from all users, rounded to the nearest half star, so every test picks a rating different from that average.
    - Apart from `cancelSendsNothing`, which checks that Cancel sends nothing, the tests don't check what is sent to the server; the backend tests of `PUT /gem/:pk/rating` cover saving a rating, replacing an earlier one and rescoring the gem (see 2.1).
    - The star bar allows half stars from 1 to 5, the same range the server accepts; it can't be set below 1 (a touch left of the first full star still selects 1). The tests only use 3 and 4 stars.

  - **Scenarios left out:**

    | **Scenario** | **Reason** |
    | ------------ | ---------- |
    | 3a. The gem no longer exists. | Gems can't be deleted, from the app or through the backend's interface. |
    | 3b. The User's login has expired. | Expiring the login would sign out the account the tests run as, so the remaining tests couldn't run. |
    | 3c. The rating can't be saved (no connection, a server error). | Needs a forced network or server failure. |


- **Use Case: Make comments (Use Case 5)**

  - **Test:** `CommentOnGemE2ETest.addCommentToExistingGem`
  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Open the app on the Dashboard.<br>Check that "Latest Gems:" is displayed.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens on the Discovery map, showing the gem's title and the favorite star.<br>Drag the sheet's handle to the top of the screen.<br>Check that the sheet is fully expanded (its handle now offers "collapse"). |
    | 2. The app shows the gem's comments, newest first. | Check that the new comment field (`COMMENT_INPUT`) is displayed. |
    | 3. The User types a comment and taps "Send Comment" (the arrow button). | Type "UI test comment &lt;current time in ms&gt;" in the comment field.<br>Check that the field holds the typed comment.<br>Tap "Send Comment" (`SEND_COMMENT_BUTTON`). |
    | 4. The app adds the comment at the top of the list, with the User's name. | Check that the comment field is cleared.<br>Scroll the comment list to a comment body (`COMMENT_BODY`) with the typed text.<br>Check that the comment is displayed. (That it is at the top, with the User's name, is checked by `postedCommentShowsAuthorOnTop`.) |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#addCommentToExistingGem =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=addCommentToExistingGem
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=addCommentToExistingGem
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 7.362

    OK (1 test)
    ```

  - **Test:** `CommentOnGemE2ETest.postedCommentShowsAuthorOnTop`
  - **Expected Behaviors:** Step 4: the posted comment is the first in the list, with the name the server puts on the User's comments.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Before the test, read the test account's display name from the backend (`GET /user/me`).<br>Open the app on the Dashboard.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and fully expand it. |
    | 3. The User types a comment and taps "Send Comment" (the arrow button). | Type "UI test comment &lt;current time in ms&gt;" in the comment field (`COMMENT_INPUT`).<br>Tap "Send Comment" (`SEND_COMMENT_BUTTON`).<br>Check that the field is cleared. |
    | 4. The app adds the comment at the top of the list, with the User's name. | Check that the first comment card (`COMMENT_CARD`) on screen holds the typed text (`COMMENT_BODY`) and the test account's display name (`COMMENT_AUTHOR`). |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#postedCommentShowsAuthorOnTop =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=postedCommentShowsAuthorOnTop
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=postedCommentShowsAuthorOnTop
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 7.884

    OK (1 test)
    ```

  - **Test:** `CommentOnGemE2ETest.sendDisabledWhenFieldEmpty`
  - **Expected Behaviors:** Expected to pass: the fix that disables "Send Comment" on an empty field is merged (see 4.3).

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Open the app on the Dashboard.<br>Check that "Latest Gems:" is displayed.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and drag its handle to the top of the screen.<br>Check that the sheet is fully expanded. |
    | 3a. The comment is empty or only spaces. | Check that the comment field (`COMMENT_INPUT`) is empty. |
    | 3a1. The "Send Comment" button stays disabled. | Check that "Send Comment" (`SEND_COMMENT_BUTTON`) is not enabled. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#sendDisabledWhenFieldEmpty =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=sendDisabledWhenFieldEmpty
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=sendDisabledWhenFieldEmpty
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 5.971

    OK (1 test)
    ```

  - **Test:** `CommentOnGemE2ETest.sendDisabledForSpacesOnly`
  - **Expected Behaviors:** The other half of 3a: a comment of only spaces counts as empty. Nothing is posted.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Open the app on the Dashboard.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and fully expand it. |
    | 3a. The comment is empty or only spaces. | Type three spaces in the comment field (`COMMENT_INPUT`).<br>Check that the field holds the three spaces. |
    | 3a1. The "Send Comment" button stays disabled. | Check that "Send Comment" (`SEND_COMMENT_BUTTON`) is not enabled. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#sendDisabledForSpacesOnly =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=sendDisabledForSpacesOnly
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=sendDisabledForSpacesOnly
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 6.927

    OK (1 test)
    ```


  - **Test:** `CommentOnGemE2ETest.showsNoCommentsMessage`
  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Before the test, open the app on the Dashboard and read the first card under "Latest Gems:": the newest gem, which `addNewGem` has just added. Find it on the backend by its title among the newest gems (`GET /gem/newest`, without a location) and check that it has no comments (`GET /gem/:pk/comments`). If not, fail with a setup message saying to run `AddGemE2ETest.addNewGem` first.<br>Scroll the "Latest Gems:" grid to that gem's card and tap it.<br>Check that the gem's info sheet opens, and fully expand it. |
    | 2b. The gem has no comments yet. | The gem picked before the test has no comments. |
    | 2b1. The app shows "No comments yet!". | Check that "No comments yet!" is displayed. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#showsNoCommentsMessage =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=showsNoCommentsMessage
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=showsNoCommentsMessage
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 6.112

    OK (1 test)
    ```


  - **Test:** `CommentOnGemE2ETest.commentStopsAt256Characters`
  - **Expected Behaviors:** Checks failure scenario 3b: the comment field stops at 256 characters, the same limit the backend enforces.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Open the app on the Dashboard.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and fully expand it. |
    | 3b. The User types more than 256 characters.<br>3b1. The comment field stops at 256 characters. | Type "E2E test comment " followed by "a" up to 256 characters in the comment field (`COMMENT_INPUT`).<br>Check that the field holds all 256 characters.<br>Type one more character, "b".<br>Check that the field still holds the same 256 characters.<br>Don't tap "Send Comment", so nothing is posted. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#commentStopsAt256Characters =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=commentStopsAt256Characters
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=commentStopsAt256Characters
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 7.002

    OK (1 test)
    ```

  - **Notes:**
    - The backend also rejects comments over 256 characters with 400: [`backend/tests/mock/comment.test.ts`](../backend/tests/mock/comment.test.ts) ("too long", a 257-character comment).

  - **Scenarios left out:**

    | **Scenario** | **Reason** |
    | ------------ | ---------- |
    | 2a. The comments can't be loaded. | Needs a forced network or server failure. |
    | 4a. The gem no longer exists. | Gems can't be deleted, from the app or through the backend's interface. |
    | 4b. The User's login has expired. | Expiring the login would sign out the account the tests run as, so the remaining tests couldn't run. |
    | 4c. The comment can't be saved. | Needs a forced network or server failure. |


- **Use Case: Delete a comment (Use Case 7)**

  - **Test:** `CommentOnGemE2ETest.deleteOwnComment`
  - **Expected Behaviors:** The test posts its own comment first, so the comment it deletes is the test account's.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Open the app on the Dashboard.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and fully expand it.<br>Type "UI test comment &lt;current time in ms&gt;" in the comment field (`COMMENT_INPUT`), tap "Send Comment" (`SEND_COMMENT_BUTTON`) and check that the field is cleared. |
    | 2. The app shows the gem's comments, newest first. Each of the User's own comments has a red delete button (an X) next to the author's name. | Scroll the comment list to the comment card (`COMMENT_CARD`) with the typed text.<br>Check that the card has a "Delete comment button". |
    | 3. The User taps the delete button on one of their comments. | Tap that card's "Delete comment button". |
    | 4. The app asks "Delete this comment?", with Cancel and Confirm buttons. | Check that "Delete this comment?" is displayed. |
    | 5. The User taps Confirm. | Tap "Confirm".<br>Check that the dialog closes. |
    | 6. The app deletes the comment, and it disappears from the list. | Check that no comment body (`COMMENT_BODY`) with the typed text is displayed. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#deleteOwnComment =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=deleteOwnComment
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=deleteOwnComment
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 9.056

    OK (1 test)
    ```


  - **Test:** `CommentOnGemE2ETest.cancelDeleteKeepsComment`
  - **Expected Behaviors:** Afterwards the test deletes the comment (steps 3–6), so it leaves no comment behind.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem (Use Case 2) and opens its comments. | Open the app on the Dashboard.<br>Tap the first gem card (`GEM_CARD`).<br>Check that the gem's info sheet opens, and fully expand it.<br>Post "UI test comment &lt;current time in ms&gt;" as in `deleteOwnComment`. |
    | 2.–4. The User taps the delete button on one of their comments, and the app asks "Delete this comment?". | Scroll to the comment card (`COMMENT_CARD`) with the typed text, tap its "Delete comment button" and check that "Delete this comment?" is displayed. |
    | 5a. The User taps Cancel. | Tap "Cancel". |
    | 5a1. The dialog closes, and the comment stays. | Check that the dialog closes.<br>Check that the comment body (`COMMENT_BODY`) with the typed text is still displayed.<br>Clean up: tap its "Delete comment button" again, tap "Confirm" and check that the comment is gone. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.CommentOnGemE2ETest#cancelDeleteKeepsComment =====
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.CommentOnGemE2ETest:
    INSTRUMENTATION_STATUS: test=cancelDeleteKeepsComment
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.CommentOnGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=cancelDeleteKeepsComment
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 9.932

    OK (1 test)
    ```

  - **Scenarios left out:**

    | **Scenario** | **Reason** |
    | ------------ | ---------- |
    | 6a. The comment can't be deleted. | Needs a forced network or server failure. |


- **Feature: Favorites (Use Case 6: Manage favorites)**

  - **Test:** `FavoriteGemE2ETest.addGemAsFavorite`
  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem that isn't one of their favorites (Use Case 2). The star next to its name is grey. | Before the test, open the app on the Dashboard and read the first card under "Latest Gems:": the newest gem, which `addNewGem` has just added. Find it on the backend by its title among the newest gems (`GET /gem/newest`, without a location; if it isn't there, fail with the setup message saying to run `AddGemE2ETest.addNewGem` first), remove it from the user's favorites (`DELETE /user/favorites/:placeId`), and close the app, since the Dashboard loads the favorites when it opens.<br>Open the app on the Dashboard again.<br>Scroll the "Latest Gems:" grid to the gem's card and tap it.<br>Check that the gem's info sheet opens, and fully expand it.<br>Check that the star is grey. |
    | 2. The User taps the star. It turns yellow, and the app adds the gem to the User's favorites. | Tap the star.<br>Check that the star turns yellow (it changes once the server has saved the favorite, so the check waits for it). |
    | 3. The User taps "Favorites" in the navigation bar. | Close the info sheet with the Back button.<br>Tap "Favorites" in the navigation bar. |
    | 4. The app shows the "Favorites" screen, with a card for each of the User's favorite gems, marked with a ★, most recently added first. | Check that the Favorites screen is displayed (its title, "Favorites").<br>Check that the gem's card (`GEM_CARD`, with the gem's title and the ★ badge) is displayed. (The order is checked by `favoritesNewestFirst`.)<br>After the test, remove the gem from the user's favorites through the backend. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.FavoriteGemE2ETest#addGemAsFavorite =====
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.FavoriteGemE2ETest:
    INSTRUMENTATION_STATUS: test=addGemAsFavorite
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=addGemAsFavorite
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 11.57

    OK (1 test)
    ```

  - **Test:** `FavoriteGemE2ETest.removeGemFromFavorites`
  - **Expected Behaviors:** Success scenario 2 (remove a favorite from the gem).

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 1. The User opens a gem that is one of their favorites (Use Case 2). Its star is yellow. | Make the newest gem a favorite through the UI, with the same steps as `addGemAsFavorite` (main scenario, steps 1–4).<br>Tap "Dashboard" in the navigation bar.<br>Check that the Dashboard is displayed (its title, "Dashboard").<br>Tap the gem's card and fully expand its info sheet.<br>Check that the star is yellow. |
    | 2. The User taps the star. It turns grey, and the app removes the gem from the User's favorites. | Tap the star.<br>Check that the star turns grey. |
    | 3. The gem's card is no longer on the Favorites screen. | Close the info sheet with the Back button.<br>Tap "Favorites" in the navigation bar.<br>Check that the Favorites screen is displayed (its title, "Favorites").<br>Check that the gem's card is no longer displayed.<br>After the test, remove the gem from the user's favorites through the backend (does nothing if it is not one). |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.FavoriteGemE2ETest#removeGemFromFavorites =====
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.FavoriteGemE2ETest:
    INSTRUMENTATION_STATUS: test=removeGemFromFavorites
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=removeGemFromFavorites
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 16.374

    OK (1 test)
    ```

  - **Test:** `FavoriteGemE2ETest.longPressRemoveConfirm`
  - **Expected Behaviors:** Main success scenario, steps 3–8. Steps 1–2 are covered by `addGemAsFavorite`; here the gem is made a favorite through the backend.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 3. The User taps "Favorites" in the navigation bar. | Before the test, the newest gem is removed from the user's favorites through the backend (as in `addGemAsFavorite`), then made a favorite again through the backend (`POST /user/favorites`), so it is the most recently added favorite.<br>Open the app on the Dashboard.<br>Tap "Favorites" in the navigation bar. |
    | 4. The app shows the "Favorites" screen, with a card for each of the User's favorite gems, marked with a ★, most recently added first. | Check that the Favorites screen is displayed (its title, "Favorites").<br>Check that the gem's card (`GEM_CARD`, with the gem's title and the ★ badge) is displayed. |
    | 5. The User long-presses a gem's card. | Long-press the gem's card. |
    | 6. The app asks "Remove this gem from favorites?", with Cancel and Confirm buttons. | Check that "Remove this gem from favorites?" is displayed. |
    | 7. The User taps Confirm. | Tap "Confirm". |
    | 8. The app removes the gem from the User's favorites, and its card disappears. | Check that the dialog closes ("Remove this gem from favorites?" is no longer displayed).<br>Check that the gem's card is no longer displayed.<br>After the test, remove the gem from the user's favorites through the backend (does nothing if it is not one). |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.FavoriteGemE2ETest#longPressRemoveConfirm =====
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.FavoriteGemE2ETest:
    INSTRUMENTATION_STATUS: test=longPressRemoveConfirm
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=longPressRemoveConfirm
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 5.448

    OK (1 test)
    ```

  - **Test:** `FavoriteGemE2ETest.longPressRemoveCancel`
  - **Expected Behaviors:** Failure scenario 7a (the User taps Cancel).

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 3–6. The User opens Favorites and long-presses the gem's card; the app asks "Remove this gem from favorites?". | Same setup and steps as `longPressRemoveConfirm`, steps 3–6. |
    | 7a. The User taps Cancel. | Tap "Cancel". |
    | 7a1. The dialog closes, and the gem stays in the User's favorites. | Check that the dialog closes ("Remove this gem from favorites?" is no longer displayed).<br>Check that the gem's card is still displayed.<br>After the test, remove the gem from the user's favorites through the backend. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.FavoriteGemE2ETest#longPressRemoveCancel =====
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.FavoriteGemE2ETest:
    INSTRUMENTATION_STATUS: test=longPressRemoveCancel
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=longPressRemoveCancel
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 5.454

    OK (1 test)
    ```

  - **Test:** `FavoriteGemE2ETest.favoritesNewestFirst`
  - **Expected Behaviors:** Main success scenario, steps 3–4: the favorites are shown most recently added first.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | 3. The User taps "Favorites" in the navigation bar. | Before the test, remove the newest gem from the user's favorites through the backend (as in `addGemAsFavorite`). Through the backend, read the user's favorites and the newest gems (`GET /gem/newest`), and pick an older gem that isn't the newest gem and isn't already a favorite (if there is none, fail with a setup message). Make the newest gem a favorite, then the older gem (`POST /user/favorites`), so the expected order (older gem, then newest gem) differs from the gems' own order.<br>Open the app on the Dashboard.<br>Tap "Favorites" in the navigation bar. |
    | 4. The app shows the "Favorites" screen, with a card for each of the User's favorite gems, marked with a ★, most recently added first. | Check that the Favorites screen is displayed (its title, "Favorites").<br>Check that the first two favorite cards (`GEM_CARD` with the ★ badge), in screen order, have the titles of the older gem and then the newest gem.<br>After the test, remove both gems from the user's favorites through the backend. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.FavoriteGemE2ETest#favoritesNewestFirst =====
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.FavoriteGemE2ETest:
    INSTRUMENTATION_STATUS: test=favoritesNewestFirst
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.FavoriteGemE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=favoritesNewestFirst
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 5.816

    OK (1 test)
    ```

  - **Scenarios left out:**

    | **Scenario** | **Reason** |
    | ------------ | ---------- |
    | 2a. The User already has 500 favorites. | Can't be produced in a test run: the test account would need 500 favorite gems, and each run adds only one gem (gems can't be deleted). The backend tests cover the limit (`POST /user/favorites`, 409 "Too many favorites.", see 2.1). |
    | 2b. The favorite can't be saved (no connection, or a server error). | Needs a forced network or server failure. |
    | 2c. The gem no longer exists. | Gems can't be deleted, from the app or through the backend's interface. |
    | 4a. The User has no favorites yet. | Would remove every favorite of the account the tests run as, which is that user's own data. |
    | 4b. The favorites can't be loaded (no connection, or a server error). | Needs a forced network or server failure. |
    | 8a. The favorite can't be removed (no connection, or a server error). | Needs a forced network or server failure. |

- **Use Case: Sign out**

  The tests below are listed in the order they run: `signOutLast` signs the test account out, so it is the last test of the whole run (see "Run order" in 4.1), and the account must sign in again before the next run.

  - **Test:** `SignOutE2ETest.cancelSignOut`
  - **Expected Behaviors:** An additional test: Sign out has no formal use case in 3.5 of the Requirements and Design document, so the scenario steps below are not numbered.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | The User is signed in and on the dashboard. | Before the test, save the app's login token.<br>Open the app on the Dashboard. |
    | The User taps the sign-out icon, then Cancel. | Tap the sign-out icon (`SIGN_OUT_BUTTON`) in the navigation bar.<br>Check that "Sign out?" is displayed.<br>Tap "Cancel". |
    | The User is still signed in, on the dashboard. | Check that "Sign out?" is gone and the Dashboard is displayed (its title, "Dashboard").<br>Check that the app still has the same login token. |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.SignOutE2ETest#cancelSignOut =====
    INSTRUMENTATION_STATUS: class=e2e.SignOutE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.SignOutE2ETest:
    INSTRUMENTATION_STATUS: test=cancelSignOut
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.SignOutE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=cancelSignOut
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 2.757

    OK (1 test)
    ```

  - **Test:** `SignOutE2ETest.signOutLast`
  - **Expected Behaviors:** This test really signs the test account out, so it runs last. Sign in on the phone again before the next run.

    | **Scenario Steps** | **Test Case Steps** |
    | ------------------ | ------------------- |
    | The User is signed in and on the dashboard. | Before the test, save the app's login token.<br>Open the app on the Dashboard. |
    | The User taps the sign-out icon and confirms. | Tap the sign-out icon (`SIGN_OUT_BUTTON`) in the navigation bar.<br>Check that "Sign out?" is displayed.<br>Tap "Confirm". |
    | The app forgets the login and shows the sign-in screen. | Check that the "Sign in with Google" button (`SIGN_IN_BUTTON`) is displayed.<br>Check that the app no longer has a login token.<br>After the test, store the saved token again (the account must still sign in again before the next run). |

  - **Test Logs:**
    Result: PASS (run on 2026-12-03, physical device)
    ```
    ===== e2e.SignOutE2ETest#signOutLast =====
    INSTRUMENTATION_STATUS: class=e2e.SignOutE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=
    e2e.SignOutE2ETest:
    INSTRUMENTATION_STATUS: test=signOutLast
    INSTRUMENTATION_STATUS_CODE: 1
    INSTRUMENTATION_STATUS: class=e2e.SignOutE2ETest
    INSTRUMENTATION_STATUS: current=1
    INSTRUMENTATION_STATUS: id=AndroidJUnitRunner
    INSTRUMENTATION_STATUS: numtests=1
    INSTRUMENTATION_STATUS: stream=.
    INSTRUMENTATION_STATUS: test=signOutLast
    INSTRUMENTATION_STATUS_CODE: 0
    INSTRUMENTATION_RESULT: stream=

    Time: 5.967

    OK (1 test)
    ```

  - **Scenarios left out:**

    | **Scenario** | **Reason** |
    | ------------ | ---------- |
    | Signing in again after signing out. | Signing in goes through Google's account picker, which runs outside the app and needs the test account's password, so it is checked by hand: sign out, tap "Sign in with Google", pick an account (the picker must appear, since sign-out clears Google's saved sign-in), and check that the Dashboard opens and loads gems. |

### 4.3. Known Bugs Found by the Tests

| **Bug** | **Found by** | **Status** |
| ------- | ------------ | ---------- |
| Cancel shows the unrounded average instead of rounding to the nearest half star. The star bar shows the gem's average rating rounded to the nearest half star, but Cancel resets it to the unrounded average, e.g. "Rating: 3.5" before and "Rating: 3.25" after Cancel (Use Case 3, success scenario 2, step 4). | `RateGemE2ETest.cancelRestoresPreviousRating`, which failed on a gem whose average wasn't a whole or half star, and passed otherwise. | Fixed: Cancel now restores the rounded rating the star bar showed before. The test passed in the 2026-12-03 run. |
| "Send Comment" was enabled, and could be tapped, while the comment field was empty (Use Case 5, 3a1). | `CommentOnGemE2ETest.sendDisabledWhenFieldEmpty`. | Fixed: the button is now disabled while the field is empty or only spaces, and the test is expected to pass. |
| After a fresh app start, tapping a Dashboard gem card before opening the map didn't open the gem info sheet. The map panned to the gem, but the sheet stayed closed. | Every test that opens a gem from the Dashboard failed at `openGemFromDashboard`: all of `CommentOnGemE2ETest`, `RateGemE2ETest` and `FavoriteGemE2ETest`, and `GemPhotoE2ETest.infoSheetShowsPhoto`. Each test starts the app fresh, so it always hit this. Confirmed by hand. | Fixed: the card now opens the info sheet after a fresh start. All of these tests passed in the 2026-12-03 run. |
