package com.example.cpen321application.presentation.viewmodels

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.utils.location.Coordinates
import com.example.cpen321application.utils.location.distanceTo
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * What every view model shares: launching work, and handling a call's [Resource] the same way everywhere,
 * so a failure always reaches the screen as a message (the server's own, or [Resource.GENERIC_ERROR_MESSAGE]).
 */
abstract class BaseViewModel : ViewModel() {

    /** @returns [uiState] with [errorMessage] (or the generic one) and the data it already had. */
    protected fun <T> getErrorState(errorMessage: String?, uiState: UiState<T>): UiState<T> {
        return uiState.copy(errorMessage = errorMessage ?: Resource.GENERIC_ERROR_MESSAGE)
    }

    protected fun <T> launch(block: suspend () -> T) {
        viewModelScope.launch {
            block()
        }
    }

    /**
     * Collects a successful [result]'s data into [onData], or passes [onError] the message to show:
     * the server's own, or [fallback].
     */
    protected suspend fun <D> handle(
        result: Resource<Flow<D>>,
        onError: (String) -> Unit,
        fallback: String = Resource.GENERIC_ERROR_MESSAGE,
        onData: suspend (D) -> Unit,
    ) {
        when (result) {
            is Resource.Error -> onError(result.message ?: fallback)
            is Resource.Success -> result.data?.collect { onData(it) }
        }
    }

    /** Like [handle], for a call that answers without a body (e.g. a delete): [onDone] runs on success. */
    protected fun <D> handleDone(
        result: Resource<Flow<D>>,
        onError: (String) -> Unit,
        fallback: String = Resource.GENERIC_ERROR_MESSAGE,
        onDone: () -> Unit,
    ) {
        when (result) {
            is Resource.Error -> onError(result.message ?: fallback)
            is Resource.Success -> onDone()
        }
    }

    /**
     * Loads [result] into [state]: its data with no error, or the error message with the data already shown.
     * [onLoaded] runs after each successful load.
     */
    protected suspend fun <T> loadInto(
        state: MutableStateFlow<UiState<T>>,
        result: Resource<Flow<T>>,
        onLoaded: () -> Unit = {},
    ) {
        handle(result, onError = { message -> state.update { getErrorState(message, it) } }) { data ->
            state.update { it.copy(data = data, errorMessage = null) }
            onLoaded()
        }
    }

    /** Whether the gem is near enough to [user] for the dashboard's lists. */
    protected fun Gem.isNear(user: Coordinates): Boolean =
        user.distanceTo(Coordinates(coords.latitude, coords.longitude)) <= DASHBOARD_RADIUS_M

    protected companion object {
        /** How far from the user the dashboard's gems and comments may be, in metres: walking distance. */
        const val DASHBOARD_RADIUS_M = 2_000

        /** The dashboard's lists are loaded again once the user has moved this far, in metres. */
        const val RELOAD_MOVE_M = 500f
    }
}
