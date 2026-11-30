package com.example.cpen321application.presentation.activities.discovery.composables.gemscoreslider

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GemScoreSlider (
    modifier: Modifier = Modifier,
    onGemThresholdChange: (Float) -> Unit
) {

    val minGemScore = 0f
    val maxGemScore = 100f

    var sliderPosition by remember { mutableFloatStateOf(0f) }

    Column (modifier = modifier) {
        Text(
            text ="Gem Score Threshold: ${sliderPosition.toInt()}",
            textAlign = TextAlign.Center,
            modifier = Modifier.align(Alignment.CenterHorizontally),
            color = Color.White
        )
        Slider(
            value = sliderPosition,
            valueRange = minGemScore..maxGemScore,
            onValueChangeFinished = {
                onGemThresholdChange(sliderPosition)
            },
            onValueChange = {
                sliderPosition = it
            },
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text("${minGemScore.toInt()}",color = Color.White)

            Text("${maxGemScore.toInt()}", color = Color.White)
        }

    }

}


@Composable
@Preview(showSystemUi = false, showBackground = true)
fun GemScoreSliderPreview() {
    GemScoreSlider(onGemThresholdChange = {})
}