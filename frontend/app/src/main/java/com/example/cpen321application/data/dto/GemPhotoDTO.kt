package com.example.cpen321application.data.dto

/** The body of `GET /gem/{pk}/photo`: a short-lived Google link to the photo, or null if the place has none. */
data class GemPhotoDTO(val imageUrl: String?)
