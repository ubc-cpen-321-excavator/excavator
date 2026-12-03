package e2e

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.cpen321application.presentation.TestTags
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Scenario 2: adding a comment to an existing gem.
 *
 * The user taps the first gem card on the Dashboard, which opens the gem's info sheet on the Discovery
 * map, fully expands the sheet to reach the "New comment..." field, types a comment and taps
 * "Send Comment". The field must be cleared and the comment must appear in the gem's comment list.
 *
 * addCommentToExistingGem and postedCommentShowsAuthorOnTop each post a comment, starting with
 * "UI test comment", on the newest gem, and leave it behind. deleteOwnComment and
 * cancelDeleteKeepsComment post one on the same gem and delete it again. All four come after
 * showsNoCommentsMessage, which needs that gem to have no comments.
 * commentsNewestFirst checks the order of that gem's comments.
 *
 * The other tests check failure scenarios and the field's limit, and post nothing: Send is disabled
 * on an empty field or one with only spaces (UC5 3a), a gem without comments shows the empty-list
 * message (UC5 2b), and typing stops at the field's 256-character limit.
 */
@RunWith(AndroidJUnit4::class)
class CommentOnGemE2ETest : E2ETestBase() {

    /**
     * UC5 2b: a gem without comments shows "No comments yet!". It uses the newest gem, the first card
     * on the Dashboard, which AddGemE2ETest.addNewGem has just added, and never creates a gem. It comes
     * first in this file because the run script runs the tests in file order, and the tests below it
     * comment on that same gem.
     */
    @Test
    fun showsNoCommentsMessage() {
        val api = BackendClient(signedInToken())
        val gem = newestDashboardGem(api)
        requireFreshGem(api.commentCount(gem.name) == 0) { "'${gem.title}' already has comments." }
        openGemFromDashboard(gem.title)
        expandGemInfoSheet()
        runCatching { displayed(hasText(NO_COMMENTS_MESSAGE)) }.onFailure {
            throw AssertionError(
                "UC5 2b: expected \"$NO_COMMENTS_MESSAGE\" for '${gem.title}', which has no comments, " +
                    "but the comment list shows: ${commentListOnScreen()}",
                it,
            )
        }
    }

    /** UC5 main success scenario, steps 1-4: the posted comment appears in the gem's comment list. */
    @Test
    fun addCommentToExistingGem() {
        launchDashboard()
        // The user taps a gem card on the Dashboard, and the gem's info sheet opens.
        openGemFromDashboard()
        // The user fully expands the sheet, which shows the field for a new comment.
        expandGemInfoSheet()
        // The user types a comment and taps "Send Comment"; the field is cleared.
        val comment = newCommentText()
        postComment(comment)
        // The comment is in the gem's comment list.
        val posted = hasTestTag(TestTags.COMMENT_BODY) and hasText(comment)
        val commentList = hasScrollAction() and hasAnyDescendant(hasTestTag(TestTags.COMMENT_CARD))
        poll("'$comment' is in the comment list") {
            displayed(commentList).performScrollToNode(posted)
            true
        }
        displayed(posted)
    }

    /**
     * UC5 main success scenario, step 4: the posted comment is shown at the top of the list, with the
     * user's name. The name is the one the server puts on the user's comments (GET /user/me).
     */
    @Test
    fun postedCommentShowsAuthorOnTop() {
        val name = BackendClient(signedInToken()).displayName()
        launchDashboard()
        openGemFromDashboard()
        expandGemInfoSheet()
        val comment = newCommentText()
        postComment(comment)
        val expected = hasAnyDescendant(hasTestTag(TestTags.COMMENT_BODY) and hasText(comment)) and
            hasAnyDescendant(hasTestTag(TestTags.COMMENT_AUTHOR) and hasText(name))
        runCatching {
            poll("the first comment card holds '$comment' by $name") {
                displayedInScreenOrder(hasTestTag(TestTags.COMMENT_CARD)).firstOrNull()?.let(expected::matches) == true
            }
        }.onFailure {
            val author = textsInScreenOrder(hasTestTag(TestTags.COMMENT_AUTHOR)).firstOrNull()
            val body = textsInScreenOrder(hasTestTag(TestTags.COMMENT_BODY)).firstOrNull()
            throw AssertionError(
                "UC5 step 4: the first comment should be \"$comment\" by $name, but it is \"$body\" by $author",
                it,
            )
        }
    }

