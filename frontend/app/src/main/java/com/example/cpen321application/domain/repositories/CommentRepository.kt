package com.example.cpen321application.domain.repositories

import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.domain.models.NearbyComment
import com.google.android.gms.maps.model.LatLng
import kotlinx.coroutines.flow.Flow

interface CommentRepository {

    suspend fun getComments(gemID: String): Resource<Flow<List<Comment>>>

    // Do nothing with the returned new comment at the moment
    suspend fun addComment(gemID: String, newCommentBody: String) : Resource<Flow<Comment>>

    /** Deletes one of the signed-in user's own comments. */
    suspend fun deleteComment(gemID: String, commentID: String) : Resource<Flow<Unit>>

    /** The newest comments on Gems near [coords] (anywhere if null), newest first. */
    suspend fun getNewestComments(coords: LatLng?, radiusM: Int? = null, limit: Int? = null) : Resource<Flow<List<NearbyComment>>>

}