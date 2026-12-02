package com.example.cpen321application.data.remote

import com.example.cpen321application.data.dto.GemCommentDTO
import com.example.cpen321application.data.remote.Constants.Companion.COMMENT_DETAIL_ENDPOINT
import com.example.cpen321application.data.remote.Constants.Companion.COMMENT_ENDPOINT
import com.example.cpen321application.data.remote.Constants.Companion.NEWEST_COMMENTS_ENDPOINT
import com.example.cpen321application.domain.models.Comment
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query


interface CommentAPIService {

    /** A Gem's comments, newest first. */
    @GET(COMMENT_ENDPOINT)
    suspend fun getComments(
        @Path(value="pk",encoded = true) gemID: String
    ) : Response<List<Comment>>

    @POST(COMMENT_ENDPOINT)
    suspend fun postComment(
        @Path(value="pk",encoded = true) gemID: String,
        @Body body: CommentBody
    ) : Response<Comment>

    /** Deletes one of the signed-in user's own comments; 403 for anyone else's. */
    @DELETE(COMMENT_DETAIL_ENDPOINT)
    suspend fun deleteComment(
        @Path(value="pk",encoded = true) gemID: String,
        @Path(value="commentId") commentId: String
    ) : Response<Unit>

    /**
     * The newest comments on Gems near a point, newest first.
     * Null parameters are left out: no location means comments anywhere, and the
     * server defaults are radius 5000 m and limit 20.
     */
    @GET(NEWEST_COMMENTS_ENDPOINT)
    suspend fun getNewestComments(
        @Query("lat") latitude: Double?,
        @Query("lng") longitude: Double?,
        @Query("radius") radius: Int?,
        @Query("limit") limit: Int?
    ) : Response<List<GemCommentDTO>>

}

data class CommentBody(val body: String)
