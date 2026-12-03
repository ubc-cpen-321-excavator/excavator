package com.example.cpen321application.utils.toast

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalContext

/** What an error Toast starts with, unless the screen says what failed. */
const val ERROR_PREFIX = "Error: "

/** What a Toast starts with when adding or removing a favorite failed. */
const val FAVORITES_ERROR_PREFIX = "Couldn't update your favorites: "

/**
 * Shows [errorMessage] once as a Toast, after [prefix], then calls [onShown] so the view model clears it.
 * Shows nothing while [errorMessage] is null.
 */
@Composable
fun ErrorToast(errorMessage: String?, onShown: () -> Unit, prefix: String = ERROR_PREFIX) {
    val context = LocalContext.current
    LaunchedEffect(errorMessage) {
        if (errorMessage != null) {
            Toast.makeText(context, prefix + errorMessage, Toast.LENGTH_SHORT).show()
            onShown()
        }
    }
}
