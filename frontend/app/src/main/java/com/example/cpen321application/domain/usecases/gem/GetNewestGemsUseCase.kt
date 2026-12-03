package com.example.cpen321application.domain.usecases.gem

import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.domain.repositories.GemRepository
import com.example.cpen321application.domain.usecases.BaseUseCase
import com.google.android.gms.maps.model.LatLng
import kotlinx.coroutines.flow.Flow
import javax.inject.Inject

class GetNewestGemsUseCase @Inject constructor(
    private val repository: GemRepository
) : BaseUseCase<GetNewestGemsUseCase.Params, Resource<Flow<List<Gem>>>>() {


    data class Params (
        val limit: UInt? = 6u,
        val coordinates: LatLng?,
        val radiusM: Int? = null
    )

    override suspend fun invoke(parameters: Params): Resource<Flow<List<Gem>>> {
        return repository.getNewestGems(
            parameters.limit,
            parameters.coordinates,
            parameters.radiusM
        )
    }


}