package com.example.cpen321application.domain.usecases.comment

import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.domain.models.NearbyComment
import com.example.cpen321application.domain.repositories.CommentRepository
import com.example.cpen321application.domain.usecases.BaseUseCase
import com.google.android.gms.maps.model.LatLng
import kotlinx.coroutines.flow.Flow
import javax.inject.Inject

/** Loads the newest comments on Gems near the user, newest first. For the dashboard. */
class GetNewestCommentsUseCase @Inject constructor(
    private val repository: CommentRepository
) : BaseUseCase<GetNewestCommentsUseCase.Params, Resource<Flow<List<NearbyComment>>>>() {

    /** @param coordinates where the user is; null for comments anywhere. */
    data class Params (
        val coordinates: LatLng?,
        val radiusM: Int? = null,
        val limit: Int? = null
    )

    override suspend fun invoke(parameters: Params): Resource<Flow<List<NearbyComment>>> {
        return repository.getNewestComments(parameters.coordinates, parameters.radiusM, parameters.limit)
    }

}
