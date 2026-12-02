package e2e

import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.cpen321application.presentation.TestTags
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Scenario 1 (UC1): adding a new gem.
 *
 * The user opens the Discovery map, taps the "Add gem" button (NewGemButton), submits the "Add New Gem"
 * sheet without a filter, taps the first place in the list and taps "Confirm" in the "Add gem: <place>?"
 * dialog. The app must then open the new gem's info sheet, and after the user closes it, the new gem
 * must be the first card under "Latest Gems:" on the Dashboard. Back on the map, the user opens the
 * sheet again: the place just added must no longer be in the list, which only holds places that are
 * not gems yet.
 *
 * The list of places comes from the device's real location: it must have a location fix with at
 * least one place within 200 m that is not a gem yet. Gems cannot be deleted, so each run leaves
 * one new gem behind.
 */
@RunWith(AndroidJUnit4::class)
class AddGemE2ETest : E2ETestBase() {

    /**
     * UC1 main success scenario, steps 1 and 3-6 (the gem is checked on the Dashboard), then step 4
     * again: the place just added is no longer listed.
     */
    @Test
    fun addNewGem() {
        launchDashboard()
        // The user opens the Discovery map from the navigation bar.
        tapNav(DISCOVERY)
        // The user taps the "Add gem" button, and the "Add New Gem" sheet opens.
        tapAddGemButton()
        displayed(hasText("Add New Gem"))
        // The user taps "Submit", and the places nearby that are not gems yet are listed.
        displayed(hasTestTag(TestTags.SUBMIT_BUTTON)).performClick()
        val firstPlace = hasTestTag(TestTags.CANDIDATE_CARD)
        displayed(firstPlace, timeoutMs = CANDIDATES_TIMEOUT_MS)
        val placeName = textOf(firstPlace)
        // The user taps the first place and confirms adding it: it is added as a gem and the sheet closes.
        displayed(firstPlace and hasText(placeName)).performClick()
        displayed(hasText(addGemPrompt(placeName)))
        displayed(hasText(CONFIRM)).performClick()
        waitUntilGone(firstPlace)
        // The app opens the new gem's info sheet, which shows the title with a capital first letter.
        displayed(hasText(placeName, ignoreCase = true))
        displayed(star())
        closeGemInfoSheet()
        // The new gem is the first of the latest gems on the Dashboard.
        tapNav(DASHBOARD)
        displayed(hasText("Latest Gems:"))
        poll("'$placeName' is the first card under 'Latest Gems:'") {
            textOf(hasTestTag(TestTags.GEM_CARD)) == placeName
        }
        // The user lists the places again: the new gem's place is not among them any more.
        tapNav(DISCOVERY)
        tapAddGemButton()
        displayed(hasTestTag(TestTags.SUBMIT_BUTTON)).performClick()
        // The sheet may first show the list from before, so wait for the new one.
        poll("UC1 step 4: the new list of places does not hold '$placeName'") {
            isShown(hasText(NO_PLACES_MESSAGE)) || (isShown(firstPlace) && !placeListHolds(placeName))
        }
    }

    /**
     * Taps the "Add gem" button once the Discovery map has loaded: until then the loading screen covers
     * the map and its buttons, and takes every tap.
     */
    private fun tapAddGemButton() {
        val addGem = displayed(hasTestTag(TestTags.ADD_GEM_BUTTON))
        waitUntilGone(hasText(LOADING_MESSAGE), timeoutMs = MAP_LOAD_TIMEOUT_MS)
        addGem.performClick()
    }

    /** The question NewGemConfirmationDialog asks before adding [name]. */
    private fun addGemPrompt(name: String) = "Add gem: $name?"

    /** Whether the list of places holds a card named [name], scrolling through the whole list to find it. */
    private fun placeListHolds(name: String): Boolean {
        val card = hasTestTag(TestTags.CANDIDATE_CARD) and hasText(name)
        val list = compose.onAllNodes(hasScrollAction() and hasAnyDescendant(hasTestTag(TestTags.CANDIDATE_CARD)))
        return runCatching { list.onLast().performScrollToNode(card) }.isSuccess
    }

    private fun isShown(matcher: SemanticsMatcher): Boolean =
        compose.onAllNodes(matcher).fetchSemanticsNodes(atLeastOneRootRequired = false).isNotEmpty()

    private companion object {
        /** Listing places waits for a location fix and for Google Places, so it gets longer. */
        const val CANDIDATES_TIMEOUT_MS = 30_000L

        /** What NearbyGemsOptionsList shows when no place can be added (spelled as in the app). */
        const val NO_PLACES_MESSAGE = "No gem candididates found! Check back later"

        /** The Discovery screen's loading screen, shown until the map has loaded. */
        const val LOADING_MESSAGE = "Loading Discovery Screen"

        /** Loading the map needs Google Maps over the network, so it gets longer. */
        const val MAP_LOAD_TIMEOUT_MS = 30_000L

        const val CONFIRM = "Confirm"
    }
}
