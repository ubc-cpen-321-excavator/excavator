package com.example.cpen321application.presentation.activities.dashboard.composables

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import com.example.cpen321application.presentation.activities.dashboard.composables.comments.LatestCommentsList
import com.example.cpen321application.presentation.activities.dashboard.composables.gems.LatestGemsGrid
import com.example.cpen321application.presentation.viewmodels.GemViewModel

@Composable
fun DashboardScreen(
    modifier: Modifier,
    viewModel: GemViewModel = hiltViewModel(),
) {
    val context = LocalContext.current

    LaunchedEffect(Unit) {
        viewModel.getFavoriteGems()
    }

    Column(modifier = modifier) {

        Text("Dashboard", fontSize = 30.sp, modifier = Modifier.weight(1f))

        LatestGemsGrid(
            modifier = Modifier.padding(8.dp),
            context = context
        )

        HorizontalDivider(
            modifier = Modifier.fillMaxWidth(),
            thickness = 2.dp
        )

        LatestCommentsList(
            modifier = Modifier.padding(8.dp),
            context = context
        )
    }

}