    /**
     * Delete a comment, main success scenario, steps 1-6: the user posts a comment on the newest gem,
     * taps the delete button on it, taps "Confirm" in "Delete this comment?", and the comment is gone.
     */
    @Test
    fun deleteOwnComment() {
        launchDashboard()
        openGemFromDashboard()
        expandGemInfoSheet()
        val comment = newCommentText()
        postComment(comment)
        tapDeleteAndAnswer(comment, CONFIRM)
        runCatching { waitUntilGone(hasTestTag(TestTags.COMMENT_BODY) and hasText(comment)) }.onFailure {
            throw AssertionError("Delete a comment, step 6: '$comment' is still shown after Confirm.", it)
        }
    }

    /**
     * Delete a comment, failure scenario 5a: after "Cancel" in "Delete this comment?", the dialog closes
     * and the comment stays (5a1). The comment is then deleted to leave the gem as it was.
     */
    @Test
    fun cancelDeleteKeepsComment() {
        launchDashboard()
        openGemFromDashboard()
        expandGemInfoSheet()
        val comment = newCommentText()
        postComment(comment)
        tapDeleteAndAnswer(comment, CANCEL)
        val body = hasTestTag(TestTags.COMMENT_BODY) and hasText(comment)
        runCatching { displayed(body) }.onFailure {
            throw AssertionError("Delete a comment, 5a1: '$comment' should stay after Cancel, but it is gone.", it)
        }
        tapDeleteAndAnswer(comment, CONFIRM)
        waitUntilGone(body)
    }

    /**
     * View comments: a gem's comments are listed newest first. Uses the newest gem, which the two tests
     * above have each commented on; if it has fewer than two comments, comments are added through the
     * server first. The expected order is the server's comments sorted by the time they were added.
     */
    @Test
    fun commentsNewestFirst() {
        val api = BackendClient(signedInToken())
        val gem = newestDashboardGem(api)
        repeat(MIN_COMMENTS - api.commentCount(gem.name)) { api.addComment(gem.name, newCommentText()) }
        val expected = api.comments(gem.name).sortedByDescending { it.dateAdded }.take(MIN_COMMENTS).map { it.body }
        openGemFromDashboard(gem.title)
        expandGemInfoSheet()
        var shown = emptyList<String>()
        runCatching {
            poll("the first comments are $expected") {
                shown = textsInScreenOrder(hasTestTag(TestTags.COMMENT_BODY)).take(MIN_COMMENTS)
                shown == expected
            }
        }.onFailure {
            throw AssertionError(
                "View comments: the list should start with $expected (newest first), but it starts with $shown",
                it,
            )
        }
    }

    /** UC5 3a: with nothing typed, "Send Comment" must be disabled. */
    @Test
    fun sendDisabledWhenFieldEmpty() {
        launchDashboard()
        openGemFromDashboard()
        expandGemInfoSheet()
        assertCommentFieldHolds("", "UC5 3a")
        val send = displayed(hasTestTag(TestTags.SEND_COMMENT_BUTTON))
        runCatching { send.assertIsNotEnabled() }.onFailure {
            throw AssertionError(
                "UC5 3a: Send Comment should be disabled when the comment field is empty, but it is enabled.",
                it,
            )
        }
    }

    /** UC5 3a: with only spaces typed, "Send Comment" must be disabled. Nothing is sent. */
    @Test
    fun sendDisabledForSpacesOnly() {
        launchDashboard()
        openGemFromDashboard()
        expandGemInfoSheet()
        displayed(hasTestTag(TestTags.COMMENT_INPUT)).performTextInput(SPACES_ONLY)
        assertCommentFieldHolds(SPACES_ONLY, "UC5 3a")
        val send = displayed(hasTestTag(TestTags.SEND_COMMENT_BUTTON))
        runCatching { send.assertIsNotEnabled() }.onFailure {
            throw AssertionError(
                "UC5 3a: Send Comment should be disabled when the comment holds only spaces, but it is enabled.",
                it,
            )
        }
    }

