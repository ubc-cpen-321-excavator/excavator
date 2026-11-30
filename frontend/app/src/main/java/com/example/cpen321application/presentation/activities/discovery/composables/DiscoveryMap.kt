package com.example.cpen321application.presentation.activities.discovery.composables

import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.cpen321application.data.remote.NewLocalRatingRequest
import com.example.cpen321application.presentation.activities.discovery.GemRequest
import com.example.cpen321application.presentation.activities.discovery.composables.constants.Constants.Companion.BUILDING_LEVEL_ZOOM
import com.example.cpen321application.presentation.activities.discovery.composables.constants.Constants.Companion.CAMERA_INIT_ZOOM_FACTOR
import com.example.cpen321application.presentation.activities.discovery.composables.constants.Constants.Companion.CAMERA_PAN_DURATION_MS
import com.example.cpen321application.presentation.activities.discovery.composables.constants.Constants.Companion.PLACEHOLDER_COORDINATES
import com.example.cpen321application.presentation.activities.discovery.composables.constants.Constants.Companion.PLACEHOLDER_SELECTED_GEM
import com.example.cpen321application.presentation.activities.discovery.composables.discoveryactions.DiscoveryActions
import com.example.cpen321application.presentation.activities.discovery.composables.gemcreationsheet.GemCreationSheet
import com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.GemInfoSheetContent
import com.example.cpen321application.presentation.activities.discovery.composables.gemmarker.GemMarker
import com.example.cpen321application.presentation.viewmodels.GemViewModel
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.MapStyleOptions
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.rememberCameraPositionState
import com.google.maps.android.compose.rememberUpdatedMarkerState


