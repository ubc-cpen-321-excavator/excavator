package com.example.cpen321application.data.repositories

import com.example.cpen321application.data.dto.GemCommentDTO
import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.data.remote.CommentAPIService
import com.example.cpen321application.data.remote.CommentBody
import com.example.cpen321application.di.InjectCommentListMapper
import com.example.cpen321application.di.InjectCommentMapper
import com.example.cpen321application.di.InjectNearbyCommentListMapper
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.domain.models.NearbyComment
import com.google.android.gms.maps.model.LatLng
import com.example.cpen321application.domain.repositories.CommentRepository
import kotlinx.coroutines.flow.Flow
import javax.inject.Inject

class CommentRepositoryImpl @Inject constructor(
    private val service: CommentAPIService,
    @param:InjectCommentMapper private val mapper: Mapper<Comment,Comment>,
    @param:InjectCommentListMapper private val listMapper: Mapper<List<Comment>,List<Comment>>,
    @param:InjectNearbyCommentListMapper private val nearbyListMapper: Mapper<List<NearbyComment>, List<GemCommentDTO>>
) : CommentRepository, BaseRemoteRepo(){

    override suspend fun getComments(gemID: String): Resource<Flow<List<Comment>>> {

        return safeApiCall(listMapper) { service.getComments(gemID) }

    }

    override suspend fun addComment(
        gemID: String,
        newCommentBody: String
    ) : Resource<Flow<Comment>> {

        return safeApiCall(mapper) { service.postComment(gemID, CommentBody(newCommentBody)) }

    }

    override suspend fun deleteComment(gemID: String, commentID: String): Resource<Flow<Unit>> {

        return safeApiCall { service.deleteComment(gemID, commentID) }

    }

    override suspend fun getNewestComments(
        coords: LatLng?,
        radiusM: Int?,
        limit: Int?
    ): Resource<Flow<List<NearbyComment>>> {

        return safeApiCall(nearbyListMapper) {
            service.getNewestComments(coords?.latitude, coords?.longitude, radiusM, limit)
        }

    }


}