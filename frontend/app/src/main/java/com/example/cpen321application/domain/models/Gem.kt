package com.example.cpen321application.domain.models

import com.google.android.gms.maps.model.LatLng

data class Gem (
    // Other attributes to be added later
    val title: String,
    val coords: LatLng,
    val placesName: String,
    val score: Double,
    val localRating: Double,
    val numRatings: UInt,
    // A link to a small photo of the place, or null if there is none or it isn't loaded yet.
    // It expires after a while, so it is never stored. Not part of what identifies a gem: compare gems by placesName.
    val imageUrl: String? = null
)