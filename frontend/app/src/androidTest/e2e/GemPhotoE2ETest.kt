package e2e

import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.cpen321application.presentation.TestTags
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Gem photos (View a Gem, Use Case 2: step 6, the photo, and failure 6a, "No photo"), on the Dashboard's gem cards and on the
 * gem info sheet.
 *
 * Whether a gem has a photo depends on Google Places, so before each test the backend is asked
 * (GET /gem/:pk/photo) which of the two the app should show for the first Dashboard gem: its photo,
 * or the grey "No photo" box.
 */
@RunWith(AndroidJUnit4::class)
class GemPhotoE2ETest : E2ETestBase() {

    private lateinit var gem: ApiGem
    private var hasPhoto = false

    @Before
    fun pickGem() {
        val api = BackendClient(signedInToken())
        launchDashboard()
        displayed(hasText("Latest Gems:"))
        val title = textOf(hasTestTag(TestTags.GEM_CARD))
        gem = checkNotNull(api.newestGems().firstOrNull { it.title == title }) {
            "Setup: '$title', the first Dashboard card, isn't among the server's newest gems."
        }
        hasPhoto = api.hasPhoto(gem.name)
    }

    @Test
    fun dashboardCardShowsPhoto() {
        // The card's photo is described by the gem's title; the grey box, by "No photo".
        val card = hasTestTag(TestTags.GEM_CARD) and hasText(gem.title)
        if (hasPhoto) {
            displayed(card and hasContentDescription(gem.title))
            assertNotShown(card and hasContentDescription(NO_PHOTO))
        } else {
            displayed(card and hasContentDescription(NO_PHOTO))
        }
    }

    @Test
    fun infoSheetShowsPhoto() {
        openGemFromDashboard(gem.title)
        if (hasPhoto) {
            displayed(hasTestTag(TestTags.GEM_PHOTO) and hasContentDescription(gem.title))
            assertNotShown(hasTestTag(TestTags.NO_PHOTO))
        } else {
            displayed(hasTestTag(TestTags.NO_PHOTO))
            assertNotShown(hasTestTag(TestTags.GEM_PHOTO))
        }
    }

    /** Checks that nothing matching [matcher] is on screen, once the app has settled. */
    private fun assertNotShown(matcher: SemanticsMatcher) {
        compose.waitForIdle()
        check(compose.onAllNodes(matcher).fetchSemanticsNodes(atLeastOneRootRequired = false).isEmpty()) {
            "${matcher.description} is on screen"
        }
    }

    private companion object {
        const val NO_PHOTO = "No photo"
    }
}
