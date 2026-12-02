package com.example.cpen321application.data.remote.websocket.models

import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.domain.models.Comment

sealed interface SocketState {
    data object Disconnected : SocketState
    data object Connecting : SocketState
    data object Connected : SocketState
    data class Failed(val error: Throwable, val httpCode: Int? = null) : SocketState
}

/** Events the Gem feed (`/feed`) can send. */
sealed interface FeedEvent {
    data class Subscribed(val latitude: Double, val longitude: Double, val radius: Int) : FeedEvent
    data class GemAdded(val gem: GemDTO) : FeedEvent
    data class Error(val message: String) : FeedEvent
}

/** Events the comment feed (`/feed/comments`) can send. */
sealed interface CommentFeedEvent {
    data class Subscribed(val latitude: Double, val longitude: Double, val radius: Int) : CommentFeedEvent
    /** [comment] was just posted on [gem], which is within the subscribed area. */
    data class CommentAdded(val gem: GemDTO, val comment: Comment) : CommentFeedEvent
    /** The comment [commentId] on [gem] was deleted by its author. */
    data class CommentDeleted(val gem: GemDTO, val commentId: String) : CommentFeedEvent
    data class Error(val message: String) : CommentFeedEvent
}

/** The latest requested subscription, remembered so it can be re-sent after a reconnect. */
data class FeedSubscription(val latitude: Double, val longitude: Double, val radius: Int?)
