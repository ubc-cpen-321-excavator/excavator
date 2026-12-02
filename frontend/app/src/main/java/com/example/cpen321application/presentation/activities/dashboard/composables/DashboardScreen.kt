package com.example.cpen321application.presentation.activities.dashboard.composables

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.example.cpen321application.presentation.TestTags
import com.example.cpen321application.presentation.activities.navigateToSignin
import com.example.cpen321application.presentation.viewmodels.GemViewModel
import com.example.cpen321application.presentation.viewmodels.SessionViewModel
import com.example.cpen321application.utils.confirmation.ConfirmationDialog

@Composable
fun DashboardScreen(
    modifier: Modifier,
    viewModel: GemViewModel = hiltViewModel(),
    sessionViewModel: SessionViewModel = hiltViewModel()
) {
    val context = LocalContext.current
    var confirmSignOut by rememberSaveable { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        viewModel.getFavoriteGems()
    }

    Column(modifier = modifier) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Dashboard", fontSize = 30.sp, modifier = Modifier.weight(1f))
            TextButton(
                onClick = { confirmSignOut = true },
                modifier = Modifier.testTag(TestTags.SIGN_OUT_BUTTON)
            ) {
                Text("Sign out")
            }
        }
        LatestGemsGrid(
            modifier,
            context = context
        )
    }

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
