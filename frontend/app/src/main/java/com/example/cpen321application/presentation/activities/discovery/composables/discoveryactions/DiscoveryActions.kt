package com.example.cpen321application.presentation.activities.discovery.composables.discoveryactions

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.example.cpen321application.presentation.activities.discovery.composables.gemscoreslider.GemScoreSlider
import com.example.cpen321application.presentation.activities.discovery.composables.newgembutton.NewGemButton
import com.example.cpen321application.presentation.activities.discovery.composables.recenterbutton.RecenterButton

@Composable
fun DiscoveryActions(
    onShowNewGemSheet: () -> Unit,
    onUpdateGemScoreThreshold: (Float) -> Unit,
    onCameraRecenter: suspend () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth().background(color = Color.Black),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {

        NewGemButton (modifier = Modifier.padding(top=32.dp)){
            onShowNewGemSheet()
        }

        GemScoreSlider (modifier = Modifier.weight(1f)) {
            onUpdateGemScoreThreshold(it)
        }

        RecenterButton (modifier = Modifier.padding(top=32.dp)) {
            onCameraRecenter()
        }
    }
}