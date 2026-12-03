package com.example.cpen321application.presentation.activities

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.hilt.navigation.compose.hiltViewModel
import com.example.cpen321application.R
import com.example.cpen321application.presentation.TestTags
import com.example.cpen321application.presentation.viewmodels.SessionViewModel
import com.example.cpen321application.utils.confirmation.ConfirmationDialog


enum class NavDestination(val iconResourceID: Int, val description: String) {
    DASHBOARD(R.drawable.menu_24, "Dashboard"),
    DISCOVERY(R.drawable.place_24, "Discovery"),
    FAVORITES(R.drawable.star_banner_24, "Favorites")
}

/**
 * The navigation bar of every signed-in screen: the screens, then "Sign out", which asks
 * "Sign out?" first. Use this in the screens; [NavBar] is the bar alone, for previews.
 */
@Composable
fun AppNavBar(
    current: NavDestination,
    modifier: Modifier = Modifier,
    sessionViewModel: SessionViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    var confirmSignOut by rememberSaveable { mutableStateOf(false) }

    NavBar(
        current = current,
        onNavigate = { navigateTo(context, it) },
        onSignOut = { confirmSignOut = true },
        modifier = modifier
    )

    if (confirmSignOut) {
        ConfirmationDialog(
            message = "Sign out?",
            onDialogDismissed = { confirmSignOut = it },
            onDialogConfirmed = {
                confirmSignOut = false
                sessionViewModel.signOut { navigateToSignin(context) }
            }
        )
    }
}

@Composable
fun NavBar(
    current: NavDestination,
    onNavigate: (NavDestination) -> Unit,
    modifier: Modifier = Modifier,
    onSignOut: () -> Unit = {}
) {
    NavigationBar(modifier = modifier) {
        NavDestination.entries.forEach { destination ->
            NavigationBarItem(
                selected = current == destination,
                onClick = {
                    // Spec: if already on this screen, do nothing
                    if (current != destination) onNavigate(destination)
                },
                icon = {
                    Icon(
                        painter = painterResource(destination.iconResourceID),
                        contentDescription = destination.description
                    )
                }
            )
        }
        // An action, not a screen: never shown as selected.
        NavigationBarItem(
            selected = false,
            onClick = onSignOut,
            modifier = Modifier.testTag(TestTags.SIGN_OUT_BUTTON),
            icon = {
                Icon(
                    painter = painterResource(R.drawable.logout_24),
                    contentDescription = SIGN_OUT
                )
            }
        )
    }
}

private const val SIGN_OUT = "Sign out"

@Preview(showBackground = true)
@Composable
fun NavBarPreview() {
    NavBar(current = NavDestination.DASHBOARD, onNavigate = {})
}

@Preview(showBackground = true, heightDp = 400)
@Composable
fun NavBarInScaffoldPreview() {
    Scaffold(
        bottomBar = { NavBar(current = NavDestination.FAVORITES, onNavigate = {}) }
    ) { padding ->
        Box(Modifier.fillMaxSize().then(Modifier.padding(padding))) {
            Text("Screen content")
        }
    }
}