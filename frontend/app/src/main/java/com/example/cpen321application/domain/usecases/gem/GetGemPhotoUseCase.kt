package com.example.cpen321application.domain.usecases.gem

import com.example.cpen321application.data.repositories.Resource
import com.example.cpen321application.domain.repositories.GemRepository
import com.example.cpen321application.domain.usecases.BaseUseCase
import kotlinx.coroutines.flow.Flow
import javax.inject.Inject

/**
 * Gets a short-lived link to a photo of one gem, from `GET /gem/{pk}/photo`. For gems the server
 * sent without `imageUrl` (the map, live updates, a just-added favorite) and for the gem info sheet.
 */
class GetGemPhotoUseCase @Inject constructor(
    private val repository: GemRepository
) : BaseUseCase<GetGemPhotoUseCase.Params, Resource<Flow<String?>>>() {

    /**
     * @param placesName the gem's name, `places/<place ID>`.
     * @param maxWidthPx the widest the image should be; null for the server's default (800).
     */
    data class Params(
        val placesName: String,
        val maxWidthPx: Int? = null
    )

    override suspend fun invoke(parameters: Params): Resource<Flow<String?>> {
        return repository.getGemPhoto(
            parameters.placesName.removePrefix("places/"),
            parameters.maxWidthPx
        )
    }

}
