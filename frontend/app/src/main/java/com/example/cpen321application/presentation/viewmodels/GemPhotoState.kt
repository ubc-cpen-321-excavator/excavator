package com.example.cpen321application.presentation.viewmodels

/**
 * The photo shown on a gem's info sheet.
 *
 * @param placesName the gem it is for, so a sheet never shows the previous gem's photo.
 * @param imageUrl a short-lived link to the photo, or null if the gem has none or it couldn't be loaded.
 * @param isLoading true until the link has been asked for.
 */
data class GemPhotoState(
    val placesName: String? = null,
    val imageUrl: String? = null,
    val isLoading: Boolean = false
)
