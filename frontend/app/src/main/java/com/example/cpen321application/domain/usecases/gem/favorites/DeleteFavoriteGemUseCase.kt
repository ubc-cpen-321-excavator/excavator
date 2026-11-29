package com.example.cpen321application.domain.usecases.gem.favorites

import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.domain.repositories.GemRepository
import com.example.cpen321application.domain.usecases.BaseUseCase
import kotlinx.coroutines.flow.Flow
import javax.inject.Inject

class DeleteFavoriteGemUseCase @Inject constructor(
    private val repository: GemRepository
) : BaseUseCase<DeleteFavoriteGemUseCase.Params, Resource<Flow<Unit>>> () {

    data class Params (
        val placesID: String
    )

    override suspend fun invoke(parameters: Params): Resource<Flow<Unit>> {
         return repository.deleteFavoriteGem(
            parameters.placesID
        )
    }


}