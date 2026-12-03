package e2e

import android.util.Log
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.cpen321application.presentation.TestTags
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.FixMethodOrder
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters

/**
 * Sign out (use case 2 in 3.4): the "Sign out" icon at the end of the navigation bar, after a "Sign out?"
 * confirmation.
 *
 * Signing out forgets the app's login token. The token is saved before each test and stored again
 * afterwards, but the app can still open on the sign-in screen after [signOutLast], so that test runs
 * last of the whole run: the tests here run in name order (cancelSignOut, signOutIconOnEveryScreen,
 * signOutLast), and the run scripts run this class after every other one.
 */
@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class SignOutE2ETest : E2ETestBase() {

    private lateinit var token: String

    @Before
    fun saveToken() {
        token = signedInToken()
    }

    @After
    fun signBackIn() {
        if (::token.isInitialized) restoreToken(token)
    }

    @Test
    fun cancelSignOut() {
        launchDashboard()
        // The user taps the "Sign out" icon, then Cancel.
        displayed(hasTestTag(TestTags.SIGN_OUT_BUTTON)).performClick()
        displayed(hasText("Sign out?"))
        displayed(hasText("Cancel")).performClick()
        // The dialog closes and the user is still signed in, on the Dashboard.
        waitUntilGone(hasText("Sign out?"))
        displayed(hasText("Dashboard"))
        assertEquals(token, storedToken())
    }

    @Test
    fun signOutIconOnEveryScreen() {
        launchDashboard()
        displayed(hasTestTag(TestTags.SIGN_OUT_BUTTON))
        tapNav(FAVORITES)
        displayed(hasText("Your favorites:"))
        displayed(hasTestTag(TestTags.SIGN_OUT_BUTTON))
        tapNav(DISCOVERY)
        displayed(hasTestTag(TestTags.ADD_GEM_BUTTON))
        displayed(hasTestTag(TestTags.SIGN_OUT_BUTTON))
        // Seeing it changed nothing: still signed in.
        assertEquals(token, storedToken())
    }

    /**
     * Sign out, main success scenario: the user taps the "Sign out" icon and confirms, and the app shows
     * the sign-in screen with the login forgotten.
     *
     * This really signs the test account out (and clears Google's saved sign-in), so it must be the last
     * test of the run: its name sorts last in this class, and the run scripts run this class last.
     * The test account must sign in again on the phone before the next run.
     */
    @Test
    fun signOutLast() {
        launchDashboard()
        // The user taps the "Sign out" icon in the navigation bar and confirms.
        displayed(hasTestTag(TestTags.SIGN_OUT_BUTTON)).performClick()
        displayed(hasText("Sign out?"))
        displayed(hasText("Confirm")).performClick()
        Log.w(TAG, SIGNED_OUT_NOTICE)
        // The app shows the sign-in screen and has forgotten the login.
        displayed(hasTestTag(TestTags.SIGN_IN_BUTTON))
        poll("the login token is cleared") { storedToken() == null }
        assertNull(storedToken())
    }

    private companion object {
        const val TAG = "SignOutE2ETest"
        const val SIGNED_OUT_NOTICE =
            "signOutLast signed the test account out: sign in again on the phone before the next run."
    }
}
