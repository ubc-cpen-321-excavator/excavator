package com.example.cpen321application.utils.auth

import android.content.Context
import android.util.Log
import android.widget.Toast
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.example.cpen321application.BuildConfig
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import kotlinx.coroutines.delay
import java.security.SecureRandom
import java.util.Base64
import kotlin.time.Duration.Companion.milliseconds


class AuthUtil {

    private val webClientId = BuildConfig.GOOGLE_CLIENT_ID
    val credentialRequest = generateCredentialRequest()

    var idToken : String? = null
        private set

    private fun generateSecureRandomNonce(byteLength: Int = 32): String {
        val randomBytes = ByteArray(byteLength)
        SecureRandom.getInstanceStrong().nextBytes(randomBytes)
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes)
    }

    private fun generateCredentialRequest() : GetCredentialRequest {

        val signInWithGoogleOption: GetSignInWithGoogleOption =  GetSignInWithGoogleOption
            .Builder(serverClientId = webClientId)
            .setNonce(generateSecureRandomNonce())
            .build()

        return GetCredentialRequest.Builder()
            .addCredentialOption(signInWithGoogleOption)
            .build()

    }

    /**
     * Asks Credential Manager for the user's Google account and keeps its ID token in [idToken].
     * On failure, tells the user why with a Toast and leaves [idToken] null.
     *
     * @return the failure, or null if signed in with Google.
     */
    suspend fun signIn(context: Context): Exception? {
        val credentialManager = CredentialManager.create(context)

        // Asking straight away on the first launch can fail with NoCredentialException before the
        // bottom sheet is ready.
        delay(FIRST_REQUEST_DELAY)

        return try {
            val credential = credentialManager.getCredential(request = credentialRequest, context = context).credential
            if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                idToken = GoogleIdTokenCredential.createFrom(credential.data).idToken
                null
            } else {
                fail(context, "Unexpected credential type: ${credential.type}", IllegalStateException(credential.type))
            }
        } catch (e: GetCredentialCancellationException) {
            Log.i(TAG, "Sign-in cancelled", e)
            Toast.makeText(context, "Sign-in cancelled", Toast.LENGTH_SHORT).show()
            e
        } catch (e: GoogleIdTokenParsingException) {
            fail(context, "Couldn't read the Google ID token", e)
        } catch (e: GetCredentialException) {
            // No account, a custom-credential issue, or any other Credential Manager failure.
            fail(context, "Couldn't get a credential (${e.type})", e)
        }
    }

    private fun fail(context: Context, detail: String, e: Exception): Exception {
        Log.e(TAG, "$SIGN_IN_FAILED_MESSAGE $detail", e)
        Toast.makeText(context, SIGN_IN_FAILED_MESSAGE, Toast.LENGTH_SHORT).show()
        return e
    }

    companion object {
        private const val TAG = "AuthUtil"

        /** Shown whenever signing in fails, with Google or with our server. */
        const val SIGN_IN_FAILED_MESSAGE = "Sign in failed!"

        private val FIRST_REQUEST_DELAY = 250.milliseconds
    }
}
