package com.example.cpen321application.presentation.activities.discovery.composables

import android.widget.Toast
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalContext

// Shows "Error: <message>" once, with the server's message, then tells the view model it was shown.
@Composable
fun ErrorToast(errorMessage: String?, onShown: () -> Unit) {
    val context = LocalContext.current
    LaunchedEffect(errorMessage) {
        if (errorMessage != null) {
            Toast.makeText(context, "Error: $errorMessage", Toast.LENGTH_SHORT).show()
            onShown()
        }
    }
}
