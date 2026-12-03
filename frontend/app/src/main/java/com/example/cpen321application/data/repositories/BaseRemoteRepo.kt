package com.example.cpen321application.data.repositories

import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.data.remote.error.APIErrorResponse
import com.google.gson.Gson
import com.google.gson.JsonParseException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.withContext
import okhttp3.ResponseBody
import retrofit2.Response
import java.io.IOException

/**
 * Calls the backend for the repositories and turns every outcome into a [Resource]: the mapped body on
 * success, and on failure the server's own message, or [Resource.NETWORK_ERROR_MESSAGE] /
 * [Resource.GENERIC_ERROR_MESSAGE].
 */
abstract class BaseRemoteRepo {

    /**
     * Runs [apiToBeCalled] on the IO dispatcher and maps a successful body with [mapper].
     * A body always needs a mapper; a call that answers without a body (e.g. 204) may pass none.
     */
    suspend fun <D, T> safeApiCall(mapper: Mapper<D, T>? = null, apiToBeCalled: suspend () -> Response<T>): Resource<Flow<D>> {
        return withContext(Dispatchers.IO) {
            callAndCatch(mapper, apiToBeCalled)
        }
    }

    /** The server's `{ message }`, or null if the error body is missing or isn't that JSON. */
    protected fun convertErrorBody(errorBody: ResponseBody?): APIErrorResponse? {
        return try {
            errorBody?.charStream()?.use { reader ->
                Gson().fromJson(reader, APIErrorResponse::class.java)
            }
        } catch (exception: JsonParseException) {
            null
        } catch (exception: IOException) {
            null
        }
    }

    protected suspend fun <D, T> callAndCatch(mapper: Mapper<D, T>?, apiToBeCalled: suspend () -> Response<T>): Resource<Flow<D>> {
        return try {
            makeApiCall(mapper, apiToBeCalled)
        } catch (e: IOException) {
            // No connection, a timeout, or the connection dropped.
            Resource.Error(Resource.NETWORK_ERROR_MESSAGE)
        } catch (e: JsonParseException) {
            // The body isn't the JSON the app expects.
            Resource.Error(Resource.GENERIC_ERROR_MESSAGE)
        } catch (e: NullPointerException) {
            // Gson fills a field the server left out with null even when Kotlin declares it non-null,
            // so the mapper fails on it: the response is unusable, not a crash.
            Resource.Error(Resource.GENERIC_ERROR_MESSAGE)
        }
    }

    protected open suspend fun <D, T> makeApiCall(mapper: Mapper<D, T>?, apiToBeCalled: suspend () -> Response<T>): Resource<Flow<D>> {
        val response = apiToBeCalled()
        if (!response.isSuccessful) {
            val message = convertErrorBody(response.errorBody())?.message
            return Resource.Error(message ?: Resource.GENERIC_ERROR_MESSAGE)
        }

        val body = response.body()
        val data = if (body != null) {
            MutableStateFlow(requireNotNull(mapper) { "A response with a body needs a mapper." }.toDomain(body))
        } else {
            null
        }
        return Resource.Success(data)
    }
}
