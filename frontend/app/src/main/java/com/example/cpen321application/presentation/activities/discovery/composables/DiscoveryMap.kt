package com.example.cpen321application.presentation.activities.discovery.composables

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
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.cpen321application.data.remote.NewLocalRatingRequest
import com.example.cpen321application.domain.models.Gem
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
import com.example.cpen321application.presentation.viewmodels.UiState
import com.example.cpen321application.utils.toast.ErrorToast
import com.example.cpen321application.utils.toast.FAVORITES_ERROR_PREFIX
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.MapStyleOptions
import com.google.maps.android.compose.CameraPositionState
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.GoogleMapComposable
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

    val nearestGemsState by viewModel.nearbyGems.collectAsStateWithLifecycle()
    val coordinates by viewModel.coordinates.collectAsStateWithLifecycle()
    val favoriteGemState by viewModel.favoriteGems.collectAsStateWithLifecycle()
    val addedGemState by viewModel.addedGem.collectAsStateWithLifecycle()
    val ratedGem by viewModel.ratedGem.collectAsStateWithLifecycle()

    var showGemInfoSheet by remember {mutableStateOf(false)}
    var showNewGemSheet by remember {mutableStateOf(false)}
    var selectedGem by remember {mutableStateOf(PLACEHOLDER_SELECTED_GEM)}

    var gemScoreThreshold by remember {mutableFloatStateOf(0f)}

    var isMapLoaded by rememberSaveable {mutableStateOf(false)}

    // null until the first real fix arrives (or while permission/location is unavailable).
    val userLatLng: LatLng? = coordinates?.let { LatLng(it.latitude, it.longitude) }

    // Only used as the camera's starting position, before we have a fix.
    val coord: LatLng = userLatLng ?: PLACEHOLDER_COORDINATES

    Box(modifier = Modifier.fillMaxSize()){

        val cameraPositionState = rememberCameraPositionState {
            position = CameraPosition.fromLatLngZoom(coord, CAMERA_INIT_ZOOM_FACTOR)
        }

        DiscoveryErrorToasts(viewModel)

        // The open sheet holds its own copy of the gem: after the user rates it, show the new Gem Score.
        LaunchedEffect(ratedGem) {
            val rated = ratedGem
            if (rated != null && rated.placesName == selectedGem.placesName) {
                selectedGem = rated.copy(imageUrl = rated.imageUrl ?: selectedGem.imageUrl)
            }
        }

        RefreshGemsOnStart(viewModel)

        DiscoveryGemInfoSheet(
            viewModel = viewModel,
            gem = selectedGem,
            showBottomSheet = showGemInfoSheet,
            isFavorite = favoriteGemState.data.any { it.placesName == selectedGem.placesName },
            onShowChange = { showGemInfoSheet = it },
        )

        GemCreationSheet({ showNewGemSheet = it }, showNewGemSheet)

        DiscoveryMapWithActions(
            params = DiscoveryMapParams(
                gemRequest = gemRequest,
                requestedGem = requestedGemWithRating(gemRequest.gem, ratedGem),
                userLatLng = userLatLng,
                cameraPositionState = cameraPositionState,
                nearestGems = nearestGemsState.copy(
                    data = nearestGemsState.data.filter { it.score >= gemScoreThreshold }
                ),
                favoriteGemState = favoriteGemState,
                addedGemState = addedGemState,
                onSelectedGemChange = { selectedGem = it },
                onGemSheetVisibilityChange = { showGemInfoSheet = it },
                onMapLoaded = { isMapLoaded = true },
            ),
            onShowNewGemSheet = { showNewGemSheet = true },
            onUpdateGemScoreThreshold = { gemScoreThreshold = it },
        )

        DiscoveryLoadingScreen(visible = !isMapLoaded)
    }
}

/**
 * What the discovery map shows and how it reports back to the screen.
 * Holds Compose state ([CameraPositionState]) and callbacks, so it is [Stable], not immutable.
 */
@Stable
private data class DiscoveryMapParams(
    val gemRequest: GemRequest,
    val requestedGem: Gem?,
    val userLatLng: LatLng?,
    val cameraPositionState: CameraPositionState,
    val nearestGems: UiState<List<Gem>>,
    val favoriteGemState: UiState<List<Gem>>,
    val addedGemState: UiState<Gem?>,
    val onSelectedGemChange: (Gem) -> Unit,
    val onGemSheetVisibilityChange: (Boolean) -> Unit,
    val onMapLoaded: () -> Unit,
)

