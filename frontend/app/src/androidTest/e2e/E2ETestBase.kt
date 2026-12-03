package e2e

import android.Manifest
import android.app.Activity
import android.content.Context
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.printToString
import androidx.compose.ui.test.swipe
import androidx.test.core.app.ActivityScenario
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.UiDevice
import com.example.cpen321application.R
import com.example.cpen321application.presentation.TestTags
import com.example.cpen321application.presentation.activities.dashboard.DashboardActivity
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import org.junit.After
import org.junit.Before
import org.junit.Rule
import kotlin.math.abs

/**
 * Shared setup and UI helpers for the end-to-end UI tests. The tests run the real app against the real
 * backend, as the user who is signed in on the device (the tests never sign in themselves).
 *
 * Before each test the device's location is switched on and the app is granted location permission,
 * so no system dialog covers the app. Each test then opens the app on the Dashboard with [launchDashboard].
 */
abstract class E2ETestBase {

    /**
     * An unconfined dispatcher runs the app's Compose effects straight away on the thread that resumes
     * them (the main thread for frames and map callbacks). With the default queued dispatcher, effects
     * left over at the end of a test run on the test thread, and Google Maps rejects calls made off
     * the main thread.
     */
    @OptIn(ExperimentalCoroutinesApi::class)
    @get:Rule
    val compose = createEmptyComposeRule(effectContext = UnconfinedTestDispatcher())

    private var scenario: ActivityScenario<DashboardActivity>? = null

