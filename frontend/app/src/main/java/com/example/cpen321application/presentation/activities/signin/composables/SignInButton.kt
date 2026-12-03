package com.example.cpen321application.presentation.activities.signin.composables

import android.content.Context
import android.widget.Toast
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import com.example.cpen321application.R
import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.presentation.TestTags
import com.example.cpen321application.presentation.activities.NavDestination
import com.example.cpen321application.presentation.activities.navigateTo
import com.example.cpen321application.utils.auth.AuthAPIService
import com.example.cpen321application.utils.auth.AuthUtil
import com.example.cpen321application.utils.auth.GoogleSigninRequest
import com.example.cpen321application.utils.auth.SessionEventBus
import com.example.cpen321application.utils.auth.TokenStore
import kotlinx.coroutines.launch
import java.io.IOException

@Composable
fun SignInButton(
    modifier: Modifier = Modifier,
    authAPIService: AuthAPIService,
    tokenStore: TokenStore,
    sessionEventBus: SessionEventBus,
    onFinish: () -> Unit
) {

    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()

    val onClick: () -> Unit = {
        coroutineScope.launch {
            val authUtil = AuthUtil()
            authUtil.signIn(context)
            // If Google sign-in failed, AuthUtil has already said why.
            val idToken = authUtil.idToken
            val sessionId = if (idToken != null) requestSession(context, authAPIService, idToken) else null
            if (sessionId != null) {
                tokenStore.saveToken(sessionId)
                sessionEventBus.clearPending()
                navigateTo(context, NavDestination.DASHBOARD)
                onFinish()
            }
        }
    }

    Image(
        painter = painterResource(id = R.drawable.signin_pill),
        contentDescription = "Sign in with Google",
        modifier = Modifier
            .fillMaxSize()
            .testTag(TestTags.SIGN_IN_BUTTON)
            .clickable(enabled = true, onClick = onClick)
    )
}

/**
 * Exchanges a Google ID token for our server's login token. Tells the user with a Toast if that fails.
 *
 * @return the login token, or null if the server can't be reached or refuses the sign-in.
 */
private suspend fun requestSession(context: Context, authAPIService: AuthAPIService, idToken: String): String? {
    val sessionId = try {
        val response = authAPIService.googleSignin(GoogleSigninRequest(idToken))
        if (response.isSuccessful) response.body()?.sessionId else null
    } catch (e: IOException) {
        Toast.makeText(context, Resource.NETWORK_ERROR_MESSAGE, Toast.LENGTH_SHORT).show()
        return null
    }
    if (sessionId == null) {
        Toast.makeText(context, AuthUtil.SIGN_IN_FAILED_MESSAGE, Toast.LENGTH_SHORT).show()
    }
    return sessionId
}
