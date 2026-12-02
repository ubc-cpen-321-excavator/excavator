package com.example.cpen321application.domain.usecases.comment

import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.domain.repositories.CommentRepository
import com.example.cpen321application.domain.usecases.BaseUseCase
import kotlinx.coroutines.flow.Flow
import javax.inject.Inject

/** Deletes one of the signed-in user's own comments (the server answers 403 for anyone else's). */
class DeleteCommentUseCase @Inject constructor(
    private val repository: CommentRepository
) : BaseUseCase<DeleteCommentUseCase.Params, Resource<Flow<Unit>>>() {

    data class Params (
        val gemID: String,
        val commentID: String
    )

    override suspend fun invoke(parameters: Params): Resource<Flow<Unit>> {
        return repository.deleteComment(parameters.gemID, parameters.commentID)
    }

}
