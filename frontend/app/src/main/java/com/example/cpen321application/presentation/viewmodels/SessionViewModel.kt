package com.example.cpen321application.presentation.viewmodels

import android.content.Context
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.exceptions.ClearCredentialException
import com.example.cpen321application.utils.auth.SessionEventBus
import com.example.cpen321application.utils.auth.TokenStore
import dagger.hilt.android.lifecycle.HiltViewModel
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject

/**
 * The user's session on this phone. Signing in is done by the sign-in screen; this signs out.
 */
@HiltViewModel
class SessionViewModel @Inject constructor(
    @param:ApplicationContext private val appContext: Context,
    private val tokenStore: TokenStore,
    private val sessionEventBus: SessionEventBus
) : BaseViewModel() {

    /**
     * Signs the user out. The server keeps no session (the login token is a JWT), so this happens on
     * the phone only, as when a login expires: the token is forgotten, so no request carries it any
     * more. Google's saved sign-in is cleared too, so the next sign-in asks which account to use
     * instead of signing the same one straight back in.
     *
     * @param onSignedOut called once done, to leave for the sign-in screen (`navigateToSignin`).
     */
    fun signOut(onSignedOut: () -> Unit) {
        tokenStore.clear()
        // A 401 from a request sent just before is not an expired session any more.
        sessionEventBus.clearPending()
        launch {
            try {
                CredentialManager.create(appContext).clearCredentialState(ClearCredentialStateRequest())
            } catch (e: ClearCredentialException) {
                // The user is signed out of Excavator either way; Google may just offer the same account first.
                Log.w(TAG, "Couldn't clear Google's saved sign-in", e)
            }
            onSignedOut()
        }
    }

    private companion object {
        const val TAG = "SessionViewModel"
    }
}
