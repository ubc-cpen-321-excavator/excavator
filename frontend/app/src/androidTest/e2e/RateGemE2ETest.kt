package e2e

import android.os.SystemClock
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Scenario 3 (UC3): contributing to a gem's Gem Score by rating it.
 *
 * Each test opens the first gem card on the Dashboard (the newest gem, which [ratingStaysAfterReopening]
 * needs to be the one AddGemE2ETest.addNewGem has just added), fully expands its info sheet and taps the
 * star bar at 3 or 4 stars (never 0.5, which the server rejects). The star bar describes itself as
 * "Rating: X out of 5 stars"; letting go shows "Submit" and "Cancel". The stars show the gem's
 * average rating from all users, rounded to the nearest half star.
 *
 * Submitting replaces the signed-in user's earlier rating of the gem, so the tests that submit leave
 * one rating by that user behind. Cancelling sends nothing.
 */
@RunWith(AndroidJUnit4::class)
class RateGemE2ETest : E2ETestBase() {

    /** UC3 main success scenario, steps 1-2: letting go of the star bar shows "Submit" and "Cancel". */
    @Test
    fun ratingShowsSubmitAndCancel() {
        openStarBar()
        setRating(differentRating(currentRating()))
        displayed(hasText(SUBMIT))
        displayed(hasText(CANCEL))
    }

    /**
     * UC3 main success scenario, steps 3-4: after "Submit", the buttons are gone and the stars show the
     * submitted rating.
     */
    @Test
    fun submittedRatingIsShown() {
        openStarBar()
        val newRating = differentRating(currentRating())
        setRating(newRating)
        displayed(hasText(SUBMIT)).performClick()
        waitUntilGone(hasText(SUBMIT))
        waitUntilGone(hasText(CANCEL))
        assertStarBarSays(ratingDescription(newRating), "UC3 step 4: after Submit")
    }

    /**
     * UC3 main success scenario, step 4: the submitted rating is still shown after the gem is closed and
     * reopened. The stars show the gem's average rating, so the test uses the newest Dashboard gem, which no
     * one but the signed-in user has rated: its average is then that user's rating.
     */
    @Test
    fun ratingStaysAfterReopening() {
        val api = BackendClient(signedInToken())
        val gem = gemRatedOnlyByUser(api)
        openGemFromDashboard(gem.title)
        expandGemInfoSheet()
        val newRating = differentRating(currentRating())
        submitRating(newRating)
        closeGemInfoSheet()
        // Closing the app could cancel the rating's request, so first wait until the server has saved it.
        poll("the server has saved the rating $newRating") { api.ownRating(gem.name) == newRating }
        // Opens the app again: a new Dashboard lists only gems it just loaded, so no card holds the old average.
        closeApp()
        launchDashboard()
        openGemFromDashboard(gem.title)
        assertStarBarSays(ratingDescription(newRating), "UC3 step 4: after closing and reopening '${gem.title}'")
    }

    /**
     * UC3 success scenario 2 (cancel a rating), steps 2-4: after "Cancel", the buttons are gone and the stars
     * show the rating from before. Fails on a gem whose average isn't a whole or half star: Cancel shows the
     * unrounded average (known bug, see Testing.md).
     */
    @Test
    fun cancelRestoresPreviousRating() {
        openStarBar()
        val before = starBarDescription()
        setRating(differentRating(currentRating()))
        displayed(hasText(CANCEL)).performClick()
        waitUntilGone(hasText(SUBMIT))
        waitUntilGone(hasText(CANCEL))
        assertStarBarSays(before, "UC3 success scenario 2, step 4: after Cancel")
    }

