package com.example.cpen321application.presentation.activities.favorites

import androidx.compose.runtime.Composable
import com.example.cpen321application.utils.confirmation.ConfirmationDialog

@Composable
fun RemoveFavoriteConfirmationDialog (
    onDialogDismissed: (Boolean) -> Unit,
    onDialogConfirmed: () -> Unit
) {
    ConfirmationDialog(
        message = "Remove this gem from favorites?",
        onDialogDismissed = onDialogDismissed,
        onDialogConfirmed = onDialogConfirmed
    )
}
