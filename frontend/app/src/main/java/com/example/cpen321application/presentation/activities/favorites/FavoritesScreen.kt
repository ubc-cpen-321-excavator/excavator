package com.example.cpen321application.presentation.activities.favorites

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.presentation.activities.AppNavBar
import com.example.cpen321application.presentation.activities.NavDestination
import com.example.cpen321application.presentation.activities.dashboard.composables.gems.GemCardGrid
import com.example.cpen321application.utils.toast.ErrorToast
import com.example.cpen321application.utils.toast.FAVORITES_ERROR_PREFIX
import com.example.cpen321application.presentation.viewmodels.GemViewModel


@Composable
fun FavoritesScreen(
    viewModel: GemViewModel = hiltViewModel()
) {
    val context = LocalContext.current

    val favoriteGemState by viewModel.favoriteGems.collectAsStateWithLifecycle()
    val favoriteActionError by viewModel.favoriteActionError.collectAsStateWithLifecycle()

    var openDialog by remember { mutableStateOf(false) }
    var selectedGem by remember { mutableStateOf<Gem?>(null) }

    // A failed removal leaves the card in the list and says why.
    ErrorToast(favoriteActionError, viewModel::favoriteActionErrorShown, prefix = FAVORITES_ERROR_PREFIX)

    LifecycleStartEffect(Unit) {
        viewModel.getFavoriteGems()
        onStopOrDispose {  }
    }

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        bottomBar = {
            AppNavBar(current = NavDestination.FAVORITES)
        }
    ) { innerPadding ->
        Column(modifier = Modifier.padding(innerPadding)) {
            Text("Favorites", fontSize = 30.sp)

            Box(modifier = Modifier.border(1.dp, color = Color.Yellow)) {
                GemCardGrid(
                    gemState = favoriteGemState,
                    context = context,
                    title = "Your Favorites:",
                    isFavorite = true,
                    onGemLongClick = {
                        selectedGem = it
                        openDialog = true
                    },
                    modifier = Modifier.padding(8.dp)
                )
            }

        }

        if (openDialog) {
            RemoveFavoriteConfirmationDialog(
                onDialogConfirmed = {
                    selectedGem?.let { viewModel.deleteFavoriteGem(it.placesName.removePrefix("places/")) }
                    openDialog = false
                },
                onDialogDismissed = {openDialog = false}
            )
        }

    }
}
