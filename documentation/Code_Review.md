# Code Review

## 1. Change History

| **Change Date**   | **Modified Sections** | **Rationale** |
| ----------------- | --------------------- | ------------- |
| 2026-11-04 | 2.1, 2.2, 2.3, 2.4 | Recorded the commit Codacy analysed and justified each issue it reports. |
| 2026-11-18 | 2.4 | Moved two "unsafe use of `any`" issues in `findNearbyPlaces` to their new lines after it started leaving out existing gems (commit `20b398c`); same false positive, same justification. |
| 2026-11-18 | 3.1, 3.2, 3.3 | Added the peer review we performed of TradeOff, the review we received from them, and the changes we made in response (including the fix for the concurrent-ratings fault they found). |
| 2026-11-29 | 2.4, 3.1, 3.2 | Fixed the Codacy issues that could be fixed (Markdown style, PowerShell verbs and output, pinned GitHub Actions, non-root Docker user, mongoose security update, long Kotlin functions and constructor, private-member comments, generic catches where specific ones fit, the thumbnail helper's indexed writes, and void arrow functions in tests) and justified the 25 that remain; made the review headings real headings. |
| 2026-12-03 | 2.1, 2.2, 2.3, 2.4 | Final M3 Codacy results: recorded the final commit Codacy analysed, which has 0 issues; replaced the per-category and per-pattern images with the Codacy dashboard; removed the justifications for issues of an older commit, which are all fixed; listed the inline suppressions left in the code. |

---

## 2. Automated Code Review Results

### 2.1. Commit Hash Where Codacy Ran

`63039243e667a5278a589bc2a0918bccbffb34d7` (the head of `main`, after merging pull request #214)

### 2.2. Unfixed Issues per Codacy Category

Codacy reports 0 issues at this commit: 0 in every category.

![Codacy dashboard for commit 6303924: 0 issues](images/codacy_dashboard.png)

### 2.3. Unfixed Issues per Codacy Code Pattern

Codacy reports 0 issues at this commit: 0 in every code pattern (see the dashboard in section 2.2).

### 2.4. Justifications for Unfixed Issues

There are no unfixed issues: Codacy reports 0 issues at commit `6303924`.

#### Inline Suppressions

The code has three inline suppressions. Each one silences a Kotlin compiler warning or an Android lint check, not a Codacy pattern:

1. [`data/remote/websocket/DashboardLatestCommentsClient.kt#L75`](https://github.com/ubc-cpen-321-excavator/excavator/blob/63039243e667a5278a589bc2a0918bccbffb34d7/frontend/app/src/main/java/com/example/cpen321application/data/remote/websocket/DashboardLatestCommentsClient.kt#L75) (`@Suppress("SENSELESS_COMPARISON")`): Gson fills objects without applying Kotlin's null-safety, so a required field can be `null` at runtime and the null check is needed. Gson's [README](https://github.com/google/gson#gson) says "Kotlin's non-`null` types ... are not supported", and Kotlin documents [`@Suppress`](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/-suppress/) as the way to suppress "the given compilation warnings in the annotated element".
2. [`data/remote/websocket/FeedMessages.kt#L25`](https://github.com/ubc-cpen-321-excavator/excavator/blob/63039243e667a5278a589bc2a0918bccbffb34d7/frontend/app/src/main/java/com/example/cpen321application/data/remote/websocket/FeedMessages.kt#L25) (`@Suppress("SENSELESS_COMPARISON")`): Same reason. This null check runs on `GemDTO` objects that Gson fills from WebSocket messages ([Gson README](https://github.com/google/gson#gson), [Kotlin `@Suppress`](https://kotlinlang.org/api/core/kotlin-stdlib/kotlin/-suppress/)).
3. [`utils/location/LocationUtil.kt#L81`](https://github.com/ubc-cpen-321-excavator/excavator/blob/63039243e667a5278a589bc2a0918bccbffb34d7/frontend/app/src/main/java/com/example/cpen321application/utils/location/LocationUtil.kt#L81) (`@SuppressLint("MissingPermission")`): A false positive. `currentPriority()` checks the permission and the function throws `SecurityException` without making the location request if the permission is missing, but lint cannot see a check made in another function. The [MissingPermission lint check documentation](https://googlesamples.github.io/android-custom-lint-rules/checks/MissingPermission.md.html) says to "suppress false positives" with "a suppression annotation ... on the enclosing element".

---

## 3. Manual Code Review Results

### 3.1. Review You Performed

- **Peer group reviewed:** TradeOff ([`juliselormey/cpen321-TradeOff`](https://github.com/juliselormey/cpen321-TradeOff))
- **Commit SHA reviewed:** `7ee336bea9c67146034e78bde72eb18ff6143139` (`main`, Nov 10, 2026), with their `CP2_TradeOff.apk`
- **Date the artifacts were exchanged:** November 18, 2026
- **Review report submitted:** [`CP3_TradeOff_Review.pdf`](res/CP3_TradeOff_Review.pdf)

We read their back end (Express, Prisma and MySQL) and Android front end, ran their back-end Jest suite from a fresh clone with coverage, and compared their tests and Codacy results against their documents.

| **Section**          | **Item**                                                                                                                                             | **Score** |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Manual code review   | Code is maintainable (well-documented, uses self-explanatory variable names, does not have complicated and long methods, magic numbers, etc.), efficient, handles error cases well | 6/10      |
| Manual test review   | Tests are complete (all APIs exposed to the front-end are tested, three main features are tested), errors and edge cases are thoroughly tested, correct assertions are used | 6/10      |
| Manual test review   | Test code is maintainable and well-structured                                                                                                          | 7/10      |
| Manual test review   | Test implementation matches the requirements and design                                                                                                | 5/10      |
| Manual test review   | Non-functional requirements are tested well                                                                                                            | 1/10      |
| Manual test review   | Tests achieve high coverage and cases of < 100% coverage are well-justified                                                                            | 3/10      |
| Manual test review   | All back-end tests can be run automatically                                                                                                            | 2/10      |
| Automated code review| Codacy runs with the required setup                                                                                                                    | 7/10      |
| Automated code review| All remaining Codacy issues are well-justified                                                                                                          | 2/10      |

#### Major Fault Reported

- **Description:** Pending limit orders never execute. A limit order ("buy only if the price drops to $X", or "sell only if it rises to $X") is checked against the price once, when it is placed ([`routes/trades.ts#L171`](https://github.com/juliselormey/cpen321-TradeOff/blob/7ee336bea9c67146034e78bde72eb18ff6143139/backend/src/routes/trades.ts#L171)); if the price is not there yet, it is saved as Pending and, for a buy, its cash is set aside. The background job that is meant to fill pending orders every 10 seconds, `startLimitOrderWorker` ([`market/limitWorker.ts#L51`](https://github.com/juliselormey/cpen321-TradeOff/blob/7ee336bea9c67146034e78bde72eb18ff6143139/backend/src/market/limitWorker.ts#L51)), is never started: the server's startup file ([`index.ts`](https://github.com/juliselormey/cpen321-TradeOff/blob/7ee336bea9c67146034e78bde72eb18ff6143139/backend/src/index.ts)) only starts the HTTPS server. So a pending order stays Pending forever, even after the price passes the limit, and its cash stays locked until the user cancels it by hand. Their tests miss it because the order test runs the job by hand ([`tests/no-mock/orders.test.ts#L283`](https://github.com/juliselormey/cpen321-TradeOff/blob/7ee336bea9c67146034e78bde72eb18ff6143139/backend/tests/no-mock/orders.test.ts#L283)). A second symptom: the Portfolio screen leaves the set-aside cash out of the user's net worth while the Leaderboard counts it, so the same user is worth $9,000 on one and $10,000 on the other while a $1,000 limit buy is pending.
- **Steps to reproduce:**
  1. Sign in and place a limit buy order for a stock with a limit just below its current price, so it does not fill right away. The order appears as Pending and its cash is set aside.
  2. Wait until the stock's price drops below the limit (or, in a test, set the price below the limit).
  3. The order is still Pending after any amount of time, because nothing on the server ever checks it again. The same applies to limit sells.
  4. Searching the code at the reviewed commit confirms it: `startLimitOrderWorker` is defined but never called.
- **Screenshots:**

  ![The server's startup file starts the HTTPS server but never starts the limit-order worker](images/peer_fault_1_index.png)

  ![The worker that would fill pending limit orders every 10 seconds](images/peer_fault_2_worker.png)

  ![startLimitOrderWorker is defined but never called; processPendingLimitOrders is only run by the worker and by a test](images/peer_fault_3_search.png)

  ![The order test fills the order by running the worker step by hand, which hides the fault](images/peer_fault_4_test.png)
- **Severity:** High. Limit orders are part of TradeOff's own main use case 2 (Buy Stocks), which promises that a pending order "can be completed or cancelled later"; in practice it can only be cancelled, and the user's cash stays locked until then.

### 3.2. Review You Received

- **Reviewing group:** TradeOff
- **Commit SHA that was reviewed:** `a5517413ec51e5eafc0b7b469840a4a5b143b3a7` (`main`, Nov 4, 2026); review dated Nov 17, 2026
- **Review report received:** [`CP3_Excavator_Review.pdf`](res/CP3_Excavator_Review.pdf)

| **Section**          | **Item**                                                                                                                                             | **Score** |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Manual code review   | Code is maintainable, efficient, handles error cases well                                                                                               | 7/10      |
| Manual test review   | Tests are complete, errors and edge cases are thoroughly tested, correct assertions are used                                                            | 9/10      |
| Manual test review   | Test code is maintainable and well-structured                                                                                                          | 10/10     |
| Manual test review   | Test implementation matches the requirements and design                                                                                                | 8/10      |
| Manual test review   | Non-functional requirements are tested well                                                                                                            | 8/10      |
| Manual test review   | Tests achieve high coverage and cases of < 100% coverage are well-justified                                                                            | 9/10      |
| Manual test review   | All back-end tests can be run automatically                                                                                                            | 10/10     |
| Automated code review| Codacy runs with the required setup                                                                                                                    | 10/10     |
| Automated code review| All remaining Codacy issues are well-justified                                                                                                          | 10/10     |

#### Major Fault Reported Against Our Project

- **Description:** Concurrent rating submissions can overwrite the correct Gem Score. When two users rate the same gem at the same time, both requests return 200, but the gem can end up with the totals of the request that finished last instead of the newest ones. In their reproduction, user A rates 5 stars and user B rates 1 star; the gem should have 2 ratings, an average of 3 and a Gem Score of 66, but it was left with 1 rating, an average of 5 and a Gem Score of 68.4. The cause was that saving a rating, recounting the gem's ratings and saving the new totals were separate steps, and nothing stopped an older recount from overwriting a newer one.
- **Severity:** High: the request reports success while the stored Gem Score is wrong, and the Gem Score is central to the app.

### 3.3. Actions Taken in Response to the Review

| **Finding** | **Action Taken** | **Commit / Location in Git** |
| ----------- | ---------------- | ---------------------------- |
| Major fault: concurrent ratings can overwrite the correct Gem Score | Each rating now takes a sequence number on the gem (an atomic increment) after it is stored and before the recount. A recount's totals are only saved if no rating with a later number has saved its totals already, and a later number's recount always includes the earlier rating, so the newest totals always win. Added their scenario as a regression test that sends two ratings at once against a real database. | `fe53336` (PR #125): [`backend/src/services/ratingService.ts#L68`](../backend/src/services/ratingService.ts#L68), [`backend/tests/no-mock/rating.test.ts#L51`](../backend/tests/no-mock/rating.test.ts#L51) |
| `gemService.ts` has too many responsibilities (about 900 lines: Gem and Place, Google Places details and app rules in one file) | Split it into five files, each with one responsibility: Gem and Place with the naming rules, the errors, the Google Places mapping, the database repository, and the service itself. No behaviour changed; all tests pass unchanged. | `602514e` (PR #122): [`backend/src/services/`](../backend/src/services/) (`gem.ts`, `gemErrors.ts`, `googlePlaces.ts`, `gemRepo.ts`, `gemService.ts`) |
| `GemRepositoryImpl.kt`: `addGem` throws a generic exception that discards the HTTP status and error body (the TODO at line 85) | The repositories now go through a shared error-handling call that returns the result or the server's error, instead of throwing `Exception("Non 200 Response")`. | `1c299e8` (PR #111): [`GemRepositoryImpl.kt`](../frontend/app/src/main/java/com/example/cpen321application/data/repositories/GemRepositoryImpl.kt), [`Resource.kt`](../frontend/app/src/main/java/com/example/cpen321application/data/repositories/Resource.kt) |
| `GemViewModel.kt` line 131: `getGemCandidates` is never called | It is now called when the user opens the list of nearby places to add as a gem, with the type filters they selected. | PR #118: [`NearbyGemsOptionsList.kt#L28`](../frontend/app/src/main/java/com/example/cpen321application/presentation/activities/discovery/composables/gemcreationsheet/nearbygemcandidates/NearbyGemsOptionsList.kt#L28) |
| `MainActivity.kt` contains a lot of commented-out code | Removed the file in the front-end refactor; its screens now live in their own activities. | `ae52653` (PR #111) |
| `Testing.md`: the front-end test steps are the course template ("buy milk") and match nothing in Excavator | Wrote end-to-end tests of our main features (Add a Gem, Make comments, Favorites), and section 4 of `Testing.md` now describes them in place of the template. | `5d21d17` (branch `Frontend-tests`): [`frontend/app/src/androidTest/e2e/`](../frontend/app/src/androidTest/e2e/); [`Testing.md`, section 4](Testing.md#4-front-end-test-specification) |

- **Findings not acted on.** For each finding you decided not to address, give the reason:
  1. **Finding:** `GemRepositoryImpl.kt` line 49: the argument of `getNewestGems` has no effect; it produces the same API request.
     - **Justification:** Correct, but it does not change what the app does: the app's only caller ([`GemViewModel.kt#L100`](../frontend/app/src/main/java/com/example/cpen321application/presentation/viewmodels/GemViewModel.kt#L100)) passes no number, so the request is always the same, and the server answers with its default of the 20 newest gems, which the dashboard shows. We will remove the unused parameter in the final release.
  2. **Finding:** The requirements say an expired login sends the user back to the sign-in screen, but the tests only check that the server rejects the request.
     - **Justification:** The server's side is tested: every interface that needs a login has tests that an invalid or expired token is answered with 401 (see `Testing.md`, section 2.1). The front-end part cannot be tested end to end within the course's rules: front-end tests must start already signed in with the TA's own account and must not mock the back end (Project Description, section 9), so a test has no way to make that account's login expire.
  3. **Finding:** The non-functional requirement tests measure how fast the server sends updates, but do not check that the updates appear on the screen.
     - **Justification:** Our requirement is that an update reaches every user in range within 1 second ([Requirements_and_Design.md, section 3.7](Requirements_and_Design.md#37-non-functional-requirements)). The test measures exactly that, at 250 real WebSocket clients connected the same way the app is, from the moment the request is sent until each client receives the update. Drawing the update on the screen is the Android UI's work and is not part of the requirement.
