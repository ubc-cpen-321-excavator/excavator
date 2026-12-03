package com.example.cpen321application.data.remote.websocket

import com.example.cpen321application.data.dto.GemDTO
import com.google.gson.JsonObject

/*
 * Parsing shared by the feed clients: every feed answers a subscribe with `subscribed` and
 * reports bad messages with `error`, and both feeds carry Gems.
 */

/** The area a `subscribed` message confirms. */
internal data class SubscribedArea(val latitude: Double, val longitude: Double, val radius: Int)

/** Reads a `{ type: "subscribed", latitude, longitude, radius }` message. */
internal fun JsonObject.toSubscribedArea(): SubscribedArea = SubscribedArea(
    latitude = get("latitude").asDouble,
    longitude = get("longitude").asDouble,
    radius = get("radius").asInt
)

/** Reads the text of a `{ type: "error", message }` message. */
internal fun JsonObject.errorMessage(): String = get("message")?.asString ?: "Unknown error"

/** Gson ignores Kotlin nullability, so required fields can be null at runtime. */
@Suppress("SENSELESS_COMPARISON")
internal fun GemDTO?.isComplete(): Boolean =
    this != null && name != null && place != null && place.name != null
