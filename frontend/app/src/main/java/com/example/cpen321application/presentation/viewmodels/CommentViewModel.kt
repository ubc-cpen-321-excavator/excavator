package com.example.cpen321application.presentation.viewmodels


import android.util.Log
import androidx.lifecycle.viewModelScope
import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.data.remote.websocket.DashboardLatestCommentsClient
import com.example.cpen321application.data.remote.websocket.models.CommentFeedEvent
import com.example.cpen321application.data.remote.websocket.models.SocketState
import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.di.InjectGemMapper
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.domain.models.NearbyComment
import com.example.cpen321application.domain.usecases.comment.AddCommentUseCase
import com.example.cpen321application.domain.usecases.comment.DeleteCommentUseCase
import com.example.cpen321application.domain.usecases.comment.GetCommentsUseCase
import com.example.cpen321application.domain.usecases.comment.GetNewestCommentsUseCase
import com.example.cpen321application.presentation.viewmodels.CommentViewModel.Companion.LIVE_RADIUS_M
import com.example.cpen321application.presentation.viewmodels.CommentViewModel.Companion.MAX_LATEST_COMMENTS
import com.example.cpen321application.utils.location.Coordinates
import com.example.cpen321application.utils.location.LocationUtil
import com.google.android.gms.maps.model.LatLng
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.mapLatest
import kotlinx.coroutines.flow.shareIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject


