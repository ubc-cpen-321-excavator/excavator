package com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.favorite

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.example.cpen321application.R

// The star is yellow only while the gem is in the user's favorites as the server last confirmed,
// so a failed add or removal leaves it as it was.
@Composable
fun FavoriteButton(
    isFavorite: Boolean,
    onClick: () -> Unit
) {
    IconButton(onClick = onClick) {
        Icon(
            painter = painterResource(R.drawable.baseline_star_24),
            contentDescription = stringResource(R.string.favorites_description),
            modifier = Modifier.padding(16.dp).scale(3f),
            tint = if (isFavorite) Color(red=200, green=200, blue=0) else Color.Gray
        )
    }
}