@Composable
fun DiscoveryMap(
    gemRequest: GemRequest,
    viewModel: GemViewModel = hiltViewModel()
) {

    val nearestGemsState by viewModel.uiStateCollection.collectAsStateWithLifecycle()
    val coordinates by viewModel.coordinates.collectAsStateWithLifecycle()
    val favoriteGemState by viewModel.favoriteGems.collectAsStateWithLifecycle()

    var showGemInfoSheet by remember {mutableStateOf(false)}
    var showNewGemSheet by remember {mutableStateOf(false)}
    var selectedGem by remember {mutableStateOf(PLACEHOLDER_SELECTED_GEM)}

    var updatedGem by remember {mutableStateOf(false)}

    var gemScoreThreshold by remember {mutableFloatStateOf(0f)}

    var isMapLoaded by rememberSaveable {mutableStateOf(false)}

    // Has the camera already been auto-positioned (on the user, or on a requested gem)?
    // Starts true when we were opened for a specific gem, so the user's fix never
    // overrides it. rememberSaveable so rotation doesn't re-center the map.
    var hasCenteredCamera by rememberSaveable { mutableStateOf(gemRequest.gem != null) }

    val mapProperties = remember {
        MapProperties(
            mapStyleOptions = MapStyleOptions(
                """
            [
              { "featureType": "poi", "elementType": "labels", "stylers": [{ "visibility": "off" }] },
              { "featureType": "transit.station", "elementType": "labels", "stylers": [{ "visibility": "off" }] }
            ]
            """.trimIndent()
            )
        )
    }

    // null until the first real fix arrives (or while permission/location is unavailable).
    val userLatLng: LatLng? = coordinates?.let { LatLng(it.latitude, it.longitude) }

    // Only used as the camera's starting position, before we have a fix.
    val coord: LatLng = userLatLng ?: PLACEHOLDER_COORDINATES

    Box(modifier = Modifier.fillMaxSize()){

        val cameraPositionState = rememberCameraPositionState {
            position = CameraPosition.fromLatLngZoom(coord, CAMERA_INIT_ZOOM_FACTOR)
        }

        LifecycleStartEffect(Unit) {
            viewModel.getFavoriteGems()
            viewModel.getGems()
            onStopOrDispose {  }
        }

        GemInfoSheetContent(
            gem = selectedGem,
            onShowChange = {
                showGemInfoSheet = it
                viewModel.getGems()
                           },
            showBottomSheet = showGemInfoSheet,
            isFavorite = selectedGem in favoriteGemState.data,
            onFavoritesAdded = {viewModel.addFavoriteGem(it)},
            onFavoritesRemoved = {
                viewModel.deleteFavoriteGem(it.removePrefix("places"))
                // TODO: Change this for M3 since the server will send the deleted gem in the gem response by then
                viewModel.getFavoriteGems()
            },
            onRatingSubmitted = { rating ->
                viewModel.updateGemRating(
                    gemID = selectedGem.placesName.removePrefix("places/"),
                    newLocalRatingRequest = NewLocalRatingRequest(rating.toDouble()),
                )
                updatedGem = true
            }
        )

        GemCreationSheet(
            {showNewGemSheet = it},
            showNewGemSheet
        )

        Column (modifier = Modifier.fillMaxSize()) {
            GoogleMap (
                modifier = Modifier.fillMaxWidth().weight(1f),
                cameraPositionState = cameraPositionState,
                properties = mapProperties,
                uiSettings = MapUiSettings(
                    zoomControlsEnabled = false
                ),
                onMapLoaded = {isMapLoaded = true}
            ) {

                // Reacts to the gem the screen was opened for (or its absence).
                LaunchedEffect(gemRequest) {

                    val gem = gemRequest.gem

                    showGemInfoSheet = gem != null
                    selectedGem = gem ?: PLACEHOLDER_SELECTED_GEM

                    if (gem != null) {
                        // A requested gem takes priority: never auto-center on the user after this.
                        hasCenteredCamera = true
                        cameraPositionState.animate(
                            update = CameraUpdateFactory.newLatLngZoom(gem.coords, BUILDING_LEVEL_ZOOM),
                            durationMs = CAMERA_PAN_DURATION_MS
                        )
                    }
                }

                // Reacts to the user's location.
                LaunchedEffect(userLatLng) {
                    val target = userLatLng ?: return@LaunchedEffect

                    if (!hasCenteredCamera) {
                        hasCenteredCamera = true
                        cameraPositionState.animate(
                            update = CameraUpdateFactory.newLatLngZoom(target, CAMERA_INIT_ZOOM_FACTOR),
                            durationMs = CAMERA_PAN_DURATION_MS
                        )
                    }
                }

                userLatLng?.let { position ->
                    Marker(
                        state = rememberUpdatedMarkerState(position),
                        title = "Your Location",
                    )
                }

                // TODO: Refactor this duplicated logic
                // NOTE: This logic implies that if either one of nearby gems or favorite gems fails
                // then nothing gets displayed until the error is resolved
                if (nearestGemsState.errorMessage != null) {
                    Toast.makeText(LocalContext.current,
                        "Error: ${nearestGemsState.errorMessage}",
                        Toast.LENGTH_SHORT
                    ).show()
                } else if (favoriteGemState.errorMessage != null) {
                    Toast.makeText(LocalContext.current,
                        "Error: ${favoriteGemState.errorMessage}",
                        Toast.LENGTH_SHORT
                    ).show()
                }
                else {
                    nearestGemsState.data.filter {it.score >= gemScoreThreshold}.union(
                        favoriteGemState.data
                    ).forEach { gem ->
                        GemMarker(
                            gem,
                            onSelectedGemChange = {selectedGem = gem},
                            onGemSheetVisibilityChange = {showGemInfoSheet = true},
                            onCameraReposition = {
                                cameraPositionState.animate(
                                    update=CameraUpdateFactory.newLatLng(gem.coords),
                                    durationMs= CAMERA_PAN_DURATION_MS
                                )
                            }
                        )
                    }
                }
            }
            DiscoveryActions(
                onShowNewGemSheet = {showNewGemSheet = true},
                onUpdateGemScoreThreshold = {gemScoreThreshold = it},
                onCameraRecenter = {
                    cameraPositionState.animate(
                        update = CameraUpdateFactory.newLatLngZoom(userLatLng ?: coord, CAMERA_INIT_ZOOM_FACTOR),
                        durationMs = CAMERA_PAN_DURATION_MS
                    )
                }
            )
        }

        AnimatedVisibility(
            visible = !isMapLoaded,
            enter = EnterTransition.None,
            exit = fadeOut()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.background)
                    .pointerInput(Unit) {},
                contentAlignment = Alignment.Center
            ) {
                Column (verticalArrangement = Arrangement.Center) {
                    Text("Loading Discovery Screen", fontSize = 20.sp)
                    Text("(Check your internet connection if this takes too long)", fontSize = 15.sp)
                    CircularProgressIndicator()
                }

            }
        }
    }
}