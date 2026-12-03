package com.example.cpen321application.presentation.viewmodels

import android.util.Log
import androidx.lifecycle.viewModelScope
import com.example.cpen321application.data.dto.GemCandidate
import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.data.remote.NewLocalRatingRequest
import com.example.cpen321application.data.remote.websocket.DashboardLatestGemsClient
import com.example.cpen321application.data.remote.websocket.models.FeedEvent
import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.di.InjectGemMapper
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.domain.usecases.gem.AddGemUseCase
import com.example.cpen321application.domain.usecases.gem.GetGemCandidatesUseCase
import com.example.cpen321application.domain.usecases.gem.GetGemPhotoUseCase
import com.example.cpen321application.domain.usecases.gem.GetNearestGemsUseCase
import com.example.cpen321application.domain.usecases.gem.GetNewestGemsUseCase
import com.example.cpen321application.domain.usecases.gem.GemUseCases
import com.example.cpen321application.domain.usecases.gem.favorites.AddFavoriteGemUseCase
import com.example.cpen321application.domain.usecases.gem.favorites.DeleteFavoriteGemUseCase
import com.example.cpen321application.domain.usecases.gem.favorites.FavoriteGemUseCases
import com.example.cpen321application.domain.usecases.gem.favorites.GetFavoriteGemsUseCase
import com.example.cpen321application.domain.usecases.gem.ratings.UpdateGemRatingUseCase
import com.example.cpen321application.utils.location.Coordinates
import com.example.cpen321application.utils.location.LocationUtil
import com.example.cpen321application.utils.permissions.LocationAccess
import com.google.android.gms.maps.model.LatLng
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.mapLatest
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject


