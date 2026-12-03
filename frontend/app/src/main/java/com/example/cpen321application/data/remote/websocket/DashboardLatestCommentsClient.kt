package com.example.cpen321application.data.remote.websocket

import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.remote.websocket.models.CommentFeedEvent
import com.example.cpen321application.data.remote.websocket.models.SocketState
import com.example.cpen321application.di.LatestCommentsFeed
import com.example.cpen321application.di.WebSocketClient
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.utils.location.Coordinates
import com.google.gson.Gson
import com.google.gson.JsonObject
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import okhttp3.OkHttpClient
import okhttp3.Request
import javax.inject.Inject
import javax.inject.Singleton

/**
 * Live feed of comments posted on, and deleted from, any Gem near the user, from the server's
 * `/feed/comments` WebSocket. Works exactly like [DashboardLatestGemsClient]; see
 * [FeedSocket] for how connecting and subscribing work.
 */
@Singleton
class DashboardLatestCommentsClient @Inject constructor(
    @WebSocketClient client: OkHttpClient,
    @LatestCommentsFeed request: Request
) {
    private val gson = Gson()

    private val socket = FeedSocket(client, request, TAG, ::parseEvent)

    val state: StateFlow<SocketState> = socket.state
    val events: SharedFlow<CommentFeedEvent> = socket.events

    /** Opens the connection. Each call needs a matching [disconnect]. */
    fun connect() = socket.connect()

    /**
     * Subscribes to comments on Gems near a location, or moves the existing subscription.
     * Prefer [followLocation] for a moving user: the server allows one subscribe per second.
     *
     * @param radiusM metres, 1..50000; null uses the server default (5000).
     */
    fun subscribe(latitude: Double, longitude: Double, radiusM: Int? = null) =
        socket.subscribe(latitude, longitude, radiusM)

    /** Keeps the subscription centred on the user until cancelled. */
    suspend fun followLocation(coordinates: Flow<Coordinates>, radiusM: Int) =
        socket.followLocation(coordinates, radiusM)

    /** Ends one [connect]; the socket closes once every caller has disconnected. */
    fun disconnect() = socket.disconnect()

    private fun parseEvent(type: String?, message: JsonObject): CommentFeedEvent? = when (type) {
        "subscribed" -> message.toSubscribedArea().let {
            CommentFeedEvent.Subscribed(it.latitude, it.longitude, it.radius)
        }
        "comment.added" -> {
            val gem = gson.fromJson(message.get("gem"), GemDTO::class.java)
            val comment = gson.fromJson(message.get("comment"), Comment::class.java)
            if (gem.isComplete() && comment.isComplete()) CommentFeedEvent.CommentAdded(gem, comment) else null
        }
        "comment.deleted" -> {
            val gem = gson.fromJson(message.get("gem"), GemDTO::class.java)
            val commentId = message.get("commentId")?.asString
            if (gem.isComplete() && commentId != null) CommentFeedEvent.CommentDeleted(gem, commentId) else null
        }
        "error" -> CommentFeedEvent.Error(message.errorMessage())
        else -> null // unknown event type: ignore
    }

    // Gson ignores Kotlin nullability, so required fields can be null at runtime.
    @Suppress("SENSELESS_COMPARISON")
    private fun Comment?.isComplete(): Boolean = this != null && id != null && body != null

    private companion object {
        const val TAG = "DashboardLatestComments"
    }
}
