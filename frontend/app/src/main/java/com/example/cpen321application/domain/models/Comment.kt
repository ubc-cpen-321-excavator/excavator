package com.example.cpen321application.domain.models

/**
 * A comment on a Gem.
 *
 * @property dateAdded when it was posted, ISO 8601 in UTC (e.g. `2026-12-01T18:39:00.000Z`);
 *   format it for display with java.time. Null only if the server sent none.
 * @property isCreator whether the signed-in user wrote it, so may delete it. Sent by the REST
 *   API only: null on comments from the live comment feed, which doesn't know who is listening.
 */
data class Comment(
    val id: String, val body: String,
    val author: String?, val authorName: String?,
    val dateAdded: String? = null,
    val isCreator: Boolean? = null
)
