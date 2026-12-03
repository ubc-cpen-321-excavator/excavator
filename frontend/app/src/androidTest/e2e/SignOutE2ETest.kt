package e2e

import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.cpen321application.presentation.TestTags
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Sign out (use case 2 in 3.4): the "Sign out" icon at the end of the navigation bar, after a "Sign out?"
 * confirmation.
 *
 * Signing out forgets the app's login token. The token is saved before each test and stored again
 * afterwards, so the test account is still signed in for the tests that run after these.
 */
@RunWith(AndroidJUnit4::class)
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

    @Test
    fun signOut() {
        launchDashboard()
        // The user taps the "Sign out" icon in the navigation bar and confirms.
        displayed(hasTestTag(TestTags.SIGN_OUT_BUTTON)).performClick()
        displayed(hasText("Sign out?"))
        displayed(hasText("Confirm")).performClick()
        // The app shows the sign-in screen and has forgotten the login.
        displayed(hasTestTag(TestTags.SIGN_IN_BUTTON))
        poll("the login token is cleared") { storedToken() == null }
        assertNull(storedToken())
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
}