    /**
     * UC3 success scenario 2 (cancel a rating), step 3: after "Cancel", nothing is sent, so the server
     * still holds the signed-in user's rating from before (or none). This can't be seen on screen, so
     * the server is asked, after a short wait that gives a wrongly sent rating time to arrive.
     */
    @Test
    fun cancelSendsNothing() {
        val api = BackendClient(signedInToken())
        val gem = newestDashboardGem(api)
        val before = api.ownRating(gem.name)
        openGemFromDashboard(gem.title)
        expandGemInfoSheet()
        setRating(differentRating(currentRating()))
        displayed(hasText(CANCEL)).performClick()
        waitUntilGone(hasText(CANCEL))
        SystemClock.sleep(SEND_WAIT_MS)
        val after = api.ownRating(gem.name)
        if (after != before) {
            throw AssertionError("UC3 success scenario 2, step 3: after Cancel your rating of '${gem.title}' " +
                "should still be $before on the server, but it is $after")
        }
    }

    /**
     * Opens the Dashboard and returns its newest gem, the first card, after checking that it has no
     * ratings or only the signed-in user's, so its average is that rating. Earlier tests in this file
     * may have rated it as that user, which still fits. It never creates a gem.
     */
    private fun gemRatedOnlyByUser(api: BackendClient): ApiGem {
        val gem = newestDashboardGem(api)
        val ratedOnlyByUser = gem.ratingCount == 0 || (gem.ratingCount == 1 && api.ownRating(gem.name) != null)
        requireFreshGem(ratedOnlyByUser) { "'${gem.title}' is rated by ${gem.ratingCount} user(s), not only by you." }
        return gem
    }

    /** Opens the first gem on the Dashboard and fully expands its sheet, so the buttons fit below the stars. */
    private fun openStarBar() {
        launchDashboard()
        openGemFromDashboard()
        expandGemInfoSheet()
        displayed(starBar())
    }

    /**
     * Taps the star bar where [stars] is selected, and waits until it shows [stars]. The bar picks the
     * half star under the finger (rounding up), so a quarter star left of [stars]'s right edge is used.
     */
    private fun setRating(stars: Float) {
        displayed(starBar()).performTouchInput {
            click(Offset(width * (stars - QUARTER_STAR) / STAR_COUNT, centerY))
        }
        assertStarBarSays(ratingDescription(stars), "Tapping the star bar at $stars stars")
    }

    /** Sets the rating to [stars], taps "Submit" and waits until the buttons hide. */
    private fun submitRating(stars: Float) {
        setRating(stars)
        displayed(hasText(SUBMIT)).performClick()
        waitUntilGone(hasText(SUBMIT))
    }

    /** 4 stars, or 3 if the bar already shows 4: always between 1 and 5 and different from [current]. */
    private fun differentRating(current: Float): Float = if (current == HIGH_RATING) LOW_RATING else HIGH_RATING

    private fun currentRating(): Float {
        val description = starBarDescription()
        val stars = RATING_PATTERN.matchEntire(description)?.groupValues?.get(1)?.toFloatOrNull()
        return checkNotNull(stars) { "The star bar's description \"$description\" holds no rating" }
    }

    /** Waits until the star bar's description is [expected]; on failure, says what it is instead. */
    private fun assertStarBarSays(expected: String, step: String) {
        var actual = ""
        runCatching {
            poll("the star bar says \"$expected\"") {
                actual = starBarDescription()
                actual == expected
            }
        }.onFailure {
            throw AssertionError("$step, the star bar should say \"$expected\", but it says \"$actual\"", it)
        }
    }

    private fun starBarDescription(): String =
        displayed(starBar()).fetchSemanticsNode().config[SemanticsProperties.ContentDescription].first()

    private fun starBar() = hasContentDescription(RATING_PREFIX, substring = true)

    /** The star bar's description for [stars], as StarRatingBar writes it (a Float, so 4 is "4.0"). */
    private fun ratingDescription(stars: Float) = "$RATING_PREFIX$stars out of $STAR_COUNT stars"

    private companion object {
        const val SUBMIT = "Submit"
        const val CANCEL = "Cancel"
        const val RATING_PREFIX = "Rating: "
        val RATING_PATTERN = Regex("Rating: ([0-9.]+) out of 5 stars")

        const val STAR_COUNT = 5
        const val QUARTER_STAR = 0.25f
        const val HIGH_RATING = 4f
        const val LOW_RATING = 3f

        /** How long cancelSendsNothing waits for a rating that Cancel should not have sent. */
        const val SEND_WAIT_MS = 3_000L
    }
}
