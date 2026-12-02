package e2e

import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.cpen321application.presentation.TestTags
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Scenario 3: adding an existing gem as a favorite, and removing it again.
 *
 * Both tests open the gem's info sheet the same way as the comment test: by tapping its card on the
 * Dashboard, then fully expanding the sheet. A favorite shows a yellow star on the sheet and a card on
 * the Favorites screen; a gem that is not a favorite shows a grey star and no card there.
 *
 * The tests use the newest gem, which is the first card on the Dashboard: the gem AddGemE2ETest.addNewGem
 * has just added (the run script runs it first). So that the star starts grey, the gem is removed from
 * the user's favorites through the backend before each test, and again afterwards so no test leaves a
 * favorite behind.
 *
 * The long-press tests make the gem a favorite through the backend, then remove it on the Favorites
 * screen. favoritesNewestFirst also makes a second gem a favorite (one that wasn't already), and
 * removes it again afterwards.
 */
@RunWith(AndroidJUnit4::class)
class FavoriteGemE2ETest : E2ETestBase() {

    private lateinit var api: BackendClient
    private lateinit var gem: ApiGem
    private var secondGem: ApiGem? = null

    @Before
    fun setUpGem() {
        api = BackendClient(signedInToken())
        gem = newestDashboardGem(api)
        api.removeFavorite(gem.name)
        // The Dashboard loads the favorites when it opens, so each test opens it again after the removal.
        closeApp()
    }

    @After
    fun removeFavorite() {
        if (::gem.isInitialized) api.removeFavorite(gem.name)
        secondGem?.let { api.removeFavorite(it.name) }
    }

    @Test
    fun addGemAsFavorite() {
        launchDashboard()
        addAsFavoriteFromInfoSheet()
    }

    @Test
    fun removeGemFromFavorites() {
        launchDashboard()
        // The gem is made a favorite exactly as in addGemAsFavorite.
        addAsFavoriteFromInfoSheet()
        // The user goes back to the Dashboard and opens the same gem again: its star is yellow.
        tapNav(DASHBOARD)
        openFullyExpandedInfoSheet()
        assertStarColor(StarColor.YELLOW)
        // The user taps the yellow star, and it turns grey.
        displayed(star()).performClick()
        assertStarColor(StarColor.GREY)
        // The gem is no longer on the Favorites screen.
        closeGemInfoSheet()
        tapNav(FAVORITES)
        displayed(hasText(YOUR_FAVORITES))
        waitUntilGone(favoriteCard())
    }

    /** Remove a favorite: long-pressing its card asks to remove it, and Confirm removes the card. */
    @Test
    fun longPressRemoveConfirm() {
        longPressFavoriteCard()
        displayed(hasText(CONFIRM)).performClick()
        waitUntilGone(hasText(REMOVE_PROMPT))
        waitUntilGone(favoriteCard())
    }

    /** Remove a favorite, cancelled: after Cancel the card stays. The gem is removed again in @After. */
    @Test
    fun longPressRemoveCancel() {
        longPressFavoriteCard()
        displayed(hasText(CANCEL)).performClick()
        waitUntilGone(hasText(REMOVE_PROMPT))
        displayed(favoriteCard())
    }

    /**
     * View favorites: the most recently added favorite comes first. The newest gem is added first and
     * an older gem second, so the expected order differs from the gems' own order.
     */
    @Test
    fun favoritesNewestFirst() {
        val favorites = api.favoriteNames()
        val older = api.newestGems().firstOrNull { it.name != gem.name && it.name !in favorites }
        secondGem = checkNotNull(older) { "Setup: no second gem that isn't already one of your favorites." }
        api.addFavorite(gem.name)
        api.addFavorite(older.name)
        val expected = listOf(older.title, gem.title)
        launchDashboard()
        tapNav(FAVORITES)
        displayed(hasText(YOUR_FAVORITES))
        var shown = emptyList<String>()
        runCatching {
            poll("the first favorites are $expected") {
                shown = textsInScreenOrder(anyFavoriteCard()).take(expected.size)
                shown == expected
            }
        }.onFailure {
            throw AssertionError("View favorites: the list should start with $expected, but it starts with $shown", it)
        }
    }

    // Makes the gem a favorite through the backend, opens Favorites, long-presses its card, waits for the prompt.
    private fun longPressFavoriteCard() {
        api.addFavorite(gem.name)
        launchDashboard()
        tapNav(FAVORITES)
        displayed(hasText(YOUR_FAVORITES))
        displayed(favoriteCard()).performTouchInput { longClick() }
        displayed(hasText(REMOVE_PROMPT))
    }

    // Opens the gem from the Dashboard, taps its grey star, and checks it is now a favorite.
    private fun addAsFavoriteFromInfoSheet() {
        // The user taps the gem's card on the Dashboard and fully expands its info sheet.
        openFullyExpandedInfoSheet()
        // The gem is not a favorite yet, so its star is grey.
        assertStarColor(StarColor.GREY)
        // The user taps the star, and it turns yellow.
        displayed(star()).performClick()
        assertStarColor(StarColor.YELLOW)
        // The gem is on the Favorites screen.
        closeGemInfoSheet()
        tapNav(FAVORITES)
        displayed(hasText(YOUR_FAVORITES))
        displayed(favoriteCard())
    }

    private fun openFullyExpandedInfoSheet() {
        openGemFromDashboard(gem.title)
        expandGemInfoSheet()
    }

    // The gem's card on the Favorites screen. Only favorite cards carry the ★ badge.
    private fun favoriteCard() = anyFavoriteCard() and hasText(gem.title)

    private fun anyFavoriteCard() = hasTestTag(TestTags.GEM_CARD) and hasText(FAVORITE_BADGE)

    private companion object {
        const val YOUR_FAVORITES = "Your favorites:"
        const val FAVORITE_BADGE = "★"

        /** RemoveFavoriteConfirmationDialog's question, and ConfirmationDialog's buttons. */
        const val REMOVE_PROMPT = "Remove this gem from favorites?"
        const val CONFIRM = "Confirm"
        const val CANCEL = "Cancel"
    }
}
