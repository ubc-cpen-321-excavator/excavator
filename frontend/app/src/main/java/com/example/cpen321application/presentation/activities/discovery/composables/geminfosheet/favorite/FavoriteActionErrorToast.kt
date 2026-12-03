package com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.favorite

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalContext

// Shows why adding or removing a favorite failed, once, then tells the view model it was shown.
@Composable
fun FavoriteActionErrorToast(errorMessage: String?, onShown: () -> Unit) {
    val context = LocalContext.current
    LaunchedEffect(errorMessage) {
        if (errorMessage != null) {
            Toast.makeText(context, "Couldn't update your favorites: $errorMessage", Toast.LENGTH_SHORT).show()
            onShown()
        }
    }
}