    /**
     * The comment field's limit in the app: 256 characters. Typing stops there, so one more
     * character after the limit is ignored. Nothing is sent.
     */
    @Test
    fun commentStopsAt256Characters() {
        launchDashboard()
        openGemFromDashboard()
        expandGemInfoSheet()
        val atLimit = "E2E test comment ".padEnd(MAX_COMMENT_CHARS, 'a')
        displayed(hasTestTag(TestTags.COMMENT_INPUT)).performTextInput(atLimit)
        assertCommentFieldHolds(atLimit, "Typing $MAX_COMMENT_CHARS characters")
        displayed(hasTestTag(TestTags.COMMENT_INPUT)).performTextInput("b")
        assertCommentFieldHolds(atLimit, "Typing one more character after $MAX_COMMENT_CHARS")
    }

    /** A comment body no earlier run has used. */
    private fun newCommentText() = "UI test comment ${System.currentTimeMillis()}"

    /** Types [comment] into the open sheet's field, taps "Send Comment" and waits until the field is cleared. */
    private fun postComment(comment: String) {
        val input = hasTestTag(TestTags.COMMENT_INPUT)
        displayed(input).performTextInput(comment)
        poll("the comment field holds the typed comment") { textOf(input) == comment }
        displayed(hasTestTag(TestTags.SEND_COMMENT_BUTTON)).performClick()
        poll("the comment field is cleared") { textOf(input).isEmpty() }
    }

    /**
     * Scrolls to the user's own comment [comment], taps its delete button, waits for
     * "Delete this comment?" and taps [answer] ("Confirm" or "Cancel"); the dialog must then close.
     */
    private fun tapDeleteAndAnswer(comment: String, answer: String) {
        val card = hasTestTag(TestTags.COMMENT_CARD) and
            hasAnyDescendant(hasTestTag(TestTags.COMMENT_BODY) and hasText(comment))
        val commentList = hasScrollAction() and hasAnyDescendant(hasTestTag(TestTags.COMMENT_CARD))
        poll("'$comment' is in the comment list") {
            displayed(commentList).performScrollToNode(card)
            true
        }
        val deleteButton = hasContentDescription(DELETE_COMMENT_DESCRIPTION) and hasAnyAncestor(card)
        runCatching { displayed(deleteButton) }.getOrElse {
            throw AssertionError("Delete a comment, step 2: the user's comment '$comment' has no delete button.", it)
        }.performClick()
        displayed(hasText(DELETE_DIALOG_MESSAGE))
        displayed(hasText(answer) and hasClickAction()).performClick()
        waitUntilGone(hasText(DELETE_DIALOG_MESSAGE))
    }

    /** Waits until the comment field holds [expected]; on failure, says what it holds instead. */
    private fun assertCommentFieldHolds(expected: String, step: String) {
        var actual = ""
        runCatching {
            poll("the comment field holds ${expected.length} characters") {
                actual = textOf(hasTestTag(TestTags.COMMENT_INPUT))
                actual == expected
            }
        }.onFailure {
            throw AssertionError(
                "$step: the comment field should hold ${expected.length} characters, " +
                    "but it holds ${actual.length}: \"${actual.take(PREVIEW_CHARS)}\"",
                it,
            )
        }
    }

    /** What the comment list shows instead of the empty message: an error, or how many comments. */
    private fun commentListOnScreen(): String {
        val error = compose.onAllNodes(hasText(COMMENTS_ERROR_PREFIX, substring = true))
            .fetchSemanticsNodes(atLeastOneRootRequired = false)
            .firstOrNull()?.config?.getOrNull(SemanticsProperties.Text)?.joinToString()
        val comments = compose.onAllNodes(hasTestTag(TestTags.COMMENT_BODY))
            .fetchSemanticsNodes(atLeastOneRootRequired = false).size
        return error ?: "$comments comment(s) and no empty-list message"
    }

    private companion object {
        /** The empty-list text CommentCardList shows. */
        const val NO_COMMENTS_MESSAGE = "No comments yet!"
        const val COMMENTS_ERROR_PREFIX = "Error fetching comments"

        /** CommentCard's delete button, on the user's own comments, and its confirmation dialog. */
        const val DELETE_COMMENT_DESCRIPTION = "Delete comment button"
        const val DELETE_DIALOG_MESSAGE = "Delete this comment?"
        const val CONFIRM = "Confirm"
        const val CANCEL = "Cancel"

        /** The maxLength of NewCommentInput's text field. */
        const val MAX_COMMENT_CHARS = 256
        const val PREVIEW_CHARS = 40

        const val SPACES_ONLY = "   "
        const val MIN_COMMENTS = 2
    }
}