private fun requestedGemWithRating(requestedGem: Gem?, ratedGem: Gem?): Gem? {
    // The requested gem with its new Gem Score, if the user has just rated it.
    return requestedGem?.let { gem -> ratedGem?.takeIf { it.placesName == gem.placesName } ?: gem }
}

@Composable
private fun DiscoveryErrorToasts(viewModel: GemViewModel) {
    val favoriteActionError by viewModel.favoriteActionError.collectAsStateWithLifecycle()
    val actionError by viewModel.actionError.collectAsStateWithLifecycle()

    ErrorToast(favoriteActionError, viewModel::favoriteActionErrorShown, prefix = FAVORITES_ERROR_PREFIX)
    // A gem that couldn't be added, or a rating that couldn't be saved.
    ErrorToast(actionError, viewModel::actionErrorShown)
}

@Composable
private fun RefreshGemsOnStart(viewModel: GemViewModel) {
    LifecycleStartEffect(Unit) {
        viewModel.getFavoriteGems()
        viewModel.getGems()
        onStopOrDispose {  }
    }
}

@Composable
private fun DiscoveryMapWithActions(
    params: DiscoveryMapParams,
    onShowNewGemSheet: () -> Unit,
    onUpdateGemScoreThreshold: (Float) -> Unit,
) {
    Column (modifier = Modifier.fillMaxSize()) {
        DiscoveryGoogleMap(
            modifier = Modifier.fillMaxWidth().weight(1f),
            params = params,
        )
        DiscoveryActions(
            onShowNewGemSheet = onShowNewGemSheet,
            onUpdateGemScoreThreshold = onUpdateGemScoreThreshold,
            onCameraRecenter = {
                params.cameraPositionState.panTo(
                    params.userLatLng ?: PLACEHOLDER_COORDINATES,
                    CAMERA_INIT_ZOOM_FACTOR
                )
            }
        )
    }
}

@Composable
private fun DiscoveryGoogleMap(
    modifier: Modifier = Modifier,
    params: DiscoveryMapParams,
) {
    // The map: centers the camera on the requested gem, or else once on the user, and shows the user and the gems.

    // Has the camera already been auto-positioned (on the user, or on a requested gem)?
    // Starts true when we were opened for a specific gem, so the user's fix never
    // overrides it. rememberSaveable so rotation doesn't re-center the map.
    var hasCenteredCamera by rememberSaveable { mutableStateOf(params.gemRequest.gem != null) }

    GoogleMap (
        modifier = modifier,
        cameraPositionState = params.cameraPositionState,
        properties = rememberDiscoveryMapProperties(),
        uiSettings = MapUiSettings(
            zoomControlsEnabled = false
        ),
        onMapLoaded = params.onMapLoaded
    ) {

        // Reacts to the gem the screen was opened for (or its absence).
        LaunchedEffect(params.gemRequest) {
            val gem = params.gemRequest.gem
            params.onGemSheetVisibilityChange(gem != null)
            params.onSelectedGemChange(gem ?: PLACEHOLDER_SELECTED_GEM)
            if (gem != null) {
                // A requested gem takes priority: never auto-center on the user after this.
                hasCenteredCamera = true
                params.cameraPositionState.panTo(gem.coords, BUILDING_LEVEL_ZOOM)
            }
        }

        LaunchedEffect(params.addedGemState) {
            // No gem added yet: leave the sheet alone so a requested gem's sheet stays open.
            val gem = params.addedGemState.data
            if (gem != null) {
                params.onGemSheetVisibilityChange(true)
                params.onSelectedGemChange(gem)
                hasCenteredCamera = true
                params.cameraPositionState.panTo(gem.coords, BUILDING_LEVEL_ZOOM)
            }
        }

        // Reacts to the user's location.
        LaunchedEffect(params.userLatLng) {
            val userLatLng = params.userLatLng
            if (userLatLng != null && !hasCenteredCamera) {
                hasCenteredCamera = true
                params.cameraPositionState.panTo(userLatLng, CAMERA_INIT_ZOOM_FACTOR)
            }
        }

        params.userLatLng?.let { position ->
            Marker(
                state = rememberUpdatedMarkerState(position),
                title = "Your Location",
            )
        }

        GemMarkers(
            requestedGem = params.requestedGem,
            nearestGemsState = params.nearestGems,
            favoriteGemState = params.favoriteGemState,
            cameraPositionState = params.cameraPositionState,
            onSelectedGemChange = params.onSelectedGemChange,
            onGemSheetOpen = { params.onGemSheetVisibilityChange(true) },
        )
    }
}

