package com.example.cpen321application.domain.models

/** A comment just posted near the user, with the Gem it was posted on. */
data class NearbyComment(
    val gem: Gem,
    val comment: Comment
)
