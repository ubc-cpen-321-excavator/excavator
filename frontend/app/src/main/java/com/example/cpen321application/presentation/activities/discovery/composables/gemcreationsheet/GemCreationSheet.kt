package com.example.cpen321application.presentation.activities.discovery.composables.gemcreationsheet

import androidx.collection.MutableObjectList
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.example.cpen321application.presentation.activities.discovery.composables.gemcreationsheet.nearbygemcandidates.GemCandidateList
import com.example.cpen321application.presentation.activities.discovery.composables.gemcreationsheet.newgemfilters.NewGemFiltersForm
import com.example.cpen321application.presentation.activities.discovery.composables.gemcreationsheet.newgemfilters.convertToApiFilters


@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GemCreationSheet(onShowChange: (Boolean)-> Unit, showBottomSheet: Boolean) {

    val sheetState = rememberModalBottomSheetState(
        skipPartiallyExpanded = true
    )

    // Remembered: pressing Submit recomposes this sheet, which would otherwise drop the selected filters.
    val filterList = remember { MutableObjectList<String>() }

    var showNearbyGems by remember { mutableStateOf(false) }

    if (showBottomSheet) {
        ModalBottomSheet(
            modifier = Modifier.fillMaxHeight(),
            sheetState = sheetState,
            onDismissRequest = {
                showNearbyGems = false
                onShowChange(false)
            }
        ) {
            if (!showNearbyGems) {
                NewGemFiltersForm(filterList) { showNearbyGems = it }
            } else {
                GemCandidateList(
                    filters = convertToApiFilters(filterList).joinToString(",").let {
                        it.ifEmpty {
                            null
                        }
                    }
                ) {
                    showNearbyGems = it
                    onShowChange(it)
                }
            }

        }
    }
}
