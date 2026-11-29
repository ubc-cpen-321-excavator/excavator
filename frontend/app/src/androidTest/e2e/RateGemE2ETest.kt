package e2e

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
 * Each test opens the first gem card on the Dashboard, fully expands its info sheet and taps the star
 * bar at 3 or 4 stars (never 0.5, which the server rejects). The star bar describes itself as
 * "Rating: X out of 5 stars"; letting go shows "Submit" and "Cancel".
 *
 * Submitting replaces the signed-in user's earlier rating of the gem, so the tests that submit leave
 * one rating by that user behind. Cancelling sends nothing.
 */
@RunWith(AndroidJUnit4::class)
class RateGemE2ETest : E2ETestBase() {

    /** UC3 steps 1-2: letting go of the star bar shows "Submit" and "Cancel". */
    @Test
    fun ratingShowsSubmitAndCancel() {
        openStarBar()
        setRating(differentRating(currentRating()))
        displayed(hasText(SUBMIT))
        displayed(hasText(CANCEL))
    }

    /** UC3 step 3: after "Submit", the stars show the submitted rating and the buttons are gone. */
    @Test
    fun submittedRatingIsShown() {
        openStarBar()
        val newRating = differentRating(currentRating())
        setRating(newRating)
        displayed(hasText(SUBMIT)).performClick()
        waitUntilGone(hasText(SUBMIT))
        waitUntilGone(hasText(CANCEL))
        assertStarBarSays(ratingDescription(newRating), "UC3 step 3: after Submit")
    }

    /**
     * UC3 step 4: after "Submit", the Gem Score changes. The test submits 3 stars, then 4: the first sets
     * the user's own rating to 3 whatever it was, so the second always changes the average and the score.
     * Expected to FAIL: the Gem Score bar only updates when the gem is opened again (known bug, see Testing.md).
     */
    @Test
    fun gemScoreUpdatesAfterRating() {
        openStarBar()
        val start = textOf(gemScore())
        submitRating(LOW_RATING)
        // Gives the first rating's score time to show (if the app shows it), so it isn't read too early.
        runCatching { poll("the Gem Score changes after the first rating") { textOf(gemScore()) != start } }
        val afterFirst = textOf(gemScore())
        submitRating(HIGH_RATING)
        runCatching { poll("the Gem Score is no longer \"$afterFirst\"") { textOf(gemScore()) != afterFirst } }
            .onFailure {
                throw AssertionError(
                    "Known bug (UC3 step 4): changing the rating from 3 to 4 stars should change the Gem Score, " +
                        "but it still shows \"$afterFirst\". The app only shows the new score when the gem " +
                        "is reopened.",
                    it,
                )
            }
    }

    /** UC3 2a: after "Cancel", the stars show the rating from before and the buttons are gone. */
    @Test
    fun cancelRestoresPreviousRating() {
        openStarBar()
        val before = starBarDescription()
        setRating(differentRating(currentRating()))
        displayed(hasText(CANCEL)).performClick()
        waitUntilGone(hasText(SUBMIT))
        waitUntilGone(hasText(CANCEL))
        assertStarBarSays(before, "UC3 2a: after Cancel")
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

    private fun gemScore() = hasText(GEM_SCORE, substring = true)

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

    /** The star bar's description for [stars], as GemRatingBar writes it (a Float, so 4 is "4.0"). */
    private fun ratingDescription(stars: Float) = "$RATING_PREFIX$stars out of $STAR_COUNT stars"

    private companion object {
        const val SUBMIT = "Submit"
        const val CANCEL = "Cancel"
        const val GEM_SCORE = "Gem Score:"
        const val RATING_PREFIX = "Rating: "
        val RATING_PATTERN = Regex("Rating: ([0-9.]+) out of 5 stars")

        const val STAR_COUNT = 5
        const val QUARTER_STAR = 0.25f
        const val HIGH_RATING = 4f
        const val LOW_RATING = 3f
    }
}
