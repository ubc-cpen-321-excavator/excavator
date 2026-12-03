package com.example.cpen321application.data.mappers.gems

import com.example.cpen321application.data.dto.GemPhotoDTO
import com.example.cpen321application.data.mappers.Mapper

/** Maps the photo endpoint's body to its link (null if the place has no photo). */
class GemPhotoMapper : Mapper<String?, GemPhotoDTO> {

    override fun toDTO(domainObject: String?): GemPhotoDTO = GemPhotoDTO(domainObject)

    override fun toDomain(dtoObject: GemPhotoDTO): String? = dtoObject.imageUrl

}
