# Requirements and Design

## 1. Change History

| **Change Date**   | **Modified Sections** | **Rationale** |
| ----------------- | --------------------- | ------------- |
| 2026-10-31 | 2 | The Gem Score uses Excavator users' ratings, not Google Trends data, so the description now matches the implementation. |
| 2026-10-31 | 3.7, 4.7 | Added the two non-functional requirements and how they are met; both are tested automatically in `backend/tests/nfr`. |
| 2026-10-31 | 4.1 | Gems: ratings, login on writes, internal interfaces. Live Feed: `gem.updated`. Users: profile routes. New Favorites component. Matches the implemented backend. |
| 2026-10-31 | 4.2 | Added the Favorites and Ratings collections; Gems store rating totals; comments store their author. |
| 2026-10-31 | 4.4 | Added the backend frameworks and libraries. |
| 2026-11-03 | 4.5 | Added the dependencies diagram: front end, the four back-end components, the five MongoDB collections and the two Google services, with the interfaces each arrow uses. |
| 2026-11-03 | 4.6 | Added sequence diagrams for the five major use cases (View a Gem, Add a Gem, Contribute to GemScore, View new Gems nearby, Initialize session), using the components and interfaces of 4.1 and 4.5. |
| 2026-11-03 | 4.1 | Corrected the interfaces to match the code: `GET /user/me` returns `name` as an object; feed messages over 1024 bytes close the connection; rating and favorites routes answer 401 before 405; added default and maximum values (radius, limit, comment length) and the missing 400, 401 and 404 responses. |
| 2026-11-04 | 4.1 | `GET /place/nearby` now takes several place types in `type`, so the app can search with all the filters the user selected. |
| 2026-11-04 | 3.1, 3.2, 3.3, 3.4 | Updated the features, use case diagram, actors and use cases to match the implemented app: added Favorites, Browse Gems on the map, Choose a place to add, and Sign out; removed the nicheness API (nicheness is computed by the Gem Score formula) and "Authenticate API calls" (the app does it on every request; it is not a user goal); described the Google actors. |
| 2026-11-04 | 4.5, 4.6 | Redid the diagrams to the course conventions: every synchronous call has a labelled return, WebSocket messages are asynchronous, database calls are the real queries, error cases are in `alt` frames, values flow from earlier messages, and lifeline and actor names match 3.3 and 4.5 (Frontend, Google Places API, Signed-in User, Guest). |
| 2026-11-04 | 4.5, 4.6 | Simplified the diagrams to a high level: one database, plain-language labels instead of function names. Every failure is now an `alt` branch at the step where it happens. Add a Gem is split into Choose a place to add and adding the picked place, so a failed search ends the flow. |
| 2026-11-04 | 3.5, 4.6 | Wrote the five formal use cases (View a Gem, Add a Gem, Contribute to GemScore, View new Gems nearby, Mark a Gem as favorite) with every failure scenario. Replaced Initialize session with Mark a Gem as favorite, since the formal use cases must exclude authentication. Add a Gem now matches the app: the place is picked from the list of nearby places. |
| 2026-11-17 | 4.1, 4.2 | Gems: new `GET /gem/:pk/photo` and a `photoUrl` on every gem, so the dashboard can show place photos; `GET /gem/newest` can be limited to gems near the user. Gems store the name of their Google photo. |
| 2026-11-17 | 3.2, 3.3, 3.4, 3.5 | Following the CP2 feedback: one User actor, since the Guest actor could only sign in; no include or extend relationships in the use case diagram, so *View comments* is its own goal and choosing a place is part of *Add a Gem*; the formal use cases are reordered (*Add a Gem* first), *Make comments* replaces *Mark a Gem as favorite*, and losing the live-update connection in Use Case 4 now shows a message. |
| 2026-11-17 | 4.2, 4.5, 4.6 | Following the CP2 feedback: 4.2 now says there is one database with five collections; the dependencies diagram has no labels on its arrows; every sequence diagram now branches after a result (one return per call, then `alt` on it), and they follow the new order of 3.5, with *Make comments* in place of *Mark a Gem as favorite*. |
| 2026-11-18 | 3.4, 3.5, 4.1, 4.6 | `GET /place/nearby` leaves out places that are already gems instead of marking them with `isGem`, so the list when adding a gem only shows places that can be added. |
| 2026-11-18 | 4.1 | Favorites: `POST /user/favorites` returns the whole gem, like `GET /user/favorites`, instead of only its name, so the app can show it without another request. |
| 2026-11-18 | 4.1, 4.2 | Ratings: two users rating a gem at once could leave the older totals and Gem Score stored (found in peer review). Each rating now takes a sequence number, and only the latest rating's totals are saved. |
| 2026-11-29 | 3.5 | Add a Gem 4b, 5b and 5c and Make comments 2b now give the messages the app actually shows. |
| 2026-12-01 | 3.2, 3.5, 4.1, 4.2 | Comments are listed newest first and carry their date and whether the signed-in user wrote them; users can delete their own comments, and deletions reach every nearby user through the live comment feed; the dashboard can load the newest comments near the user. |
| 2026-12-02 | 3.5, 4.1 | Comments are now limited to 256 characters (was 1000), matching the app's comment field. Make comments 3b now describes what the app does: the field stops at 256 characters. |
| 2026-12-02 | 3.2, 3.5, 4.1, 4.2, 4.5, 4.6 | Following the CP3 feedback: use case ovals named exactly as in 3.4 (no parentheses). 4.1: comments move to a new Social component and ratings to a new Ratings component, so Gems no longer holds them; Gems lists the interfaces the other components call (`getGem`, `getGems`, `getGemsWithImages`, `getGemNamesNear`, `nextRatingSeq`, `applyAppRatings`); Users gains `PATCH /user/me`; ratings allow half stars. 4.2 assigns each collection to its component. 4.5: the new components, and one Frontend → Live Feed arrow. 4.6: back-end calls use the 4.1 interface names (also in View new Gems nearby); Contribute to GemScore and Make comments go through Ratings and Social, and Make comments shows the new comment pushed through the Live Feed. Make comments step 4: new comments go at the top, since the list is newest first. |
| 2026-12-02 | 3.1, 3.2, 3.4 | New use cases *Delete a comment* (feature 5) and *View latest comments nearby* (feature 3), served by `DELETE /gem/:pk/comments/:commentId`, `GET /comments/newest` and the `/feed/comments` Live Feed. *View comments* now says other users' new and deleted comments appear live. Use cases renumbered 1–15. |
| 2026-12-02 | 3.4 | Sign out now says how: a "Sign out" button on the dashboard, with a confirmation, which forgets the login and Google's saved sign-in. |
| 2026-12-02 | 2, 3.1, 4.1, 4.2, 4.8 | The Gem Score counts each Excavator rating by its rater's credibility and its age. New 4.8 describes the credibility algorithm (iterated to a fixed point over all ratings, recomputed hourly); Ratings gains `updateCredibility`; users store their credibility, and gems the weighted ratings their score uses. |
| 2026-12-02 | 3.5, 4.1 | Gem photos: `GET /gem/:pk/photo` returns `{ imageUrl }` (it said a 302 redirect, which the code doesn't do); `GET /gem/newest` and `GET /user/favorites` send each gem's `imageUrl`; which screens use which. View a Gem 6a1: a grey "No photo" box, as the app shows. |
| 2026-12-02 | 2, 3.1, 3.4, 3.5, 4.1, 4.6 | Contribute to GemScore: the rater sees the new Gem Score on the gem's info sheet right away, and other users see it the next time their app loads the gem (a design choice, explained in step 5); before, step 5 said other users saw it live, which the app doesn't do. The overview, the Live feed feature and View new Gems nearby no longer say rated gems update live. `gem.updated` notes that the app doesn't use it. The two sequence diagrams match. |
| 2026-12-02 | 3.5, 4.1, 4.6 | Error messages match the app: every message the use cases quote is now the one the app shows, which is usually the server's own message after "Error: " (e.g. "Error: Rate Gem failed."), or "Please check your network connection" when the server can't be reached. View a Gem matches the app: the map shows the 20 nearest gems (`GET /gem/nearby`), and a gem's panel uses the gem already loaded, so the failures of loading one gem, a too-large map area and a deleted gem are gone. View new Gems nearby: location is asked for on opening the Dashboard and the newest gems wait for it; a lost live-update connection shows no message and reconnects when the User comes back to the Dashboard. Add a Gem 5a no longer says the map is updated. Make comments: the button is "Send Comment", and a failed post keeps the comments shown. 4.1: `GET /gem` and `GET /gem/within` are not called by the app. The sequence diagrams of the five use cases match. |
| 2026-12-02 | 4.1 | Social: a comment's `dateAdded` is now only the date it was posted (`YYYY-MM-DD`, UTC), not the date and time. |
| 2026-12-02 | 3.2 | Re-exported the use case diagram from `use_case_diagram.drawio`: no parentheses in the use case names, and the new *Delete a comment* and *View latest comments nearby* use cases, so it shows all 15 use cases of 3.4. |
| 2026-12-02 | 3.4 | Sign out moved from a dashboard button to a sign-out icon in the navigation bar, on every screen. |
| 2026-12-02 | 3.5, 4.6 | Seven formal use cases instead of five (also in the 4.6 title). New Use Case 6 *Manage favorites* (mark, view newest first, remove from the gem or by long-pressing its card) and Use Case 7 *Delete a comment* (the delete button on the User's own comments, confirmed or cancelled; other users see it disappear live). |
| 2026-12-02 | 3.4, 3.5 | View new Gems nearby and View latest comments nearby: the dashboard's lists follow the User when they move, and only show gems, and comments on gems, within 2 km of them. |
| 2026-12-02 | 3.5, 4.1, 4.7 | View a Gem: the map shows every gem within 5 km instead of the 20 nearest (`GET /gem/nearby` has no default limit any more), and a gem opened from the Dashboard always has a marker. |
| 2026-12-03 | 2, 3.1, 3.4, 3.5, 4.1 | Overview and Live feed feature: the Gem Score updates right away for the user who rated the gem, and for others when their app next loads it (not live). Browse Gems on the map matches the app (every gem within 5 km, and the User's favorites). View new Gems nearby no longer says rescored gems appear. Manage favorites: the screen is titled "Favorites" (no "Your favorites:" any more). 4.1: `applyAppRatings` takes the credibility-weighted ratings, as in 4.8 and the code; the map's gems get no photo because the map has no limit (not 50). Markdown formatting fixes in 3.5. |

---

## 2. Project Description

Excavator is an app designed to let you find niche, high quality locations in your area, or hidden gems. The app features three main screens. A dashboard where users can see the latest gems, a discovery screen, where users can see all the gems in their area on a Google Maps-like screen, and the favorites screen, where users can see all the gems they have added to their favorites. Excavator features a special metric for each gem posted that is known as the Gem Score. The Gem Score is a score from 0 to 100, computed by Excavator from Google Places data (the number of reviews and their average rating) and from Excavator users' own ratings. It rewards places that are both well rated and little known. When a user rates a gem, the Gem Score they see updates right away; other users see the new score the next time their app loads the gem. Not every rating counts the same: each user's ratings count by how credible they are, which Excavator works out from how well each user's ratings agree with everyone else's, so a few careless or dishonest ratings can't push a gem up or down.

---

## 3. Requirements Specification

### **3.1. List of Features**

1. **Authentication**: Users sign in with their Google account (Google OAuth). The server then issues its own login token (JWT), which the app sends with every request.
2. **Gems and Gem Score**: A gem is a real place that users add from nearby places. Each gem has a Gem Score from 0 to 100 that rewards places that are both well rated and little known. Users browse gems on a map and open a gem to see its details and score.
3. **Live feed**: New gems, and new and deleted comments, appear in real time for users near them, without refreshing. A gem's new Gem Score after a rating shows right away for the user who rated it, and for other users the next time their app loads the gem.
4. **In-app ratings**: Users rate gems from 1 to 5 stars, and their ratings feed into the gem's Gem Score. Each user's ratings count by their credibility, computed from how well their ratings agree with other users' (see 4.8), and recent ratings count more than old ones.
5. **Comments**: Users read and write comments on gems, and delete their own.
6. **Favorites**: Users save gems to a favorites list that follows their account.

### **3.2. Use Case Diagram**

![Use case diagram](./images/use_case_diagram.png)

### **3.3. Actors Description**

1. **User**: Someone using the app with their Google account. They sign in first, and can then use every feature of the app. There is no admin or other role.
2. **Google Sign-In**: Google's authentication service. It signs the user in and gives the app an ID token, which the server verifies.
3. **Google Places API**: Google's place database. It lists the places near a user who is adding a gem, gives the chosen place's location, rating and review count, and provides the photos shown for each gem.

### **3.4. Use Case Description**

- Use cases for feature 1: Authentication
  1. **Sign in**: The User signs in with their Google account, the first time they open the app or after their login has expired.
  2. **Sign out**: The User taps the sign-out icon at the end of the navigation bar, on any screen, and confirms; the app forgets their login and Google's saved sign-in, and returns to the sign-in screen, from which they can sign in again.
- Use cases for feature 2: Gems and Gem Score
  3. **Add a Gem**: The User picks a place within 200 m of them from a list of nearby places that aren't gems yet, optionally filtered by type (e.g. café, park), and adds it as a gem; the gem is then scored and shared with nearby users.
  4. **Browse Gems on the map**: The User opens the Discovery screen and sees a marker for every gem within 5 km of them, and for each of their favorites.
  5. **View a Gem**: The User opens a gem and sees its photo, its details and its Gem Score.
- Use cases for feature 3: Live feed
  6. **View newest Gems**: The User opens the dashboard and sees the most recently added gems near them, with their photos.
  7. **View new Gems nearby**: With the app open, gems added near the User appear without refreshing.
  8. **View latest comments nearby**: The User opens the dashboard and sees the newest comments on gems near them, newest first, with the gem each is on; new comments appear and deleted ones disappear without refreshing. Near means within 2 km; the list follows the User when they move.
- Use cases for feature 4: In-app ratings
  9. **Contribute to GemScore**: The User rates a gem from 1 to 5 stars; the gem's Gem Score is recomputed right away and shown on the gem's info sheet.
- Use cases for feature 5: Comments
  10. **View comments**: The User opens a gem's comments and reads what other users wrote, newest first; comments other users post or delete while it is open appear or disappear without refreshing.
  11. **Make comments**: The User writes a comment on a gem and posts it; it shows their name.
  12. **Delete a comment**: The User deletes one of their own comments; it disappears from their screen, and from the screens of other users near the gem who are viewing it. Other users' comments can't be deleted.
- Use cases for feature 6: Favorites
  13. **Mark a Gem as favorite**: The User taps "favorite" on a gem to add it to their favorites.
  14. **View favorites**: The User opens the favorites screen and sees their favorite gems, most recently added first.
  15. **Remove a favorite**: The User removes a gem from their favorites.

### **3.5. Formal Use Case Specifications (7 Most Major Use Cases)**

#### Use Case 1: Add a Gem

**Description**: A User adds a place near them as a gem, picking it from a list of nearby places that can be filtered by type. The new gem is scored and shown to nearby users.

**Primary actor(s)**: User

**Main success scenario**:

1. The User taps "Add gem" on the Discovery screen.
2. The app gets the User's location, asking for location permission if it hasn't been granted.
3. The User optionally selects type filters (e.g. café, park).
4. The app lists the places within 200 m of the User that aren't gems yet, nearest first.
5. The User picks a place and confirms adding it.
6. The app shows the new gem, with its Gem Score, on the map.
7. Other users with that area open see the new gem appear without refreshing.

**Failure scenario(s)**:

- 2a. The User denies location permission.
  - 2a1. The app shows "Location is required", with "Try again" (asks again) and "Close app"; the app can't be used without the User's location.
- 4a. There are no places within 200 m (for the selected filters).
  - 4a1. The app shows "No gem candidates found! Check back later" with an "Ok" button that closes the list.
  - 4a2. The User can change the filters or move and try again.
- 4b. Google Places rejects one of the selected filters as a place type.
  - 4b1. The app shows "Invalid place type." with an "Ok" button that closes the list.
- 4c. The places can't be loaded (Google Places is unavailable, a server error, or no connection).
  - 4c1. The app shows the reason, "Google Places unavailable.", "Nearby search failed." or "Please check your network connection", with an "Ok" button that closes the list.
- 5a. The place is already a gem (for example, another User added it at almost the same time).
  - 5a1. The app shows "Error: Gem already exists." and nothing is added.
- 5b. The User is more than 200 m from the place (for example, they moved after the list was loaded).
  - 5b1. The app shows "Error: Too far from place." and the gem is not added.
- 5c. The place no longer exists on Google Places.
  - 5c1. The app shows "Error: Place does not exist." and the gem is not added.
- 5d. The User's login has expired.
  - 5d1. The app returns to the sign-in screen; after signing in, the User can try again.
- 5e. The gem can't be added (no connection, a server error, or Google Places is unavailable).
  - 5e1. The app shows "Error: Add Gem failed.", "Error: Google Places unavailable." or "Error: Please check your network connection". Nothing is added.

#### Use Case 2: View a Gem

**Description**: A User finds a gem on the map or the dashboard and opens it to see its photo, Gem Score, rating and comments.

**Primary actor(s)**: User

**Main success scenario**:

1. The User opens the Discovery screen.
2. The app shows a marker for every gem within 5 km of the User, and for each of the User's favorites. If the User came from a gem or comment on the Dashboard, that gem has a marker too.
3. The User taps a gem's marker (or a gem card on the Dashboard, which opens the Discovery screen on that gem).
4. A half-height panel appears with the gem's name and Gem Score.
5. The User pulls up the panel to full screen.
6. The app shows the gem's photo, Gem Score, star rating and comments.

**Failure scenario(s)**:

- 2a. The gems can't be loaded (no connection, or a server error).
  - 2a1. The app shows "Error: Get Gems failed." or "Error: Please check your network connection".
  - 2a2. The map keeps the markers it already shows, and loads the gems again the next time the Discovery screen opens or a gem's panel is closed.
- 6a. The gem has no photo, or the photo can't be loaded.
  - 6a1. The app shows a grey "No photo" box instead; the rest of the details still show.

#### Use Case 3: Contribute to GemScore

**Description**: A User rates a gem from 1 to 5 stars, in half-star steps; the gem's Gem Score is recomputed and shown to them right away.

**Primary actor(s)**: User

**Main success scenario**:

1. The User opens a gem (Use Case 2).
2. The User taps and drags the star rating bar to their desired rating, from 1 to 5 stars in half-star steps. When they let go, the app shows a Submit button and a Cancel button.
3. The User taps Submit, and the app sends the rating to the server.
4. The star rating on the gem info sheet shows the User's rating, and it stays the same after the User closes and reopens the gem. If the User had rated the gem before, the new rating replaces the old one.
5. The gem info sheet shows the gem's new Gem Score. Other users see it the next time their app loads the gem: when they open it, or when the map reloads its gems.

*Design choice*: other users' screens are not updated live when a gem is rated. One rating moves a Gem Score only a little, and a score a few minutes old misleads no one, so the live feed is used for new gems (Use Case 4), where it matters. The server already pushes `gem.updated` after each rating (4.1, Live Feed), so the app could show rescores live later without any back-end change.

**Success scenario 2 (cancel a rating)**:

1. The User opens a gem (Use Case 2).
2. The User drags the star rating bar to a new rating; the app shows Submit and Cancel.
3. The User taps Cancel.
4. The app hides the Submit and Cancel buttons, and the star rating returns to its previous value. Nothing is sent to the server.

**Failure scenario(s)**:

- 3a. The gem no longer exists.
  - 3a1. The app shows "Error: No such Gem.".
- 3b. The User's login has expired.
  - 3b1. The app returns to the sign-in screen; after signing in, the User can rate again.
- 3c. The rating can't be saved (no connection, or a server error).
  - 3c1. The app shows "Error: Rate Gem failed." or "Error: Please check your network connection".
  - 3c2. The gem keeps its previous Gem Score, and the server keeps the User's previous rating; the stars show the gem's previous rating again once the gem is reopened.

#### Use Case 4: View new Gems nearby

**Description**: A User with the Dashboard open sees the newest gems, and gems that are added near them appear without refreshing.

**Primary actor(s)**: User

**Main success scenario**:

1. The User opens the Dashboard; the app asks for location permission if it hasn't been granted.
2. The app shows the most recently added gems near the User (within 2 km).
3. The app starts receiving live updates for the area around the User.
4. When another User adds a gem near the User, it appears at the top of the list.

**Failure scenario(s)**:

- 1a. The User denies location permission.
  - 1a1. The app shows "Location is required", with "Try again" (asks again) and "Close app"; the newest gems load once the User allows location.
- 2a. The gems can't be loaded (no connection, or a server error).
  - 2a1. In place of the list, the app shows "Error fetching gems" with the reason, "Get Gems failed." or "Please check your network connection".
  - 2a2. The app loads the gems again the next time it starts.
- 4a. The live-update connection is lost.
  - 4a1. No message is shown; the list keeps the gems it already shows, but new gems stop appearing.
  - 4a2. The app connects again when the User comes back to the Dashboard from another screen.

#### Use Case 5: Make comments

**Description**: A User writes a comment on a gem. The comment appears, with their name, in the gem's comments for every user who opens the gem.

**Primary actor(s)**: User

**Main success scenario**:

1. The User opens a gem (Use Case 2) and opens its comments.
2. The app shows the gem's comments, newest first.
3. The User types a comment and taps "Send Comment" (the arrow button). While the keyboard is open, the gem's photo is hidden, so the comment field stays in view.
4. The app adds the comment at the top of the list, with the User's name.

**Failure scenario(s)**:

- 2a. The comments can't be loaded (no connection, or a server error).
  - 2a1. In place of the comments, the app shows "Error fetching comments" with the reason, "Get comments failed." or "Please check your network connection"; they load again when the User reopens the gem.
- 2b. The gem has no comments yet.
  - 2b1. The app shows "No comments yet!".
- 3a. The comment is empty or only spaces.
  - 3a1. The "Send Comment" button stays disabled.
- 3b. The User types more than 256 characters.
  - 3b1. The comment field stops at 256 characters; the extra characters are not added.
- 4a. The gem no longer exists.
  - 4a1. The app shows "Error: No such Gem.". The comment is not posted.
- 4b. The User's login has expired.
  - 4b1. The app returns to the sign-in screen; after signing in, the User can post again.
- 4c. The comment can't be saved (no connection, or a server error).
  - 4c1. The app shows "Error: Add comment failed." or "Error: Please check your network connection". The comment is not posted, and the comments already shown stay.

#### Use Case 6: Manage favorites

**Description**: A User saves gems to a favorites list that follows their account, sees their favorites on the Favorites screen, most recently added first, and removes gems from it.

**Primary actor(s)**: User

**Main success scenario**:

1. The User opens a gem that isn't one of their favorites (Use Case 2). The star next to its name is grey.
2. The User taps the star. It turns yellow, and the app adds the gem to the User's favorites.
3. The User taps "Favorites" in the navigation bar.
4. The app shows the "Favorites" screen, with a card for each of the User's favorite gems, marked with a ★, most recently added first.
5. The User long-presses a gem's card.
6. The app asks "Remove this gem from favorites?", with Cancel and Confirm buttons.
7. The User taps Confirm.
8. The app removes the gem from the User's favorites, and its card disappears.

**Success scenario 2 (remove a favorite from the gem)**:

1. The User opens a gem that is one of their favorites (Use Case 2). Its star is yellow.
2. The User taps the star. It turns grey, and the app removes the gem from the User's favorites.
3. The gem's card is no longer on the Favorites screen.

**Failure scenario(s)**:

- 2a. The User already has 500 favorites.
  - 2a1. The app shows "Error, max favourites reached." and the gem is not added.
- 2b. The favorite can't be saved (no connection, or a server error).
  - 2b1. The app shows "Error:" and the reason (e.g. "Please check your network connection"), and the gem is not added.
- 2c. The gem no longer exists.
  - 2c1. The app shows "Error: No such Gem." and the gem is not added.
- 4a. The User has no favorites yet.
  - 4a1. The app shows the "Favorites" screen with an empty list.
- 4b. The favorites can't be loaded (no connection, or a server error).
  - 4b1. The app shows "Error fetching gems" and the reason instead of the list.
- 7a. The User taps Cancel.
  - 7a1. The dialog closes, and the gem stays in the User's favorites.
- 8a. The favorite can't be removed (no connection, or a server error).
  - 8a1. The gem stays in the User's favorites, and its card stays on the screen.

#### Use Case 7: Delete a comment

**Description**: A User deletes one of their own comments on a gem. It disappears from their screen, and from the screens of other users who have the gem's comments open. Other users' comments can't be deleted.

**Primary actor(s)**: User

**Main success scenario**:

1. The User opens a gem (Use Case 2) and opens its comments.
2. The app shows the gem's comments, newest first. Each of the User's own comments has a red delete button (an X) next to the author's name.
3. The User taps the delete button on one of their comments.
4. The app asks "Delete this comment?", with Cancel and Confirm buttons.
5. The User taps Confirm.
6. The app deletes the comment, and it disappears from the list. Other users near the gem who have its comments open see it disappear too, without reopening the gem.

**Failure scenario(s)**:

- 2a. None of the gem's comments are the User's.
  - 2a1. No comment has a delete button, so the User can't delete any of them.
- 5a. The User taps Cancel.
  - 5a1. The dialog closes, and the comment stays.
- 6a. The comment can't be deleted (no connection, a server error, or the comment or gem no longer exists).
  - 6a1. The comment stays in the list. The app shows no error message.

### **3.6. Screen Mock-ups**

![Frontend Screens Diagram](images/frontend_screens_diagram.jpg)

### **3.7. Non-Functional Requirements**

1. **Live updates arrive within 1 second**
    - **Description**: When a gem is added, or its Gem Score changes because someone rated it, every user whose map is open within range of it receives the update within 1 second of the request that caused it, even with 250 users connected at once. Users out of range receive nothing.
    - **Justification**: Live updates are what make Excavator's map feel shared; an update that takes several seconds is indistinguishable from refreshing. One second is the usual limit for a response to feel immediate and keep the user's flow (Nielsen, *Usability Engineering*, 1993). 250 concurrent users is several times the number of people expected around the same area during the course demo and peer testing.

2. **The map stays fast with many gems**
    - **Description**: With 10,000 gems stored, 95% of the map's queries (the gems inside the visible map area, and the gems near a point) are answered within 500 ms.
    - **Justification**: The discovery screen re-queries every time the user pans or zooms, so slow queries make the map feel stuck. 500 ms leaves half of the 1-second responsiveness limit for the network and drawing the pins. 10,000 gems is far more than a city will have during the course, so the requirement shows the design keeps working as gems accumulate.

---

## 4. Designs Specification

### **4.1. Main Components**

1. **Gems**
    - **Purpose**: Adds, validates, scores and lists gems. A gem is a Google Places place, identified by its Google name `places/<place ID>`. A place can only be added by a signed-in user, if it exists on Google Places and is within 200 m of them. Each gem has a Gem Score from 0 to 100 that rewards places that are both well rated and little known. The Google ratings and Excavator users' ratings are pulled together toward 3.0 when there are few of them: R_adj = (v·rating + u·r_app + 15·3.0) / (v + u + 15), where v is the Google review count and rating its average, and u is the number of Excavator ratings and r_app their average. Quality is Q = (R_adj − 1) / 4, nicheness is N = 1 / (1 + v / 200), and the score is 100 · Q^0.6 · N^0.4. Excavator ratings change quality only, since nicheness measures how well known a place is in general. A Google rating that is missing counts as no rated reviews, but its review count still sets N.
    - **Interfaces**:
        1. `GET /gem?name=places/<place ID>` → the gem
            - **Purpose**: Gets one gem. The app doesn't call it: a gem's info sheet shows the gem from the list it was opened from. Returns 400 if `name` is missing or not `places/<place ID>` (the database is not queried), and 404 if no gem has that name.
        2. `POST /gem { name, latitude, longitude }` → 201 with the new gem (requires login)
            - **Purpose**: Adds a place as a gem, recording the signed-in user as `addedBy`. `latitude` / `longitude` are the user's location; the place must be within 200 m. The new gem is scored and pushed to nearby users through the Live Feed. Returns 400 if `name` or the location is malformed, 401 if not signed in, 409 if the gem already exists, 422 if the place doesn't exist or is too far away, and 502 if Google Places is unavailable.
        3. `GET /gem/nearby?lat&lng[&radius][&limit]` → gems, nearest first
            - **Purpose**: Gems around the user, for the Discovery map (the app asks for all of them within 5 km). `radius` is in metres, 5000 by default and at most 50000; `limit` is at most 50, and without it every gem in range is returned. Returns 400 if the location is missing or out of range, or if `radius` or `limit` is not a whole number in range.
        4. `GET /gem/within?south&west&north&east[&limit]` → gems, highest Gem Score first
            - **Purpose**: Gems inside a map area, for a map that follows what is on screen. The app doesn't call it yet: the Discovery map uses `GET /gem/nearby`. `limit` is 20 by default and at most 50. The area must not cross the antimeridian. Returns 400 if a bound is missing or out of range, south ≥ north, west ≥ east, or `limit` is invalid.
        5. `GET /gem/newest[?lat&lng[&radius]][&limit]` → gems, newest first
            - **Purpose**: The latest gems, for the dashboard. With `lat` / `lng`, only the gems within `radius` metres of the user (default 5000, max 50000); without them, gems anywhere. `limit` is 20 by default and at most 50; 400 if it is invalid. Each gem also has `imageUrl`, a short-lived link to a 400-pixel photo of the place for its card, or `null` if it has none (see interface 6).
        6. `GET /gem/:pk/photo[?maxWidth]` → `{ imageUrl }`
            - **Purpose**: A link to a photo of the gem whose place ID is `pk`, at most `maxWidth` pixels wide (default 800, max 4800), or `imageUrl: null` if Google has no photo of the place. Every gem's JSON has a `photoUrl`, the path of this route for that gem. Only `GET /gem/newest` and `GET /user/favorites` send each gem with its `imageUrl` already, for their cards; the app calls this route for the gem info sheet, and for gems that arrive without `imageUrl` but are shown on a card (a live `gem.added`, a gem just added as a favorite). The map's gems get no photo, since there is no limit on how many it shows and each photo is a Google request. The photo comes from Google Places through the server, so the Google API key never reaches the app; the server stores the name of the place's first photo and asks Google for a short-lived link on each request, so the link is never stored or cached (`Cache-Control: no-store`). Gems whose place ID Google doesn't know (e.g. demo data) get the photo of the best text-search match for their name near their location. Returns 400 if `pk` or `maxWidth` is invalid, 404 if the gem doesn't exist, and 502 if Google Places is unavailable.
        7. `GET /place/nearby?lat&lng[&type=cafe,park]` → up to 20 places within 200 m that are not gems yet, nearest first
            - **Purpose**: Lets the user pick a place that isn't labelled on the map when adding a gem. Places that are already gems are left out, since they can't be added again; the app then sends its `name` to `POST /gem`. `type` optionally limits the list to one or more Google Places types, comma-separated (`type=cafe,park`) or repeated (`type=cafe&type=park`), so the app can send all the filters the user selected; a place matching any of them is listed. Returns 400 if the location is invalid, or a type is empty, malformed or unknown to Google, or there are more than 50, and 502 if Google Places is unavailable.
        8. `Gem getGem(String name)` and `boolean hasGem(String name)`
            - **Purpose**: Look a gem up, or only check that it exists. Used by Ratings and Social before acting on a gem, by Social to find where a gem is when telling the Live Feed, and by Favorites before adding a favorite.
        9. `List<Gem> getGems(List<String> names)` and `List<GemWithImage> getGemsWithImages(List<String> names)`
            - **Purpose**: Load several gems in one query, in the order given; names with no gem are left out. Used by Social for the newest comments' gems, and by Favorites (with thumbnail URLs) for a user's favorite gems.
        10. `List<String> getGemNamesNear(LatLng center, int radius)`
            - **Purpose**: The names of every gem within `radius` metres of `center`. Used by Social to find the newest comments near the user.
        11. `int nextRatingSeq(String name)` and `Gem applyAppRatings(String name, int count, double average, int ratingSeq, WeightedRating credible)`
            - **Purpose**: Used by Ratings after storing a rating: takes the rating's sequence number on the gem, then stores the gem's new rating totals and recomputed Gem Score, unless a later rating's totals are already stored. `count` and `average` are the plain totals shown in the app; `credible` is the same ratings' average and total weight once each counts by its rater's credibility and its age (4.8), which the Gem Score uses (without it, the score uses `count` and `average`). Returns the gem as stored.
    - Any other method on these paths gets 405 with an `Allow` header.
2. **Live Feed**
    - **Purpose**: Pushes newly added gems, gems whose Gem Score changed after a rating, and new and deleted comments to the users near them as they happen, so other users' actions appear on the map without refreshing. It runs as a WebSocket on the same server as the REST API. Each connected app tells the server where it is, and when a gem is added or changes, the server sends it to every app whose area contains it. A WebSocket was chosen over polling because new gems should show up immediately and an idle connection costs almost nothing, while polling would mean many empty requests.
    - **Interfaces**:
        1. WebSocket `/feed`, client → server: `{ type: "subscribe", latitude, longitude, radius? }`; server → client: `{ type: "subscribed", latitude, longitude, radius }`
            - **Purpose**: Starts listening for new gems within `radius` metres of the user (default 5000, max 50000). Sending it again moves the area, at most once a second. An invalid message (not JSON, a binary message, an unknown `type`, a location or radius out of range, or a second subscribe within a second) gets `{ type: "error", message }` and the connection stays open. A message over 1024 bytes closes the connection instead (WebSocket close code 1009).
        2. WebSocket `/feed`, server → client: `{ type: "gem.added", gem }`
            - **Purpose**: A gem was just added within the client's area; `gem` is the same gem JSON that `POST /gem` returns.
        3. WebSocket `/feed`, server → client: `{ type: "gem.updated", gem }`
            - **Purpose**: A gem within the client's area changed, e.g. its Gem Score after someone rated it; `gem` is the gem as it is now. The app doesn't use it yet: other users see a new Gem Score the next time they load the gem (Use Case 3, design choice).
        4. `int publishGemAdded(Gem gem)` and `int publishGemUpdated(Gem gem)`
            - **Purpose**: Called by Gems after a gem is added, and by Ratings after a gem is rescored; sends it to every subscribed client in range and returns how many it was sent to. A failure here never fails adding or rating the gem.
        5. WebSocket `/feed/comments`, client → server: `{ type: "subscribe", latitude, longitude, radius? }`; server → client: `{ type: "subscribed", latitude, longitude, radius }`
            - **Purpose**: Starts listening for new comments on every gem within `radius` metres of the user. Same rules, limits and errors as `/feed`; a client subscribes to each feed separately.
        6. WebSocket `/feed/comments`, server → client: `{ type: "comment.added", gem, comment }`
            - **Purpose**: Someone just commented on a gem within the client's area; `gem` is the gem JSON (so the app knows which gem and where) and `comment` is the same JSON that `POST /gem/:pk/comments` returns, without `isCreator` (the feed doesn't know who is listening).
        7. WebSocket `/feed/comments`, server → client: `{ type: "comment.deleted", gem, commentId }`
            - **Purpose**: A comment on a gem within the client's area was deleted by its author, so every app showing it can remove it.
        8. `int publishCommentAdded(Gem gem, Comment comment)` and `int publishCommentDeleted(Gem gem, String commentId)`
            - **Purpose**: Called by Social after a comment is stored or deleted; sends it to every client subscribed near the gem and returns how many it was sent to. A failure here never fails adding or deleting the comment.
3. **Users**
    - **Purpose**: Signs users in with Google and keeps their profile (their name from Google, and the name they show to other users). After verifying the Google ID token, the server issues its own JSON Web Token (JWT), valid for 7 days, which the app sends as `Authorization: Bearer <token>`. A JWT was chosen over server-side sessions because it survives server restarts and needs no session store; the server still checks the user exists on every request.
    - **Interfaces**:
        1. `POST /user/auth/google { idToken }` → `{ sessionId }`
            - **Purpose**: Signs in with a Google ID token, creating the user on their first sign-in. `sessionId` holds the JWT. Returns 400 if there is no JSON body or `idToken` is missing or not a string, and 401 if Google rejects the token.
        2. `GET /user/me` → `{ id, name: { full, given?, family? }, displayName }` (requires login)
            - **Purpose**: Reads the signed-in user's profile. `name` is the user's name from Google; `given` and `family` are left out when Google doesn't have them. `displayName` is the name shown to other users on their comments. Returns 401 if not signed in. Signing out is done on the app by discarding the token.
        3. `PATCH /user/me { displayName }` → the updated profile, as `GET /user/me` returns it (requires login)
            - **Purpose**: Sets the name shown to other users, e.g. on the comments they write from then on. It is stored trimmed. Returns 400 if `displayName` is missing, not a string, blank, over 50 characters after trimming, or has control characters, and 401 if not signed in.
        4. `void reqJwt(Request req, Response res, NextFunction next)`
            - **Purpose**: Express middleware for routes that need a signed-in user: checks the Bearer JWT, loads the user into `req.user`, and answers 401 otherwise. Used by Gems, Ratings, Social, Favorites and Users.
        5. `User currentUser(Request req)`
            - **Purpose**: Gives a route handler that runs after `reqJwt` the signed-in user, e.g. for a gem's `addedBy`.
4. **Favorites**
    - **Purpose**: Keeps each user's favorite gems on the server, so they follow the user to a new phone and stay separate when several people use the same phone. Every route acts on the signed-in user's own list, so no user ID appears in the URL and nobody can read or change someone else's favorites. Adding a favorite twice changes nothing; a user can have up to 500.
    - **Interfaces**:
        1. `GET /user/favorites` → the favorite gems, most recently added first, each with `imageUrl` as in `GET /gem/newest` (requires login)
            - **Purpose**: Loads the favorites screen.
        2. `POST /user/favorites { gem }` → 201 with the gem (the same JSON as `GET /gem`), or 200 with it if it already was a favorite (requires login)
            - **Purpose**: Adds a gem to the user's favorites. Returns 400 if `gem` is missing or not `places/<place ID>`, 404 if the gem doesn't exist, and 409 at the 500-favorite limit.
        3. `DELETE /user/favorites/:placeId` → 204 (requires login)
            - **Purpose**: Removes a gem from the user's favorites. Returns 400 if `placeId` is not a valid place ID, and 404 if the gem wasn't a favorite.
    - All three return 401 if not signed in. Login is checked first, so another method on these paths without a valid token gets 401; with a valid token it gets 405 with an `Allow` header.
5. **Ratings**
    - **Purpose**: Stores users' star ratings of gems and keeps each gem's Gem Score up to date with them. Users rate a gem 1–5 stars (half stars allowed), once each (rating again replaces their rating); after every rating the gem's rating totals are recounted from all its ratings, its score is recomputed, and the updated gem is pushed to nearby users through the Live Feed. The score counts each rating by its rater's credibility and its age (4.8): Ratings recomputes every rater's credibility once an hour, and at start-up, from all ratings, stores it on the users, and rescores every rated gem with it; each new rating uses the stored credibilities. When users rate the same gem at once, each rating takes a sequence number on the gem after it is stored and before the recount, and only the totals of the latest one are saved, so an older recount can't overwrite a newer one that counted both ratings. It uses Gems (`hasGem`, `nextRatingSeq`, `applyAppRatings`) for the gem itself and the Live Feed (`publishGemUpdated`) to push the result.
    - **Interfaces**:
        1. `PUT /gem/:pk/rating { stars }` → `{ stars, gem }`; `GET /gem/:pk/rating` → `{ stars }` (both require login)
            - **Purpose**: Sets the signed-in user's 1–5 star rating of the gem, returning the gem with its new rating totals and Gem Score; or reads their rating. Both return 400 if `pk` is not a valid place ID, 401 if not signed in, and 404 if no gem has that place ID. `PUT` also returns 400 if `stars` is not a number from 1 to 5 in steps of 0.5; `GET` returns 404 if the user hasn't rated the gem.
        2. `CredibilityUpdate updateCredibility(Date now)` (internal, run by the server on a timer)
            - **Purpose**: Recomputes every rater's credibility from all ratings (4.8), stores it on each user, then rescores every rated gem through `nextRatingSeq` and `applyAppRatings`, so it never overwrites the totals of a rating made meanwhile. Returns how many users and gems it updated and how many iterations the computation took.
    - The rating routes check login first, so another method on `/gem/:pk/rating` without a valid token gets 401; with a valid token it gets 405 with an `Allow` header.
6. **Social**
    - **Purpose**: Lets users talk about gems: read a gem's comments, post one, delete their own, and see the newest comments on gems near them. Every comment belongs to one gem and records who wrote it. New and deleted comments are pushed to nearby users through the Live Feed (`publishCommentAdded`, `publishCommentDeleted`), so other users' comments appear and disappear without refreshing. It uses Gems to check a gem exists and to find the gems near the user.
    - **Interfaces**:
        1. `GET /gem/:pk/comments` → `[{ id, body, author, authorName, dateAdded, isCreator }]`, newest first; `POST /gem/:pk/comments { body }` → 201 `{ id, body, author, authorName, dateAdded, isCreator }` (both require login)
            - **Purpose**: Reads and adds the comments of the gem whose place ID is `pk`. A new comment records the signed-in user and their name. The body is trimmed and must then be 1–256 characters with no control characters. `dateAdded` is the date the comment was posted, `YYYY-MM-DD` in UTC (no time); `isCreator` is whether the signed-in user wrote it, so the app knows which comments they may delete. Both return 400 if `pk` is not a valid place ID, 401 if not signed in and 404 if no gem has it; posting also returns 400 for an invalid body.
        2. `DELETE /gem/:pk/comments/:commentId` → 204 (requires login)
            - **Purpose**: Deletes one of the signed-in user's own comments, and tells nearby users through the Live Feed. Returns 403 if someone else wrote it, 404 if there is no such gem or comment, and 400 for a malformed `pk` or `commentId`.
        3. `GET /comments/newest?lat&lng[&radius][&limit]` → `[{ gem, comment }]`, newest first (requires login)
            - **Purpose**: The most recent comments on gems within `radius` metres of the user (default 5000, max 50000), at most `limit` (default 20, max 50), for the dashboard; the Live Feed's `comment.added` and `comment.deleted` messages then keep the list current. Without `lat` / `lng`, comments anywhere.
    - Any other method on these paths gets 405 with an `Allow` header.

### **4.2. Databases**

Excavator has one database, a MongoDB database, with the five collections below. Each collection belongs to one component of 4.1: `gems` to Gems, `ratings` to Ratings, `comments` to Social, `users` to Users, and `favorites` to Favorites.

1. **`gems` collection**
    - **Purpose**: Stores every gem in Excavator. Each gem holds its Google Places place (place ID, display name, location and the name of its first Google photo), its type and description, the user who added it, and its Gem Score together with the inputs the score is computed from (the Google rating and review count, the nicheness derived from the review count, the number and average of Excavator users' ratings, shown in the app, and the same ratings' average and total weight once each counts by its rater's credibility and its age, which the score uses) and the time the score was last computed. The location is indexed for geospatial queries, so the discovery screen can load the gems around the user and the dashboard can show nearby gems. Gems are also indexed by type for filtering and by Gem Score for recommendations.
2. **`users` collection**
    - **Purpose**: Stores every Excavator user, keyed by their Google account ID. Each user holds their name from Google, the name shown to other users, and their credibility as a rater (0.1–3, 1 until first computed; see 4.8). A user is created the first time they sign in with Google, and the same ID is what each gem stores as the user who added it.
3. **`comments` collection**
    - **Purpose**: Stores the comments users leave on gems. Comments are a weak entity of gems (many comments to one gem): each comment belongs to exactly one gem and is identified by that gem together with its own comment ID, and holds the comment body, the user who wrote it, and their name at the time (so listing comments needs no user lookups). Comments are indexed by gem and date, so a gem's comments, and the newest comments on the gems near a user, can be listed newest first.
4. **`ratings` collection**
    - **Purpose**: Stores users' 1–5 star ratings of gems. Ratings are a weak entity of gems, identified by their gem together with the user who gave them, so a user has at most one rating per gem and rating again replaces it. After each rating, the gem's ratings are read back and recounted, plainly and weighted by their raters' credibility and their age, and both totals are stored on the gem for its Gem Score. Each rating keeps when it was last given or changed, for that age. The gem also stores a rating sequence number and the number of the rating whose totals it holds, so concurrent ratings never leave older totals in place.
5. **`favorites` collection**
    - **Purpose**: Stores which gems each user marked as favorites. Users and gems are many-to-many through favorites, so each favorite is its own document identified by the user and the gem together, rather than a list on the user: this keeps them in the order they were added, makes adding the same favorite twice harmless, and keeps user documents small. Favorites are indexed by user and date, so a user's favorites are listed newest first.

### **4.3. External Modules**

1. **Google Places API (New)**
    - **Purpose**: Verifies that a place exists and gets its name, location, type, description, rating and review count when it is added as a gem (Place Details), and lists the places near the user when adding a gem (Nearby Search). Only the backend calls it, so the API key stays on the server.
2. **Google Sign-In**
    - **Purpose**: Authenticates users. The app gets a Google ID token, and the backend verifies it and reads the user's Google account ID and name from it.

### **4.4. Frameworks and Libraries**

1. **Dagger Hilt**
    - **Purpose**: Manages dependency injection automatically and in a centralized way.
    - **Reason**: Easy management of dependencies and allows for easier implementation of fakes while the frontend waits for backend functionality.
2. **Retrofit**
   - **Purpose**: Allows the client app to make HTTP requests and receive HTTP responses from the backend
   - **Reason**: Being able to define API requests as interfaces, combined with Dagger Hilt's dependency injection means that API calling capabilities become as simple as providing an interface as a dependency to another in-app component.
3. **Google Maps**
   - **Purpose**: Leverage Google Maps APIs to add in-app map capabilities
   - **Reason**: The Discovery Screen portion of our app (where you can see Gems on the map) requires the Google Maps API so that users can see the Gems around them, and gems around the world.
4. **Express**
   - **Purpose**: The backend's HTTP server and routing, including nested routers for a gem's comments and rating.
   - **Reason**: The most widely used Node.js web framework, with middleware that suits cross-cutting checks such as login (`reqJwt`).
5. **Mongoose (MongoDB)**
   - **Purpose**: Defines the collections and their indexes, and queries MongoDB, including the geospatial queries for the map.
   - **Reason**: Schemas and typed models on top of MongoDB, whose 2dsphere indexes answer "gems near here" and "gems in this area" directly.
6. **ws**
   - **Purpose**: The Live Feed's WebSocket server, on the same port as the REST API.
   - **Reason**: A small, standard WebSocket library with no client protocol of its own, so the Android app can use OkHttp's built-in WebSocket client.
7. **jsonwebtoken**
   - **Purpose**: Signs and verifies the login tokens (JWTs) the app sends with each request.
   - **Reason**: The standard JWT library for Node.js.
8. **google-auth-library and @googlemaps/places**
   - **Purpose**: Google's official clients for verifying Google sign-in tokens and calling the Places API.
   - **Reason**: Maintained by Google, and handle authentication and retries for us.
9. **Jest, Supertest and mongodb-memory-server**
   - **Purpose**: Backend tests: Jest runs them and measures coverage, Supertest sends HTTP requests to the app, and mongodb-memory-server runs a real MongoDB in memory for the tests without mocks.
   - **Reason**: Jest is the course's required framework; the other two let the no-mock and non-functional tests use the real app and database without any setup.

### **4.5. Dependencies Diagram**

![Dependencies diagram](images/dependencies.png)

A high-level view: boxes are the components of 4.1 and the external services of 4.3, and an arrow A → B means A uses B (the interfaces are listed in 4.1). The Frontend uses the Live Feed by subscribing to it over a WebSocket; the Live Feed's pushes (new and updated gems, new and deleted comments) are its replies on that connection, so they need no arrow of their own. Gems, Ratings and Social use the Live Feed to publish those changes. The six back-end components run in one server and share one MongoDB database, each using its own collections (4.2). The Frontend never talks to the database, and only the back end calls Google Places, so the API key stays on the server. Source: `documentation/diagrams/dependencies.mmd` (Mermaid).

### **4.6. Use Case Sequence Diagram (7 Most Major Use Cases)**

The lifelines are the actors of 3.3 and the components of the dependencies diagram (4.5); the user only talks to the Frontend. Messages between components are the interfaces of 4.1, by name (e.g. `reqJwt(req)`, `hasGem(name)`, `publishGemAdded(gem)`); database calls and steps inside one component are described in words, at the level of what is read or written. Notation:

- A **solid arrow with a filled head** is a synchronous call. Its one result comes back on the **dashed arrow** after it, labelled with everything it can return (HTTP status and body for REST calls).
- Branches come after a result: the caller gets the result, then an `alt` box branches on it, with what the user sees in each case. An `opt` box is a step that only happens for one result (e.g. the gem is only stored if the place is close enough).
- A **solid arrow with an open head** is an asynchronous message with no reply: WebSocket messages between the Frontend and the Live Feed, and updates the Frontend shows without the user asking.
- A failure that applies to every request, the server not being reachable, is written once per diagram as a note. Requests the app never sends (e.g. a malformed place name) are rejected with 400; see 4.1.
- Values flow from earlier messages: e.g. the place picked from the nearby places is the place that is then added.

Sources: `documentation/diagrams/` (Mermaid).

1. [**Add a Gem**](#use-case-1-add-a-gem), in two parts: first choosing the place from the nearby places, then adding it.\
![Add a Gem: choosing the place](images/uc1a_choose_a_place.png)
![Add a Gem: adding the place](images/uc1b_add_a_gem.png)
2. [**View a Gem**](#use-case-2-view-a-gem)\
![View a Gem](images/uc2_view_a_gem.png)
3. [**Contribute to GemScore**](#use-case-3-contribute-to-gemscore)\
![Contribute to GemScore](images/uc3_contribute_to_gemscore.png)
4. [**View new Gems nearby**](#use-case-4-view-new-gems-nearby)\
![View new Gems nearby](images/uc4_view_new_gems_nearby.png)
5. [**Make comments**](#use-case-5-make-comments)\
![Make comments](images/uc5_make_comments.png)

### **4.7. Design of Non-Functional Requirements**

1. [**Live updates arrive within 1 second**](#37-non-functional-requirements)
    - **Implementation**: Updates are pushed over an open WebSocket rather than polled, so an update leaves the server as soon as the gem is stored. The feed keeps every connection's location in memory, and publishing is a single pass that checks each connection's distance to the gem and sends to those in range; it never touches the database. Publishing happens right after the write and never makes the request wait for or fail on it. Dead connections are dropped by a heartbeat so they don't slow publishing down. Verified by `backend/tests/nfr/feedLatency.test.ts` with 200 users in range and 50 out of range.
2. [**The map stays fast with many gems**](#37-non-functional-requirements)
    - **Implementation**: Gem locations are stored as GeoJSON points with a 2dsphere index, so MongoDB answers "gems near this point" (`$nearSphere`) and "gems inside this map area" (`$geoWithin`) from the index instead of scanning every gem; gems are also indexed by Gem Score for the "best first" order. The gems near a point are limited by distance (5 km for the app's map), and the gems inside a map area by number (at most 50). Verified by `backend/tests/nfr/mapQueryTime.test.ts` with 10,000 gems.

### **4.8. Main Project Complexity Design**

**Rater credibility for the Gem Score**

- **Description**: A gem's Gem Score uses the Excavator users' ratings of it, but not every rating counts the same. Each user has a credibility, from 0.1 to 3, which says how much their ratings count: a user whose ratings agree with what other users think of the same gems is credible, and one whose ratings are far from everyone else's (rating everything 5 stars, or rating to push a gem up or down) is not. Ratings also count less as they age, so the score follows what users think now. The Gem Score uses the ratings' weighted average, and their total weight as their count.
- **Why complex?**: Credibility and consensus depend on each other. A gem's consensus is the credibility-weighted average of its ratings, but a user's credibility is how close they are to the consensus. Neither can be computed first, so both are computed together by iterating until the credibilities stop changing (a fixed point), over every rating of every gem. The iteration has to settle quickly and safely: users with few ratings must not swing it (with too weak a prior, a group of such users who agree reinforce each other, and it drifted for hundreds of rounds in testing), a user must not be compared with their own rating, and no credibility may grow or shrink without bound. And because one rating changes the credibility of everyone who rated the same gems, it can't be recomputed on every rating; it is recomputed periodically, and every rated gem is rescored without overwriting ratings made meanwhile.
- **Design**:
    - **Input**: every stored rating (gem, user, 1–5 stars, when it was given), and the current time.
    - **Output**: each rater's credibility, stored on their user; then each rated gem's weighted rating average and total weight, and its new Gem Score.
    - **Main computational logic**:
        - Each rating is weighted by its rater's credibility w and its time decay d = 0.5^(age / 180 days).
        - A user is compared, on each gem they rated with at least one other rater, with the consensus of the *other* raters (leave-one-out), so they can't agree with themselves. Their decayed squared error is shrunk toward the error of an ordinary rater (σ² = 1 star²) as if they had λ = 4 more ratings, so a few ratings can't make them very credible or not at all.
        - Their new credibility is σ² divided by that error, kept between 0.1 and 3. The rounds repeat until no credibility moves by more than 0.0001, or 25 rounds.
        - Each round is two passes over the R ratings (gem sums, then user errors), so the whole computation is O(K·R) for K ≤ 25 rounds, with O(U + G) memory for U users and G gems. In testing on 500 random sets of up to 60 users and 40 gems, it settled within 9 rounds, and gave raters who disagree with the rest on purpose about a fifth of honest raters' credibility (0.36 against 1.68).
        - Ratings recomputes the credibilities once an hour (and at start-up) and rescores every rated gem; each new rating rescores its gem at once with the stored credibilities. Users with no credibility computed yet count as 1, which leaves the Gem Score as it was before credibility.
    - **Pseudo-code**:
        ```
        computeCredibility(ratings, now):
            for each rating r: d[r] = 0.5 ^ (age(r, now) / 180 days)
            for each user u: w[u] = 1
            repeat up to 25 times:
                for each gem g:
                    S[g] = Σ over g's ratings r: w[r.user] · d[r] · r.stars
                    W[g] = Σ over g's ratings r: w[r.user] · d[r]
                for each user u: E[u] = 0, n[u] = 0
                for each rating r on a gem g with at least 2 raters:
                    own = w[r.user] · d[r]
                    consensus = (S[g] − own · r.stars) / (W[g] − own)     // the other raters only
                    E[r.user] += d[r] · (r.stars − consensus)²
                    n[r.user] += d[r]
                change = 0
                for each user u:
                    error = (E[u] + 4 · 1) / (n[u] + 4)                  // shrunk toward σ² = 1
                    new = clamp(1 / error, 0.1, 3)
                    change = max(change, |new − w[u]|)
                    w[u] = new
                if change < 0.0001: stop
            return w

        weightedRating(ratings of one gem, w, now):
            weight = Σ w[r.user] · d[r];  average = Σ w[r.user] · d[r] · r.stars / weight
            // the Gem Score uses average as the app rating and weight as the number of app ratings

        updateCredibility(now):                                         // hourly, and at start-up
            w = computeCredibility(all ratings, now); store w on the users
            for each rated gem g:
                seq = nextRatingSeq(g)
                applyAppRatings(g, count, plain average, seq, weightedRating(g's ratings, w, now))
        ```
