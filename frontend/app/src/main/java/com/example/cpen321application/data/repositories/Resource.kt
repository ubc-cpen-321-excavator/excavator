package com.example.cpen321application.data.repositories

// Code taken from: https://www.geeksforgeeks.org/android/how-to-handle-api-responses-success-error-in-android/
/** The outcome of a backend call: its data, or the message to show the user. */
sealed class Resource<T>(
    val data: T? = null,
    val message: String? = null
) {

    class Success<T>(data: T?) : Resource<T>(data = data)

    class Error<T>(errorMessage: String) : Resource<T>(message = errorMessage)

    companion object {
        /** Shown when the server can't be reached. */
        const val NETWORK_ERROR_MESSAGE = "Please check your network connection"

        /** Shown when a call fails without a message from the server. */
        const val GENERIC_ERROR_MESSAGE = "Something went wrong"
    }
}
