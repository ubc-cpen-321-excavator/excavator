package com.example.cpen321application.data.remote.websocket

import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.remote.websocket.models.FeedEvent
import com.example.cpen321application.data.remote.websocket.models.SocketState
import com.example.cpen321application.di.LatestGemsFeed
import com.example.cpen321application.di.WebSocketClient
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
 * Live feed of Gems added near the user, from the server's `/feed` WebSocket.
 * See [FeedSocket] for how connecting and subscribing work.
 */
@Singleton
class DashboardLatestGemsClient @Inject constructor(
    @param:WebSocketClient client: OkHttpClient,
    @param:LatestGemsFeed request: Request
) {
    private val gson = Gson()

    private val socket = FeedSocket(client, request, TAG, ::parseEvent)

    val state: StateFlow<SocketState> = socket.state
    val events: SharedFlow<FeedEvent> = socket.events

    /** Opens the connection. Each call needs a matching [disconnect]. */
    fun connect() = socket.connect()

    /**
     * Subscribes to Gems near a location, or moves the existing subscription.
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

    private fun parseEvent(type: String?, message: JsonObject): FeedEvent? = when (type) {
        "subscribed" -> message.toSubscribedArea().let {
            FeedEvent.Subscribed(it.latitude, it.longitude, it.radius)
        }
        "gem.added" -> {
            val gem = gson.fromJson(message.get("gem"), GemDTO::class.java)
            if (gem.isComplete()) FeedEvent.GemAdded(gem) else null
        }
        "error" -> FeedEvent.Error(message.errorMessage())
        else -> null // unknown event type: ignore
    }

    private companion object {
        const val TAG = "DashboardLatestGems"
    }
}
