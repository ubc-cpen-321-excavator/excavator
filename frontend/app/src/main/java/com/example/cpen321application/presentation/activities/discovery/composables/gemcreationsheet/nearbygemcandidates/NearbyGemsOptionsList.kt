package com.example.cpen321application.presentation.activities.discovery.composables.gemcreationsheet.nearbygemcandidates

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.cpen321application.data.dto.GemCandidate
import com.example.cpen321application.data.remote.NewGemRequestBody
import com.example.cpen321application.presentation.viewmodels.GemViewModel
import com.example.cpen321application.utils.confirmation.ConfirmationDialog
import com.google.android.gms.maps.model.LatLng

@Composable
fun NearbyGemsOptionsList (
    modifier: Modifier = Modifier,
    viewModel: GemViewModel = hiltViewModel(),
    filters: String?,
    onOptionsClosed: (Boolean) -> Unit
) {

    val gemCandidateState by viewModel.gemCandidate.collectAsStateWithLifecycle()
    val coords by viewModel.coordinates.collectAsStateWithLifecycle()

    var showAddGemConfirmation by remember { mutableStateOf(false) }

    var selectedGemCandidate by remember {mutableStateOf<GemCandidate?>(null)}

    LaunchedEffect(Unit) {
        viewModel.getGemCandidates(filters)
    }

    if (gemCandidateState.errorMessage != null) {
        NoGemCandidateDisplay(
            message = gemCandidateState.errorMessage!!
        ) { onOptionsClosed(it)}
    } else if (gemCandidateState.data.isNotEmpty()) {
        LazyColumn(
            modifier = modifier.fillMaxWidth()
        ) {

            gemCandidateState.data.forEach { gemCandidate ->
                item {
                    NearbyGemOptionCard(gemCandidate) {
                        selectedGemCandidate = it
                        showAddGemConfirmation = true
                    }
                }
            }
        }
    } else {
        Column {
            NoGemCandidateDisplay(
                message = "No gem candididates found! Check back later"
            ) { onOptionsClosed(it) }
        }
    }

    if (showAddGemConfirmation) {
        NewGemConfirmationDialog(
            gemName = selectedGemCandidate?.displayName ?: "Error",
            onDialogDismissed = {showAddGemConfirmation = it},
            onDialogConfirmed = {
                val gemToAdd = NewGemRequestBody(
                    name = selectedGemCandidate!!.name,
                    latitude = selectedGemCandidate!!.latitude,
                    longitude = selectedGemCandidate!!.longitude
                )

                viewModel.addGem(
                    gemToAdd.name, LatLng(coords!!.latitude,coords!!.longitude)
                )

                onOptionsClosed(false)
            }
        )
    }

}

@Composable
fun NewGemConfirmationDialog(
    gemName: String,
    onDialogDismissed: (Boolean) -> Unit,
    onDialogConfirmed: () -> Unit
) {
    ConfirmationDialog(
        message = "Add gem: ${gemName}?",
        onDialogDismissed = onDialogDismissed,
        onDialogConfirmed = onDialogConfirmed
    )
}

@Composable
fun NoGemCandidateDisplay(
    modifier: Modifier = Modifier,
    message: String,
    onDismiss: (Boolean) -> Unit
){
    Column {
        Text(message)
        Button(
            onClick = {onDismiss(false)}
        ) {
            Text("Ok")
        }
    }
}

