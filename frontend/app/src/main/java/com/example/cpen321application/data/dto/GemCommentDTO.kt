package com.example.cpen321application.data.dto

import com.example.cpen321application.domain.models.Comment

/** One item of `GET /comments/newest`: a recent comment and the Gem it is on. */
data class GemCommentDTO(
    val gem: GemDTO,
    val comment: Comment
)