@Composable
private fun rememberDiscoveryMapProperties(): MapProperties = remember {
    // Map style that hides points of interest and transit station labels, so the gems stand out.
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

@Composable
private fun DiscoveryGemInfoSheet(
    viewModel: GemViewModel,
    gem: Gem,
    showBottomSheet: Boolean,
    isFavorite: Boolean,
    onShowChange: (Boolean) -> Unit,
) {
    // The selected gem's info sheet: favorite, unfavorite and rate it through the view model.
    val photo by viewModel.gemPhoto.collectAsStateWithLifecycle()
    // Each time a gem's sheet opens, ask for its photo again: the link expires.
    LaunchedEffect(showBottomSheet, gem.placesName) {
        if (showBottomSheet) viewModel.loadGemPhoto(gem)
    }

    GemInfoSheetContent(
        gem = gem,
        photo = photo,
        onShowChange = {
            onShowChange(it)
            viewModel.getGems()
        },
        showBottomSheet = showBottomSheet,
        isFavorite = isFavorite,
        onFavoritesAdded = {viewModel.addFavoriteGem(it)},
        // The sheet already passes the bare place ID. No reload of the favorites afterwards: it could
        // answer before the removal and put the gem back.
        onFavoritesRemoved = { viewModel.deleteFavoriteGem(it) },
        onRatingSubmitted = { rating ->
            viewModel.updateGemRating(
                gemID = gem.placesName.removePrefix("places/"),
                newLocalRatingRequest = NewLocalRatingRequest(rating.toDouble()),
            )
        }
    )
}

@Composable
@GoogleMapComposable
private fun GemMarkers(
    requestedGem: Gem?,
    nearestGemsState: UiState<List<Gem>>,
    favoriteGemState: UiState<List<Gem>>,
    cameraPositionState: CameraPositionState,
    onSelectedGemChange: (Gem) -> Unit,
    onGemSheetOpen: () -> Unit,
) {
    // A marker for every nearby and favorite gem, and the gem the screen was opened for;
    // tapping one selects it, opens its sheet and pans the camera to it.

    // A failed load is shown once as a Toast, but the markers stay: each list keeps the gems it last
    // loaded, so one failing doesn't hide the other's gems.
    // The lists keep their error until they load again, so there is nothing to clear once it is shown.
    ErrorToast(nearestGemsState.errorMessage, onShown = {})
    ErrorToast(favoriteGemState.errorMessage, onShown = {})

    // One marker per gem: a favorite that is also nearby is the same gem (compare by placesName,
    // since the favorites list carries thumbnails and the map's gems don't).
    // The requested gem may be neither: the map only loads the gems around the user.
    val gems = (nearestGemsState.data + favoriteGemState.data + listOfNotNull(requestedGem))
        .distinctBy { it.placesName }
    gems.forEach { gem ->
        GemMarker(
            gem,
            onSelectedGemChange = { onSelectedGemChange(gem) },
            onGemSheetVisibilityChange = { onGemSheetOpen() },
            onCameraReposition = {
                cameraPositionState.animate(
                    update=CameraUpdateFactory.newLatLng(gem.coords),
                    durationMs= CAMERA_PAN_DURATION_MS
                )
            },
            isFavorite = favoriteGemState.data.any { it.placesName == gem.placesName }
        )
    }
}

@Composable
private fun DiscoveryLoadingScreen(visible: Boolean) {
    // Covers the screen (and swallows touches) until the map has loaded, then fades out.
    AnimatedVisibility(
        visible = visible,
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

private suspend fun CameraPositionState.panTo(target: LatLng, zoom: Float) {
    animate(
        update = CameraUpdateFactory.newLatLngZoom(target, zoom),
        durationMs = CAMERA_PAN_DURATION_MS
    )
}