@HiltViewModel
class CommentViewModel @Inject constructor(
    private val getCommentsUseCase: GetCommentsUseCase,
    private val addCommentUseCase: AddCommentUseCase,
    private val deleteCommentUseCase: DeleteCommentUseCase,
    private val getNewestCommentsUseCase: GetNewestCommentsUseCase,
    private val locationUtil: LocationUtil,
    private val latestCommentsClient: DashboardLatestCommentsClient,
    @param:InjectGemMapper private val gemMapper: Mapper<Gem, GemDTO>
) : BaseViewModel() {

    private val _commentState: MutableStateFlow<UiState<List<Comment>>> = MutableStateFlow(UiState(emptyList()))

    /**
     * The comments of the Gem last passed to [getComments], newest first. Each has
     * `isCreator` (show a delete option only when true) and `dateAdded`. While collected, it
     * also follows the live comment feed, so other users' new and deleted comments on this
     * Gem show up without reloading (for Gems within [LIVE_RADIUS_M] of the user).
     */
    val commentState: StateFlow<UiState<List<Comment>>> = _commentState.asStateFlow()

    private val _latestComments = MutableStateFlow<UiState<List<NearbyComment>>>(UiState(emptyList()))

    /**
     * The newest comments on any Gem near the user, newest first (at most [MAX_LATEST_COMMENTS]),
     * for the dashboard. Loaded from `GET /comments/newest` when something starts collecting it,
     * then kept current by the live comment feed: new comments are added, deleted ones removed.
     * `errorMessage` is set if loading fails or while the feed is down.
     * Comments from the feed have `isCreator == null`; the dashboard doesn't use it.
     */
    val latestComments: StateFlow<UiState<List<NearbyComment>>> = _latestComments.asStateFlow()

    private val _deleteError = MutableStateFlow<String?>(null)

    // Why the last comment couldn't be posted, until the screen has shown it.
    private val _postError = MutableStateFlow<String?>(null)

    /** Why the last [deleteComment] failed (e.g. "Not your comment."), or null. See [clearDeleteError]. */
    val deleteError: StateFlow<String?> = _deleteError.asStateFlow()

    /** Why posting a comment failed; shown once, then [postErrorShown]. The list keeps its comments. */
    val postError: StateFlow<String?> = _postError.asStateFlow()

    // Place ID (without `places/`) of the Gem [commentState] holds, so feed events can be matched to it.
    @Volatile
    private var openGemId: String? = null

    init {
        observeLiveComments()
    }


    fun getComments(gemID: String) {
        if (gemID != openGemId) {
            openGemId = gemID
            // Don't show the previous Gem's comments while this one's load.
            _commentState.value = UiState(emptyList())
        }
        launch {
            when (val result = getCommentsUseCase(GetCommentsUseCase.Params(gemID))) {
                is Resource.Error -> {
                    _commentState.value = getErrorState(
                        result.message,
                        _commentState.value
                    )
                }
                else -> {
                    result.data?.collect {
                        _commentState.value = _commentState.value.copy(
                            data = it,
                            errorMessage = null
                        )
                    }
                }
            }
        }
    }

    fun addComment(gemID: String, commentBody: String) {
        launch {
            when (val result = addCommentUseCase(AddCommentUseCase.Params(gemID, commentBody))) {
                is Resource.Error -> {
                    _postError.value = result.message ?: "Something went wrong"
                }
                else -> {
                    result.data?.collect { newComment ->
                        // Newest first. The feed may have delivered it already, without
                        // isCreator: this copy, from the POST, replaces it.
                        _commentState.update { current ->
                            current.copy(data = listOf(newComment) + current.data.filter { it.id != newComment.id })
                        }
                    }
                }
            }

        }
    }

    /**
     * Deletes one of the user's own comments (one with `isCreator == true`). On success it is
     * removed from [commentState] and [latestComments]; other users are told by the server.
     * On failure, [deleteError] says why and nothing is removed.
     *
     * @param gemID the Gem's place ID, without `places/`, as for [getComments].
     */
    fun deleteComment(gemID: String, commentID: String) {
        launch {
            when (val result = deleteCommentUseCase(DeleteCommentUseCase.Params(gemID, commentID))) {
                is Resource.Error -> _deleteError.value = result.message ?: "Couldn't delete the comment."
                else -> {
                    _deleteError.value = null
                    removeComment("$PLACES_PREFIX$gemID", commentID)
                }
            }
        }
    }

    fun postErrorShown() {
        _postError.value = null
    }

    /** Call once [deleteError] has been shown. */
    fun clearDeleteError() {
        _deleteError.value = null
    }

    // ---------------------------------------------------------------------------------
    // Live comments
    // ---------------------------------------------------------------------------------

    // Runs the comment feed only while a composable observes [latestComments] or
    // [commentState]. The grace period keeps the socket open across brief gaps such as a
    // configuration change.
    @OptIn(ExperimentalCoroutinesApi::class)
    private fun observeLiveComments() {
        viewModelScope.launch {
            combine(_latestComments.subscriptionCount, _commentState.subscriptionCount) { latest, open ->
                latest + open > 0
            }
                // Delay only the "no observers" transition; a quick re-subscribe cancels it.
                .mapLatest { active -> if (!active) delay(STOP_TIMEOUT_MS); active }
                .distinctUntilChanged()
                .collectLatest { active -> if (active) runLiveComments() }
        }
    }

    // Suspends while the feed is live; cancelling it (no observers) closes the socket.
    private suspend fun runLiveComments() {
        latestCommentsClient.connect()
        try {
            coroutineScope {
                // One location stream for both the first load and the subscription. Without
                // location permission it ends, so nothing loads or subscribes; it starts
                // again the next time a composable observes the comments.
                val location = locationUtil.locationUpdates()
                    .catch { Log.w(TAG, "No location for latest comments", it) }
                    .shareIn(this, SharingStarted.WhileSubscribed(), replay = 1)

                launch { latestCommentsClient.followLocation(location, LIVE_RADIUS_M) }
                launch { latestCommentsClient.state.collect { onSocketState(it) } }
                launch { latestCommentsClient.events.collect { onFeedEvent(it) } }
                // The HTTP snapshot, around the first fix. Feed events that arrive first are kept.
                launch { loadLatestComments(location.first()) }
                awaitCancellation()
            }
        } finally {
            latestCommentsClient.disconnect()
        }
    }

    private suspend fun loadLatestComments(at: Coordinates) {
        val params = GetNewestCommentsUseCase.Params(
            coordinates = LatLng(at.latitude, at.longitude),
            radiusM = LIVE_RADIUS_M,
            limit = MAX_LATEST_COMMENTS
        )
        when (val result = getNewestCommentsUseCase(params)) {
            is Resource.Error -> _latestComments.update { getErrorState(result.message, it) }
            else -> result.data?.collect { snapshot ->
                _latestComments.update { current ->
                    // Anything already in the list came from the feed, so is newer than the snapshot.
                    val live = current.data.filter { item -> snapshot.none { it.sameCommentAs(item) } }
                    current.copy(data = (live + snapshot).take(MAX_LATEST_COMMENTS), errorMessage = null)
                }
            }
        }
    }

    private fun onSocketState(state: SocketState) {
        when (state) {
            is SocketState.Failed -> {
                Log.w(TAG, "Latest comments feed failed", state.error)
                _latestComments.update { getErrorState(FEED_DOWN_MESSAGE, it) }
            }
            SocketState.Connected -> _latestComments.update {
                if (it.errorMessage == FEED_DOWN_MESSAGE) it.copy(errorMessage = null) else it
            }
            SocketState.Connecting, SocketState.Disconnected -> Unit
        }
    }

    private fun onFeedEvent(event: CommentFeedEvent) {
        when (event) {
            is CommentFeedEvent.CommentAdded -> onCommentAdded(event)
            is CommentFeedEvent.CommentDeleted -> removeComment(event.gem.name, event.commentId)
            is CommentFeedEvent.Error -> Log.w(TAG, "Latest comments feed error: ${event.message}")
            is CommentFeedEvent.Subscribed -> Unit
        }
    }

    private fun onCommentAdded(event: CommentFeedEvent.CommentAdded) {
        val gem = runCatching { gemMapper.toDomain(event.gem) }
            .onFailure { Log.w(TAG, "Bad gem in latest comment", it) }
            .getOrNull() ?: return
        val nearby = NearbyComment(gem, event.comment)

        _latestComments.update { current ->
            if (current.data.any { it.sameCommentAs(nearby) }) current
            else current.copy(data = (listOf(nearby) + current.data).take(MAX_LATEST_COMMENTS))
        }

        // Also onto the open Gem's list, unless it's already there (e.g. the user's own, from the POST).
        if (event.gem.name == openGemName()) {
            _commentState.update { current ->
                if (current.data.any { it.id == event.comment.id }) current
                else current.copy(data = listOf(event.comment) + current.data)
            }
        }
    }

    // Removes a comment from both lists. gemName is the full `places/<place ID>`.
    private fun removeComment(gemName: String, commentID: String) {
        _latestComments.update { current ->
            current.copy(data = current.data.filterNot { it.gem.placesName == gemName && it.comment.id == commentID })
        }
        if (gemName == openGemName()) {
            _commentState.update { current -> current.copy(data = current.data.filterNot { it.id == commentID }) }
        }
    }

    private fun openGemName(): String? = openGemId?.let { "$PLACES_PREFIX$it" }

    // A comment's ID is unique only within its Gem.
    private fun NearbyComment.sameCommentAs(other: NearbyComment): Boolean =
        gem.placesName == other.gem.placesName && comment.id == other.comment.id

    private companion object {
        const val TAG = "CommentViewModel"
        const val PLACES_PREFIX = "places/"
        const val STOP_TIMEOUT_MS = 5_000L
        const val LIVE_RADIUS_M = 5_000      // matches the server default
        const val MAX_LATEST_COMMENTS = 10   // server's COMMENT_LIST_MAX
        const val FEED_DOWN_MESSAGE = "Live comments are unavailable."
    }
}