@HiltViewModel
class GemViewModel @Inject constructor(
    private val locationUtil: LocationUtil,
    gemUseCases: GemUseCases,
    favoriteGemUseCases: FavoriteGemUseCases,
    private val updateGemRatingUseCase: UpdateGemRatingUseCase,
    private val latestGemsClient: DashboardLatestGemsClient,
    @param:InjectGemMapper private val mapper: Mapper<Gem, GemDTO>
) : BaseViewModel() {

    private val getNearestGemsUseCase = gemUseCases.getNearestGems
    private val getNewestGemsUseCase = gemUseCases.getNewestGems
    private val addGemUseCase = gemUseCases.addGem
    private val getGemCandidatesUseCase = gemUseCases.getGemCandidates
    private val getGemPhotoUseCase = gemUseCases.getGemPhoto

    private val getFavoriteGemsUseCase = favoriteGemUseCases.getFavoriteGems
    private val addFavoriteGemUseCase = favoriteGemUseCases.addFavoriteGem
    private val deleteFavoriteGemUseCase = favoriteGemUseCases.deleteFavoriteGem

    private val _uiState = MutableStateFlow<UiState<List<Gem>>>(UiState(emptyList()))

    private val _gemCandidates = MutableStateFlow<UiState<List<GemCandidate>>>(UiState(emptyList()))

    private val _favoriteGems = MutableStateFlow<UiState<List<Gem>>>(UiState(emptyList()))

    private val _newestGems = MutableStateFlow<UiState<List<Gem>>>(UiState(emptyList()))

    // True once the first HTTP load of the newest gems has landed. Live updates wait for it.
    private val _newestLoaded = MutableStateFlow(false)

    private val _latestRating = MutableStateFlow<UiState<Double>>(UiState(0.0))

    private val _addedGem = MutableStateFlow<UiState<Gem?>>(UiState(null))

    private val _gemPhoto = MutableStateFlow(GemPhotoState())

    // Why the last add or removal of a favorite failed, until the screen has shown it.
    // Kept apart from favoriteGems, whose error means the list itself couldn't load.
    private val _favoriteActionError = MutableStateFlow<String?>(null)

    // Why the last add of a gem or rating failed, until the screen has shown it.
    private val _actionError = MutableStateFlow<String?>(null)

    // The gem as the server returned it after the user's last rating, with its new Gem Score.
    private val _ratedGem = MutableStateFlow<Gem?>(null)

    val uiStateCollection = _uiState.asStateFlow()
    val gemCandidate = _gemCandidates.asStateFlow()
    val favoriteGems = _favoriteGems.asStateFlow()
    val newestGems = _newestGems.asStateFlow()

    val latestRating = _latestRating.asStateFlow()

    val addedGem = _addedGem.asStateFlow()

    /** The photo for the open gem info sheet; see [loadGemPhoto]. */
    val gemPhoto = _gemPhoto.asStateFlow()

    /** Why adding or removing a favorite failed; the screen shows it once, then calls [favoriteActionErrorShown]. */
    val favoriteActionError = _favoriteActionError.asStateFlow()

    /** Why adding a gem or saving a rating failed; the screen shows it once, then calls [actionErrorShown]. */
    val actionError = _actionError.asStateFlow()

    /** The gem the user last rated, with the Gem Score the server recomputed; null until they rate one. */
    val ratedGem = _ratedGem.asStateFlow()

    private val _access = MutableStateFlow(locationUtil.currentAccess())

    @OptIn(ExperimentalCoroutinesApi::class)
    val coordinates: StateFlow<Coordinates?> = _access
        // Restarts the stream when access changes, e.g. APPROXIMATE -> PRECISE after
        // the user accepts the upgrade prompt, so the better priority takes effect.
        .flatMapLatest { trackingFlow(it) }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS),
            initialValue = null
        )

    init {
        getGems()
        getNewestGems()
        observeLiveUpdates()
    }

    // TODO: Make this play a bigger role in the gem viewmodel
    fun onEvent(event: GemEvent) {
        when (event) {
            is GemEvent.AddGem -> addGem(event.title, event.coords)
        }
    }

    /**
     * Loads the gems nearest to the user, using their first real fix.
     *
     * Reading `coordinates.value` here would not work: at init it is always null (the
     * stream only runs while something collects it), so the lookup would be silently
     * skipped. Instead we suspend until the first non-null fix arrives.
     *
     * Collecting here also keeps the location stream alive until that fix, which is
     * what lets this work even if the permission result arrives after the ViewModel
     * is created. `first()` then cancels the collection, so the stream can shut down
     * when no UI is watching.
     */
     fun getGems() {
        launch {
            val firstFix = coordinates.filterNotNull().first()
            val coords = LatLng(firstFix.latitude, firstFix.longitude)

            when (val result = getNearestGemsUseCase(GetNearestGemsUseCase.Params(coords))) {
                is Resource.Error -> {
                    _uiState.value = getErrorState(result.message,_uiState.value)
                }
                else -> {
                    result.data?.collect {
                        _uiState.value = _uiState.value.copy(
                            data = it,
                            errorMessage = null
                        )
                    }
                }
            }
        }
    }

    fun getGemCandidates(filters: String? = null) {
        launch {
            val firstFix = coordinates.filterNotNull().first()
            val coords = LatLng(firstFix.latitude,firstFix.longitude)

            when (val result = getGemCandidatesUseCase(GetGemCandidatesUseCase.Params(coords,filters))) {
                is Resource.Error -> {
                    _gemCandidates.value = getErrorState(
                        result.message,
                        _gemCandidates.value
                        )
                }
                else -> {
                    result.data?.collect {
                        _gemCandidates.value = _gemCandidates.value.copy(
                            data = it,
                            errorMessage = null
                        )
                    }
                }
            }
        }
    }

    fun addGem(title: String, coords: LatLng) {
        launch {
            when(val result = addGemUseCase(AddGemUseCase.Params(title,coords))) {
                is Resource.Error -> {
                    _actionError.value = result.message ?: DEFAULT_ERROR_MESSAGE
                }
                else -> {
                    result.data?.collect { newGem ->
                        _addedGem.value = _addedGem.value.copy(
                            data = newGem,
                            errorMessage = null
                        )
                        _uiState.value = _uiState.value.copy(
                            data = _uiState.value.data + newGem,
                            errorMessage = null
                        )
                    }
                }
            }
        }
    }

    /** Loads the newest gems over HTTP. Live updates are layered on top once this lands. */
    fun getNewestGems() {
        launch {
            val firstFix = coordinates.filterNotNull().first()
            val coords = LatLng(firstFix.latitude,firstFix.longitude)

            when (val result = getNewestGemsUseCase(GetNewestGemsUseCase.Params(
                coordinates = coords
            ))) {
                is Resource.Error -> {
                    _newestGems.value = getErrorState(
                        result.message,
                        _newestGems.value
                    )
                }

                else -> {
                    result.data?.collect { newestGems ->
                        _newestGems.value = _newestGems.value.copy(
                            data = newestGems,
                            errorMessage = null
                        )
                        _newestLoaded.value = true
                    }
                }
            }
        }
    }

    fun getFavoriteGems() {

        launch {
            when (val result = getFavoriteGemsUseCase(Unit)) {
                is Resource.Error -> {
                    _favoriteGems.value = getErrorState(
                        result.message,
                        _favoriteGems.value
                    )
                }

                else -> {
                    result.data?.collect { favoriteGems ->
                        _favoriteGems.value = _favoriteGems.value.copy(
                            data = favoriteGems,
                            errorMessage = null
                        )
                    }
                }
            }
        }
    }

    fun addFavoriteGem(gemID: String) {
        launch {
            when (val result = addFavoriteGemUseCase(
                AddFavoriteGemUseCase.Params(gemID)
            )) {
                is Resource.Error -> {
                    _favoriteActionError.value = result.message ?: DEFAULT_ERROR_MESSAGE
                }

                else -> {
                    result.data?.collect { newFavoriteGem ->
                        _favoriteGems.value = _favoriteGems.value.copy(
                            // The server answers 200 with the gem if it already was a favorite: don't list it twice.
                            data = _favoriteGems.value.data.filterNot { it.sameGemAs(newFavoriteGem) } + newFavoriteGem,
                            errorMessage = null
                        )
                        // The server sends it without a thumbnail.
                        fillThumbnail(newFavoriteGem, _favoriteGems)
                    }
                }
            }
        }
    }

    fun deleteFavoriteGem(placesID: String) {
        launch {
            when (val result = deleteFavoriteGemUseCase(DeleteFavoriteGemUseCase.Params(placesID))) {
                is Resource.Error -> {
                    _favoriteActionError.value = result.message ?: DEFAULT_ERROR_MESSAGE
                }
                else -> {
                    _favoriteGems.value = _favoriteGems.value.copy(
                        data = _favoriteGems.value.data.filterNot {
                            it.placesName.removePrefix("places/") == placesID
                        }
                    )
                }
            }

        }
    }

    fun actionErrorShown() {
        _actionError.value = null
    }

    fun favoriteActionErrorShown() {
        _favoriteActionError.value = null
    }

    /**
     * Loads the large photo of [gem] for its info sheet into [gemPhoto]. While it loads, [gemPhoto] is
     * for [gem] with `isLoading`; if the gem has no photo or loading fails, its `imageUrl` is null.
     */
    fun loadGemPhoto(gem: Gem) {
        val placesName = gem.placesName
        _gemPhoto.value = GemPhotoState(placesName = placesName, isLoading = true)
        launch {
            val imageUrl = photoLink(placesName, SHEET_PHOTO_WIDTH_PX)
            // Another gem's sheet may have opened meanwhile.
            _gemPhoto.update { if (it.placesName == placesName) GemPhotoState(placesName, imageUrl) else it }
        }
    }

    // A link to a photo of the gem, or null if it has none or getting it failed.
    private suspend fun photoLink(placesName: String, widthPx: Int): String? =
        when (val result = getGemPhotoUseCase(GetGemPhotoUseCase.Params(placesName, widthPx))) {
            is Resource.Error -> {
                Log.w(TAG, "Couldn't get the photo of $placesName: ${result.message}")
                null
            }
            else -> result.data?.first()
        }

    // Gives a gem the server sent without a thumbnail (a live update, a just-added favorite) one,
    // in [list], once it arrives. Leaves the list as it is if the gem has no photo.
    private fun fillThumbnail(gem: Gem, list: MutableStateFlow<UiState<List<Gem>>>) {
        if (gem.imageUrl != null) return
        launch {
            val imageUrl = photoLink(gem.placesName, THUMBNAIL_WIDTH_PX)
            if (imageUrl != null) {
                list.update { state ->
                    state.copy(data = state.data.map {
                        if (it.sameGemAs(gem) && it.imageUrl == null) it.copy(imageUrl = imageUrl) else it
                    })
                }
            }
        }
    }

    fun updateGemRating(gemID: String, newLocalRatingRequest: NewLocalRatingRequest) {
        launch {
            when (val result = updateGemRatingUseCase(UpdateGemRatingUseCase.Params(
                    pk = gemID,
                    gemRatingRequest = newLocalRatingRequest)
            )) {
                is Resource.Error -> {
                    _actionError.value = result.message ?: DEFAULT_ERROR_MESSAGE
                }

                else -> {
                    result.data?.collect { newGemRating ->
                        _latestRating.value = _latestRating.value.copy(
                            data = newGemRating.stars,
                            errorMessage = null
                        )

                        // The new Gem Score, everywhere this view model shows the gem.
                        val ratedGem = newGemRating.gem
                        _ratedGem.value = ratedGem
                        _uiState.update { it.copy(errorMessage = null, data = it.data.withUpdated(ratedGem)) }
                        _newestGems.update { it.copy(data = it.data.withUpdated(ratedGem)) }
                        _favoriteGems.update { it.copy(data = it.data.withUpdated(ratedGem)) }
                    }
                }
            }
        }
    }

    // ---------------------------------------------------------------------------------
    // Live updates
    // ---------------------------------------------------------------------------------

    // Runs the live feed only while a composable observes [newestGems]. The grace period
    // keeps the socket open across brief gaps such as a configuration change.
    @OptIn(ExperimentalCoroutinesApi::class)
    private fun observeLiveUpdates() {
        viewModelScope.launch {
            _newestGems.subscriptionCount
                .map { it > 0 }
                // Delay only the "no observers" transition; a quick re-subscribe cancels it.
                .mapLatest { active -> if (!active) delay(STOP_TIMEOUT_MS); active }
                .distinctUntilChanged()
                .collectLatest { active -> if (active) runLiveUpdates() }
        }
    }

    // Suspends while the feed is live; cancelling it (no observers) closes the socket.
    private suspend fun runLiveUpdates() {
        _newestLoaded.first { it } // HTTP snapshot first, then live updates on top

        latestGemsClient.connect()
        try {
            coroutineScope {
                // Keep the server's subscription centred on the user.
                launch {
                    latestGemsClient.followLocation(coordinates.filterNotNull(), LIVE_RADIUS_M)
                }
                // Fold incoming gems into the list.
                launch {
                    latestGemsClient.events.collect { onFeedEvent(it) }
                }
            }
        } finally {
            latestGemsClient.disconnect()
        }
    }

    private fun onFeedEvent(event: FeedEvent) {
        when (event) {
            is FeedEvent.GemAdded -> {
                val gem = runCatching { mapper.toDomain(event.gem) }
                    .onFailure { Log.w(TAG, "Bad gem in live update", it) }
                    .getOrNull() ?: return

                _newestGems.update { current ->
                    if (current.data.any { it.sameGemAs(gem) }) current
                    else current.copy(
                        data = (listOf(gem) + current.data).take(MAX_NEWEST_GEMS)
                    )
                }
                // Live updates carry no thumbnail.
                fillThumbnail(gem, _newestGems)
            }
            is FeedEvent.Error -> Log.w(TAG, "Live feed error: ${event.message}")
            is FeedEvent.Subscribed -> Unit
        }
    }

    // placesName is the gem's primary key.
    private fun Gem.sameGemAs(other: Gem): Boolean = placesName == other.placesName

    // Replaces the gem with [updated], keeping its thumbnail: the rating response carries none.
    private fun List<Gem>.withUpdated(updated: Gem): List<Gem> =
        map { if (it.sameGemAs(updated)) updated.copy(imageUrl = updated.imageUrl ?: it.imageUrl) else it }

    // ---------------------------------------------------------------------------------
    // Errors and location
    // ---------------------------------------------------------------------------------

    /** Call this from the permission callback. Safe to call repeatedly. */
    fun onLocationAccess(newAccess: LocationAccess) {
        _access.value = newAccess
    }

    private fun trackingFlow(access: LocationAccess): Flow<Coordinates?> =
        if (access == LocationAccess.DENIED) {
            flowOf(null)
        } else {
            locationUtil.locationUpdates()
                .map<Coordinates, Coordinates?> { it }
                .catch { error ->
                    // E.g. permission revoked mid-stream. Surface "no location" instead of crashing.
                    Log.w(TAG, "Location updates failed", error)
                    emit(null)
                }
        }

    private companion object {
        const val TAG = "GemViewModel"
        const val STOP_TIMEOUT_MS = 5_000L
        const val LIVE_RADIUS_M = 5_000      // matches the server default
        const val MAX_NEWEST_GEMS = 50
        const val THUMBNAIL_WIDTH_PX = 400     // the server's width for list thumbnails
        const val SHEET_PHOTO_WIDTH_PX = 800   // the server's default photo width
        const val DEFAULT_ERROR_MESSAGE = "Something went wrong"
    }
}

sealed class GemEvent {
    data class AddGem(val title: String, val coords: LatLng, val placesName: String) : GemEvent()
}

