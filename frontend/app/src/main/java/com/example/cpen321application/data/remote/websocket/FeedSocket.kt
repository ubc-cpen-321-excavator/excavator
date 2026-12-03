package com.example.cpen321application.data.remote.websocket

import android.location.Location
import android.util.Log
import com.example.cpen321application.data.remote.websocket.FeedSocket.Companion.MIN_MOVE_M
import com.example.cpen321application.data.remote.websocket.models.FeedSubscription
import com.example.cpen321application.data.remote.websocket.models.SocketState
import com.example.cpen321application.utils.location.Coordinates
import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParseException
import com.google.gson.JsonParser
import com.google.gson.annotations.SerializedName
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.distinctUntilChanged
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener

/** What we send. Gson omits a null radius, so the server uses its 5000 m default. */
private data class SubscribeMessage(
    @SerializedName("latitude") val latitude: Double,
    @SerializedName("longitude") val longitude: Double,
    @SerializedName("radius") val radius: Int? = null,
    @SerializedName("type") val type: String = "subscribe"
)

/**
 * One live-feed WebSocket: the connection, the user's subscription, the socket state and
 * the parsed events. Every feed on the server (`/feed`, `/feed/comments`) speaks the same
 * subscribe protocol and differs only in what it pushes, so each feed client wraps one of
 * these and supplies only its request and [parseEvent].
 *
 * Connections are counted: each [connect] needs a matching [disconnect], and the socket
 * closes only when the last user disconnects, so two screens sharing a singleton client
 * don't close it under each other.
 *
 * @param parseEvent turns a message's `type` and JSON into an event, or null to drop it.
 *   It may throw; a message that fails to parse is logged and dropped.
 */
internal class FeedSocket<E : Any>(
    private val client: OkHttpClient,
    private val request: Request,
    private val tag: String,
    private val parseEvent: (type: String?, message: JsonObject) -> E?
) {
    @Volatile
    private var webSocket: WebSocket? = null

    // How many callers have connected and not yet disconnected.
    private var users = 0

    // Re-sent on every open, since the server forgets it when the socket closes.
    @Volatile
    private var subscription: FeedSubscription? = null

    private val gson = Gson()

    private val _state = MutableStateFlow<SocketState>(SocketState.Disconnected)
    val state: StateFlow<SocketState> = _state.asStateFlow()

    private val _events = MutableSharedFlow<E>(
        extraBufferCapacity = 64,
        onBufferOverflow = BufferOverflow.DROP_OLDEST
    )
    val events: SharedFlow<E> = _events.asSharedFlow()

    /** Opens the connection, or reopens it after a failure. No-op if already connecting or connected. */
    @Synchronized
    fun connect() {
        users++
        if (webSocket != null) return
        _state.value = SocketState.Connecting
        webSocket = client.newWebSocket(request, listener)
    }

    /**
     * Subscribes to a location, or moves the existing subscription.
     * Safe to call before the socket is open: it is sent as soon as the connection opens.
     *
     * The server allows one subscribe per second per client and replies with an error
     * event beyond that; [followLocation] handles that for a moving user.
     *
     * @param radiusM metres, 1..50000; null uses the server default (5000).
     */
    fun subscribe(latitude: Double, longitude: Double, radiusM: Int? = null) {
        val sub = FeedSubscription(latitude, longitude, radiusM?.coerceIn(1, MAX_RADIUS_M))
        subscription = sub
        if (_state.value == SocketState.Connected) {
            webSocket?.let { sendSubscription(it, sub) }
        }
    }

    /**
     * Keeps the subscription centred on the user until cancelled. Re-subscribes only after
     * they move [MIN_MOVE_M], and at most once a second (the server's limit).
     *
     * @param coordinates the user's location as it changes.
     * @param radiusM metres, 1..50000.
     */
    suspend fun followLocation(coordinates: Flow<Coordinates>, radiusM: Int) {
        coordinates
            .distinctUntilChanged { old, new -> distanceM(old, new) < MIN_MOVE_M }
            .conflate()
            .collect { c ->
                subscribe(c.latitude, c.longitude, radiusM)
                delay(SUBSCRIBE_GAP_MS)
            }
    }

    /**
     * Ends one [connect]. When no caller is left, closes the connection and forgets the
     * subscription. Safe to call when not connected.
     */
    @Synchronized
    fun disconnect() {
        if (users > 0) users--
        if (users > 0) return
        subscription = null
        webSocket?.close(NORMAL_CLOSURE, "Client closing")
        webSocket = null
        _state.value = SocketState.Disconnected
    }

    private fun sendSubscription(ws: WebSocket, sub: FeedSubscription) {
        ws.send(gson.toJson(SubscribeMessage(sub.latitude, sub.longitude, sub.radius)))
    }

    // A message that isn't the JSON the feed sends is dropped. Gson reports each way it can be wrong
    // differently: not JSON, not an object, or a field of the wrong kind.
    private fun parse(text: String): E? = try {
        val message = JsonParser.parseString(text).asJsonObject
        parseEvent(message.get("type")?.asString, message)
    } catch (e: JsonParseException) {
        dropMessage(e)
    } catch (e: IllegalStateException) {
        dropMessage(e)
    } catch (e: UnsupportedOperationException) {
        dropMessage(e)
    } catch (e: ClassCastException) {
        dropMessage(e)
    } catch (e: NumberFormatException) {
        dropMessage(e)
    }

    private fun dropMessage(e: RuntimeException): E? {
        Log.w(tag, "Dropping unparseable feed message", e)
        return null
    }

    private val listener = object : WebSocketListener() {

        override fun onOpen(ws: WebSocket, response: Response) {
            if (ws !== webSocket) return
            _state.value = SocketState.Connected
            subscription?.let { sendSubscription(ws, it) } // restore after reconnect
        }

        override fun onMessage(ws: WebSocket, text: String) {
            parse(text)?.let { _events.tryEmit(it) }
        }

        override fun onClosing(ws: WebSocket, code: Int, reason: String) {
            ws.close(code, reason) // complete the closing handshake
        }

        override fun onClosed(ws: WebSocket, code: Int, reason: String) {
            if (clearIfCurrent(ws)) _state.value = SocketState.Disconnected
        }

        override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
            if (clearIfCurrent(ws)) _state.value = SocketState.Failed(t, response?.code)
        }
    }

    // Clears the stored socket only if [ws] is the current one; stale callbacks are ignored.
    @Synchronized
    private fun clearIfCurrent(ws: WebSocket): Boolean {
        if (ws !== webSocket) return false
        webSocket = null
        return true
    }

    private fun distanceM(a: Coordinates, b: Coordinates): Float {
        val out = FloatArray(1)
        Location.distanceBetween(a.latitude, a.longitude, b.latitude, b.longitude, out)
        return out[0]
    }

    private companion object {
        const val NORMAL_CLOSURE = 1000
        const val MAX_RADIUS_M = 50_000      // server's FEED_RADIUS_MAX_M
        const val MIN_MOVE_M = 100f          // re-subscribe only after moving this far
        const val SUBSCRIBE_GAP_MS = 1_000L  // server's minimum gap between subscribes
    }
}