    protected val device: UiDevice get() = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())

    @Before
    fun setUpDevice() {
        signedInToken()
        shell("cmd location set-location-enabled true")
        LOCATION_PERMISSIONS.forEach { shell("pm grant ${appContext.packageName} $it") }
    }

    /**
     * Closes every activity the test opened, not only the Dashboard that [launchDashboard] started:
     * the navigation bar opens Discovery and Favorites as separate activities. This must happen here,
     * before the Compose rule ends. When the rule ends it cancels the compositions that are still alive
     * on the test thread, and the Discovery map then calls Google Maps off the main thread, which
     * Google Maps rejects ("Not on the main thread"). Finished here, each activity is destroyed on the
     * main thread and the map is cleaned up there.
     */
    @After
    fun closeApp() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        instrumentation.runOnMainSync { liveActivities().forEach { it.finish() } }
        val deadline = SystemClock.uptimeMillis() + UI_TIMEOUT_MS
        var remaining = activitiesStillAlive()
        while (remaining.isNotEmpty() && SystemClock.uptimeMillis() < deadline) {
            SystemClock.sleep(POLL_MS)
            remaining = activitiesStillAlive()
        }
        check(remaining.isEmpty()) { "These activities were not destroyed after the test: $remaining" }
        runCatching { scenario?.close() }
        scenario = null
    }

    private fun activitiesStillAlive(): List<String> {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        instrumentation.waitForIdleSync()
        var names = emptyList<String>()
        instrumentation.runOnMainSync { names = liveActivities().map { it.javaClass.simpleName } }
        return names
    }

    private fun liveActivities(): List<Activity> {
        // Must be called on the main thread.
        val monitor = ActivityLifecycleMonitorRegistry.getInstance()
        return LIVE_STAGES.flatMap { monitor.getActivitiesInStage(it) }
    }

    /** The signed-in user's token, as the app stores it (TokenStore). */
    protected fun signedInToken(): String =
        checkNotNull(storedToken()) { "No signed-in user: open the app on the device, sign in, then run the tests." }

    /** The token the app has stored (TokenStore), or null if no one is signed in. */
    protected fun storedToken(): String? = authPrefs().getString(TOKEN_KEY, null)

    /** Stores [token] as the app's token again, as TokenStore does, e.g. to sign back in after a sign-out test. */
    protected fun restoreToken(token: String) {
        authPrefs().edit().putString(TOKEN_KEY, token).commit()
    }

    private fun authPrefs() =
        appContext.getSharedPreferences(appContext.getString(R.string.prefs_auth), Context.MODE_PRIVATE)

    /**
     * Opens the app on the Dashboard, waiting up to [DASHBOARD_LAUNCH_TIMEOUT_MS] since the app can start
     * slowly on a phone. If the Dashboard doesn't appear, fails with what is on screen instead, e.g. the
     * sign-in screen when the test account is signed out.
     */
    protected fun launchDashboard() {
        scenario = ActivityScenario.launch(DashboardActivity::class.java)
        waitForDashboard(DASHBOARD_LAUNCH_TIMEOUT_MS)
    }

    /**
     * Waits until the Dashboard is on screen, found by its title, the text "Dashboard" at the top of the
     * screen (DashboardScreen; the screen has no test tag). A gem card with the same title doesn't count.
     */
    protected fun waitForDashboard(timeoutMs: Long = UI_TIMEOUT_MS) {
        waitForScreen(DASHBOARD_TITLE, timeoutMs)
    }

    /**
     * Waits until the Favorites screen is on screen, found by its title, the text "Favorites" at the top
     * of the screen (FavoritesScreen; the screen has no test tag). A gem card with the same title doesn't
     * count.
     */
    protected fun waitForFavorites(timeoutMs: Long = UI_TIMEOUT_MS) {
        waitForScreen(FAVORITES_TITLE, timeoutMs)
    }

    private fun waitForScreen(title: String, timeoutMs: Long) {
        runCatching { displayed(hasText(title) and !hasTestTag(TestTags.GEM_CARD), timeoutMs) }.onFailure {
            throw AssertionError(
                "The screen titled \"$title\" was not displayed after ${timeoutMs / MS_PER_S} s. " +
                    "On screen: ${screenSummary()}\nSemantics tree:\n${semanticsTree()}",
                it,
            )
        }
    }

    private fun semanticsTree(): String =
        runCatching { compose.onRoot(useUnmergedTree = true).printToString() }
            .recoverCatching { compose.onAllNodes(isRoot(), useUnmergedTree = true).printToString() }
            .getOrElse { "unavailable (${it.message})" }

    private fun screenSummary(): String {
        val seen = mutableListOf<String>()
        if (firstDisplayed(hasTestTag(TestTags.SIGN_IN_BUTTON)) != null) {
            seen += "the sign-in screen (the test account is signed out: sign in on the phone, then rerun)"
        }
        val dialogTexts = texts(hasAnyAncestor(isDialog()))
        if (dialogTexts.isNotEmpty() || firstDisplayed(isDialog()) != null) seen += "a dialog $dialogTexts"
        if (firstDisplayed(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)) != null) {
            seen += "a loading indicator"
        }
        val screenTexts = texts(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text)).take(MAX_SUMMARY_TEXTS)
        seen += if (screenTexts.isEmpty()) "no app text" else "texts $screenTexts"
        seen += "activities ${activitiesStillAlive()}"
        seen += "foreground app ${device.currentPackageName}"
        seen += if (storedToken() == null) "no login token stored" else "a login token stored"
        return seen.joinToString("; ")
    }

    private fun texts(matcher: SemanticsMatcher): List<String> =
        runCatching {
            compose.onAllNodes(matcher, useUnmergedTree = true)
                .fetchSemanticsNodes(atLeastOneRootRequired = false)
                .map { it.firstText() }
                .filter { it.isNotBlank() }
        }.getOrDefault(emptyList())

    /**
     * Opens the app on the Dashboard and returns its first gem card, the newest gem, as the server
     * lists it. This is the gem AddGemE2ETest.addNewGem has just added (the run script runs it first),
     * so no one has commented on it, rated it or made it a favorite. The server is asked for the newest
     * gems anywhere, which needs no location, and the card is found among them by its title.
     */
    protected fun newestDashboardGem(api: BackendClient): ApiGem {
        launchDashboard()
        displayed(hasText(LATEST_GEMS))
        val title = textOf(hasTestTag(TestTags.GEM_CARD))
        val gem = api.newestGems().firstOrNull { it.title == title }
        requireFreshGem(gem != null) { "'$title', the first Dashboard card, isn't among the server's newest gems." }
        return checkNotNull(gem)
    }

    /** Fails with a setup message if the newest Dashboard gem doesn't fit the test, saying why. */
    protected fun requireFreshGem(fresh: Boolean, reason: () -> String) {
        check(fresh) { "$NOT_FRESH_GEM ${reason()}" }
    }

    /** Taps a destination in the navigation bar ("Dashboard", "Discovery" or "Favorites"). */
    protected fun tapNav(destination: String) {
        displayed(hasContentDescription(destination)).performClick()
    }

    /** Waits until a node matching [matcher] is on screen, and returns it. */
    protected fun displayed(
        matcher: SemanticsMatcher,
        timeoutMs: Long = UI_TIMEOUT_MS,
    ): SemanticsNodeInteraction {
        var found: SemanticsNodeInteraction? = null
        compose.waitUntil("${matcher.description} is displayed", timeoutMs) {
            found = firstDisplayed(matcher)
            found != null
        }
        return checkNotNull(found)
    }

    /** Waits until no node matching [matcher] is on screen. */
    protected fun waitUntilGone(matcher: SemanticsMatcher, timeoutMs: Long = UI_TIMEOUT_MS) {
        compose.waitUntil("${matcher.description} is gone", timeoutMs) { firstDisplayed(matcher) == null }
    }

    /**
     * Re-checks [condition] every half second, letting the app recompose in between, until it holds.
     * Unlike Compose's own waitUntil, [condition] may itself perform Compose actions such as scrolling.
     */
    protected fun poll(description: String, condition: () -> Boolean) {
        val deadline = SystemClock.uptimeMillis() + UI_TIMEOUT_MS
        var met = runCatching(condition).getOrDefault(false)
        while (!met && SystemClock.uptimeMillis() < deadline) {
            SystemClock.sleep(POLL_MS)
            compose.waitForIdle()
            met = runCatching(condition).getOrDefault(false)
        }
        check(met) { "Timed out waiting until $description" }
    }

    /** The first text of the first displayed node matching [matcher] (the typed text, for text fields). */
    protected fun textOf(matcher: SemanticsMatcher): String = displayed(matcher).fetchSemanticsNode().firstText()

    /**
     * Taps the gem card titled [title] in the Dashboard's "Latest Gems:" grid (the first card if [title]
     * is null), which opens the Discovery map with that gem's info sheet. Returns the gem's title.
     */
    protected fun openGemFromDashboard(title: String? = null): String {
        val anyCard = hasTestTag(TestTags.GEM_CARD)
        displayed(hasText(LATEST_GEMS))
        val gemTitle = title ?: textOf(anyCard)
        val card = anyCard and hasText(gemTitle)
        displayed(hasScrollAction() and hasAnyDescendant(anyCard)).performScrollToNode(card)
        displayed(card).performClick()
        // The sheet shows the title with a capital first letter.
        displayed(hasText(gemTitle, ignoreCase = true) and !anyCard)
        displayed(star())
        return gemTitle
    }

    /**
     * Fully expands the open gem info sheet by dragging its handle to the top of the screen. The sheet
     * opens half expanded; once it is fully expanded its handle offers "collapse" instead of "expand".
     */
    protected fun expandGemInfoSheet() {
        val distance = device.displayHeight.toFloat()
        displayed(handleOfHalfOpenSheet()).performTouchInput {
            swipe(start = center, end = Offset(center.x, center.y - distance), durationMillis = SWIPE_MS)
        }
        waitUntilGone(handleOfHalfOpenSheet())
        displayed(handleOfFullyOpenSheet())
    }

    /**
     * Closes the gem info sheet with the Back button. Back only takes the sheet down one state at a
     * time: a fully expanded sheet drops to partially expanded, and only a partially expanded sheet
     * closes. So Back is pressed once from partially expanded, and twice from fully expanded.
     */
    protected fun closeGemInfoSheet() {
        displayed(star())
        if (firstDisplayed(handleOfFullyOpenSheet()) != null) {
            device.pressBack()
            // Wait for the sheet to settle half open (its handle then offers "expand" again).
            displayed(handleOfHalfOpenSheet())
        }
        device.pressBack()
        waitUntilGone(star())
    }

    private fun handleOfHalfOpenSheet(): SemanticsMatcher = SemanticsMatcher.keyIsDefined(SemanticsActions.Expand)

    private fun handleOfFullyOpenSheet(): SemanticsMatcher = SemanticsMatcher.keyIsDefined(SemanticsActions.Collapse)

    /** The favorite star on the gem info sheet. */
    protected fun star(): SemanticsMatcher = hasContentDescription(appContext.getString(R.string.favorites_description))

    /**
     * The star's colour, read from its pixels: the star exposes no selected state, only its tint
     * (yellow for a favorite, grey otherwise; see FavoriteButton). Null if neither colour is found.
     */
    protected fun starColor(): StarColor? {
        val pixels = displayed(star()).captureToImage().toPixelMap()
        var yellow = 0
        var grey = 0
        for (x in 0 until pixels.width) {
            for (y in 0 until pixels.height) {
                val pixel = pixels[x, y]
                if (pixel.isCloseTo(STAR_YELLOW)) yellow++ else if (pixel.isCloseTo(STAR_GREY)) grey++
            }
        }
        return when {
            yellow >= MIN_STAR_PIXELS && yellow > grey -> StarColor.YELLOW
            grey >= MIN_STAR_PIXELS -> StarColor.GREY
            else -> null
        }
    }

    /** Waits until the star is [expected], and fails if it does not get there. */
    protected fun assertStarColor(expected: StarColor) {
        var actual: StarColor? = null
        runCatching {
            poll("the star is $expected") {
                actual = starColor()
                actual == expected
            }
        }.onFailure { throw AssertionError("The star should be $expected, but it is $actual", it) }
    }

    /**
     * The displayed nodes matching [matcher], top to bottom, and left to right within a row, as they
     * sit on screen (a lazy list's semantics order need not follow its items' order).
     */
    protected fun displayedInScreenOrder(matcher: SemanticsMatcher): List<SemanticsNode> {
        val nodes = compose.onAllNodes(matcher)
        val count = runCatching { nodes.fetchSemanticsNodes(atLeastOneRootRequired = false).size }.getOrDefault(0)
        return (0 until count).map { nodes[it] }
            .filter { runCatching { it.assertIsDisplayed() }.isSuccess }
            .map { it.fetchSemanticsNode() }
            .sortedWith(compareBy({ it.boundsInWindow.top }, { it.boundsInWindow.left }))
    }

    /** The texts of [displayedInScreenOrder]'s nodes, in that order. */
    protected fun textsInScreenOrder(matcher: SemanticsMatcher): List<String> =
        displayedInScreenOrder(matcher).map { it.firstText() }

    private fun firstDisplayed(matcher: SemanticsMatcher): SemanticsNodeInteraction? {
        val nodes = compose.onAllNodes(matcher)
        val count = runCatching { nodes.fetchSemanticsNodes(atLeastOneRootRequired = false).size }.getOrDefault(0)
        return (0 until count).asSequence()
            .map { nodes[it] }
            .firstOrNull { runCatching { it.assertIsDisplayed() }.isSuccess }
    }

    private fun SemanticsNode.firstText(): String =
        config.getOrNull(SemanticsProperties.EditableText)?.text
            ?: config.getOrNull(SemanticsProperties.Text)?.firstOrNull()?.text.orEmpty()

    private fun Color.isCloseTo(other: Color): Boolean =
        abs(red - other.red) < COLOR_TOLERANCE &&
            abs(green - other.green) < COLOR_TOLERANCE &&
            abs(blue - other.blue) < COLOR_TOLERANCE

    private fun shell(command: String): String {
        val output = InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand(command)
        return ParcelFileDescriptor.AutoCloseInputStream(output).bufferedReader().use { it.readText() }
    }

    protected companion object {
        const val DASHBOARD = "Dashboard"
        const val DISCOVERY = "Discovery"
        const val FAVORITES = "Favorites"

        /** The heading above the Dashboard's gem grid (LatestGemsGrid). */
        const val LATEST_GEMS = "Latest Gems:"

        const val UI_TIMEOUT_MS = 15_000L

        private const val DASHBOARD_TITLE = "Dashboard"
        private const val FAVORITES_TITLE = "Favorites"

        private const val DASHBOARD_LAUNCH_TIMEOUT_MS = 30_000L
        private const val MS_PER_S = 1_000L
        private const val MAX_SUMMARY_TEXTS = 8

        private const val TOKEN_KEY = "jwt"
        private const val POLL_MS = 500L
        private const val SWIPE_MS = 300L

        private const val NOT_FRESH_GEM = "Setup: the newest Dashboard gem isn't fresh. " +
            "Run AddGemE2ETest.addNewGem first (the run script does this)."

        private val STAR_YELLOW = Color(red = 200, green = 200, blue = 0)
        private val STAR_GREY = Color.Gray
        private const val COLOR_TOLERANCE = 0.06f
        private const val MIN_STAR_PIXELS = 20

        private val LIVE_STAGES = listOf(
            Stage.PRE_ON_CREATE,
            Stage.CREATED,
            Stage.STARTED,
            Stage.RESUMED,
            Stage.PAUSED,
            Stage.STOPPED,
            Stage.RESTARTED,
        )

        private val LOCATION_PERMISSIONS = listOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
        )

        private val appContext: Context get() = InstrumentationRegistry.getInstrumentation().targetContext
    }
}

/** The two colours of the favorite star on the gem info sheet. */
enum class StarColor { YELLOW, GREY }
