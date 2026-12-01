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
import com.example.cpen321application.domain.usecases.comment.GetCommentsUseCase
import com.example.cpen321application.utils.location.LocationUtil
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.mapLatest
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject


@HiltViewModel
class CommentViewModel @Inject constructor(
    private val getCommentsUseCase: GetCommentsUseCase,
    private val addCommentUseCase: AddCommentUseCase,
    private val locationUtil: LocationUtil,
    private val latestCommentsClient: DashboardLatestCommentsClient,
    @param:InjectGemMapper private val gemMapper: Mapper<Gem, GemDTO>
) : BaseViewModel() {

    private val _commentState: MutableStateFlow<UiState<List<Comment>>> = MutableStateFlow(UiState(emptyList()))
    val commentState = _commentState.asStateFlow()

    private val _latestComments = MutableStateFlow<UiState<List<NearbyComment>>>(UiState(emptyList()))

    /**
     * Comments posted on any Gem near the user since this screen started watching, newest
     * first (at most [MAX_LATEST_COMMENTS]). Live: the comment feed only runs while
     * something collects this, so just collect it from a composable.
     * `errorMessage` is set while the feed is down.
     */
    val latestComments: StateFlow<UiState<List<NearbyComment>>> = _latestComments.asStateFlow()

    init {
        observeLatestComments()
    }


    fun getComments(gemID: String) {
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
                    _commentState.value = getErrorState(
                        result.message,
                        _commentState.value
                        )
                }
                else -> {
                    result.data?.collect { newComment ->
                        _commentState.value = _commentState.value.copy(
                            data = _commentState.value.data + newComment
                        )
                    }
                }
            }

        }
    }

    // ---------------------------------------------------------------------------------
    // Latest comments near the user
    // ---------------------------------------------------------------------------------

    // Runs the comment feed only while a composable observes [latestComments]. The grace
    // period keeps the socket open across brief gaps such as a configuration change.
    @OptIn(ExperimentalCoroutinesApi::class)
    private fun observeLatestComments() {
        viewModelScope.launch {
            _latestComments.subscriptionCount
                .map { it > 0 }
                // Delay only the "no observers" transition; a quick re-subscribe cancels it.
                .mapLatest { active -> if (!active) delay(STOP_TIMEOUT_MS); active }
                .distinctUntilChanged()
                .collectLatest { active -> if (active) runLatestComments() }
        }
    }

    // Suspends while the feed is live; cancelling it (no observers) closes the socket.
    private suspend fun runLatestComments() {
        latestCommentsClient.connect()
        try {
            coroutineScope {
                // Keep the server's subscription centred on the user. Without location
                // permission there is nothing to subscribe to; the feed starts again the
                // next time a composable observes it.
                launch {
                    latestCommentsClient.followLocation(
                        locationUtil.locationUpdates()
                            .catch { Log.w(TAG, "No location for latest comments", it) },
                        LIVE_RADIUS_M
                    )
                }
                launch {
                    latestCommentsClient.state.collect { onSocketState(it) }
                }
                launch {
                    latestCommentsClient.events.collect { onFeedEvent(it) }
                }
            }
        } finally {
            latestCommentsClient.disconnect()
        }
    }

    private fun onSocketState(state: SocketState) {
        when (state) {
            is SocketState.Failed -> {
                Log.w(TAG, "Latest comments feed failed", state.error)
                _latestComments.update { getErrorState(FEED_DOWN_MESSAGE, it) }
            }
            SocketState.Connected -> _latestComments.update { it.copy(errorMessage = null) }
            SocketState.Connecting, SocketState.Disconnected -> Unit
        }
    }

    private fun onFeedEvent(event: CommentFeedEvent) {
        when (event) {
            is CommentFeedEvent.CommentAdded -> {
                val gem = runCatching { gemMapper.toDomain(event.gem) }
                    .onFailure { Log.w(TAG, "Bad gem in latest comment", it) }
                    .getOrNull() ?: return
                val nearby = NearbyComment(gem, event.comment)

                _latestComments.update { current ->
                    if (current.data.any { it.sameCommentAs(nearby) }) current
                    else current.copy(
                        data = (listOf(nearby) + current.data).take(MAX_LATEST_COMMENTS)
                    )
                }
            }
            is CommentFeedEvent.Error -> Log.w(TAG, "Latest comments feed error: ${event.message}")
            is CommentFeedEvent.Subscribed -> Unit
        }
    }

    // A comment's ID is unique only within its Gem.
    private fun NearbyComment.sameCommentAs(other: NearbyComment): Boolean =
        gem.placesName == other.gem.placesName && comment.id == other.comment.id

    private companion object {
        const val TAG = "CommentViewModel"
        const val STOP_TIMEOUT_MS = 5_000L
        const val LIVE_RADIUS_M = 5_000      // matches the server default
        const val MAX_LATEST_COMMENTS = 50
        const val FEED_DOWN_MESSAGE = "Live comments are unavailable."
    }
}
