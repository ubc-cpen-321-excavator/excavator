package e2e

import com.example.cpen321application.BuildConfig
import com.example.cpen321application.domain.usecases.gem.GetNewestGemsUseCase
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * A gem as the app shows it: [title] is its place's display name, else its name (see GemMapper).
 * [ratingCount] is how many users have rated it (0 if none).
 */
data class ApiGem(val name: String, val title: String, val ratingCount: Int = 0)

/** A comment as the server lists it: [dateAdded] is an ISO-8601 time, so it sorts as text. */
data class ApiComment(val body: String, val dateAdded: String)

/**
 * Calls the app's backend as the signed-in user. The tests only use it to set up and clean up data
 * around what they do through the UI, to pick the data a test needs, or to wait until the server has
 * saved what the UI sent. It checks a result in one place only: RateGemE2ETest.cancelSendsNothing,
 * since "nothing is sent" can't be seen on screen.
 */
class BackendClient(private val token: String) {

    private val base = URL(BuildConfig.API_BASE_URL)

    /**
     * The newest gems anywhere, newest first: GET /gem/newest without a location, with the app's
     * default limit. The Dashboard lists the newest gems near the user, so its first card is among them.
     */
    fun newestGems(): List<ApiGem> {
        val limit = GetNewestGemsUseCase.Params(coordinates = null).limit
        val query = limit?.let { "?limit=$it" }.orEmpty()
        val gems = JSONArray(request("GET", "/gem/newest$query", setOf(HttpURLConnection.HTTP_OK)))
        return (0 until gems.length()).map { toApiGem(gems.getJSONObject(it)) }
    }

    /** How many comments a gem has (GET /gem/:pk/comments). */
    fun commentCount(gemName: String): Int = comments(gemName).size

    /** A gem's comments, in the order the server lists them (GET /gem/:pk/comments). */
    fun comments(gemName: String): List<ApiComment> {
        val placeId = gemName.removePrefix("places/")
        val json = JSONArray(request("GET", "/gem/$placeId/comments", setOf(HttpURLConnection.HTTP_OK)))
        return (0 until json.length()).map {
            val comment = json.getJSONObject(it)
            ApiComment(body = comment.getString("body"), dateAdded = comment.optString("dateAdded"))
        }
    }

    /** Adds a comment to a gem as the signed-in user (POST /gem/:pk/comments). */
    fun addComment(gemName: String, body: String) {
        val placeId = gemName.removePrefix("places/")
        val json = JSONObject().put("body", body).toString()
        request("POST", "/gem/$placeId/comments", setOf(HttpURLConnection.HTTP_CREATED), json)
    }

    /** The name other users see on the signed-in user's comments (GET /user/me, displayName). */
    fun displayName(): String =
        JSONObject(request("GET", "/user/me", setOf(HttpURLConnection.HTTP_OK))).getString("displayName")

    /** The names of the signed-in user's favorite gems (GET /user/favorites). */
    fun favoriteNames(): Set<String> {
        val gems = JSONArray(request("GET", "/user/favorites", setOf(HttpURLConnection.HTTP_OK)))
        return (0 until gems.length()).map { gems.getJSONObject(it).getString("name") }.toSet()
    }

    /** Adds a gem to the user's favorites; does nothing if it already is one (POST /user/favorites). */
    fun addFavorite(gemName: String) {
        val json = JSONObject().put("gem", gemName).toString()
        request("POST", "/user/favorites", setOf(HttpURLConnection.HTTP_OK, HttpURLConnection.HTTP_CREATED), json)
    }

    /** The signed-in user's rating of the gem, or null if they haven't rated it (GET /gem/:pk/rating). */
    fun ownRating(gemName: String): Float? {
        val placeId = gemName.removePrefix("places/")
        val codes = setOf(HttpURLConnection.HTTP_OK, HttpURLConnection.HTTP_NOT_FOUND)
        val body = JSONObject(request("GET", "/gem/$placeId/rating", codes))
        return if (body.has("stars")) body.getDouble("stars").toFloat() else null
    }

    /**
     * Whether the server has a photo of the gem: GET /gem/:pk/photo gives a link (imageUrl) rather than null.
     * Used to know which of "photo" and "No photo" the app should show for it.
     */
    fun hasPhoto(gemName: String): Boolean {
        val placeId = gemName.removePrefix("places/")
        return !JSONObject(request("GET", "/gem/$placeId/photo", setOf(HttpURLConnection.HTTP_OK))).isNull("imageUrl")
    }

    /** Removes a gem from the user's favorites; does nothing if it is not one. */
    fun removeFavorite(gemName: String) {
        val placeId = gemName.removePrefix("places/")
        request(
            "DELETE",
            "/user/favorites/$placeId",
            setOf(HttpURLConnection.HTTP_OK, HttpURLConnection.HTTP_NO_CONTENT, HttpURLConnection.HTTP_NOT_FOUND),
        )
    }

    private fun toApiGem(json: JSONObject): ApiGem {
        val name = json.getString("name")
        val place = json.optJSONObject("place")
        val displayName = if (place == null || place.isNull("displayName")) null else place.optString("displayName")
        return ApiGem(name = name, title = displayName ?: name, ratingCount = json.optInt("ratingCount", 0))
    }

    private fun request(method: String, path: String, expected: Set<Int>, jsonBody: String? = null): String {
        // Resolved like the app's Retrofit paths: an absolute path replaces any path in the base URL.
        val connection = URL(base, path).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = method
            connection.connectTimeout = TIMEOUT_MS
            connection.readTimeout = TIMEOUT_MS
            connection.setRequestProperty("Authorization", "Bearer $token")
            connection.setRequestProperty("Accept", "application/json")
            if (jsonBody != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(jsonBody.toByteArray()) }
            }
            val code = connection.responseCode
            val failed = code >= HttpURLConnection.HTTP_BAD_REQUEST
            val stream = if (failed) connection.errorStream else connection.inputStream
            val body = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            check(code in expected) { "$method $path returned $code: $body" }
            return body
        } finally {
            connection.disconnect()
        }
    }

    private companion object {
        const val TIMEOUT_MS = 30_000
    }
}
