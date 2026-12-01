package com.example.cpen321application.presentation.activities.discovery.composables.gemmarker

import android.R.attr.resource
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import com.example.cpen321application.R
import com.example.cpen321application.domain.models.Gem
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.maps.model.LatLng
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.rememberUpdatedMarkerState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

@Composable
fun GemMarker (
    gem: Gem,
    onSelectedGemChange: (Gem) -> Unit,
    onGemSheetVisibilityChange: (Boolean) -> Unit,
    onCameraReposition: suspend (LatLng) -> Unit,
    isFavorite: Boolean
) {

    val iconRes = if (isFavorite) R.drawable.fav_diamond_small else R.drawable.diamond_small

    // BitmapDescriptorFactory.fromResource is relatively expensive, so cache per resource id.
    val icon = remember(iconRes) { BitmapDescriptorFactory.fromResource(iconRes) }

    val scope = rememberCoroutineScope()

    Marker(
        state = rememberUpdatedMarkerState(gem.coords),
        // The gem's name, so UI Automator can find this marker (markers are not Compose nodes).
        title = gem.title,
        snippet = "Snippet",
        icon = icon,
        onClick = {
            onSelectedGemChange(gem)
            scope.launch {
                onCameraReposition(gem.coords)
            }
            onGemSheetVisibilityChange(true)
            true
        }
    )
}



