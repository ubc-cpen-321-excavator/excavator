package com.example.cpen321application.data.mappers.gems

import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.dto.Place
import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.domain.models.Gem
import com.google.android.gms.maps.model.LatLng


class GemMapper : Mapper<Gem, GemDTO> {

    override fun toDTO(domainObject: Gem): GemDTO {
        return GemDTO(
            name = domainObject.title,
            place = Place(
                name = domainObject.placesName,
                latitude = domainObject.coords.latitude,
                longitude = domainObject.coords.longitude
            )
        )
    }

    override fun toDomain(dtoObject: GemDTO): Gem {
        return Gem(
            title = dtoObject.place.displayName ?: dtoObject.name,
            coords = LatLng(
                dtoObject.place.latitude,
                dtoObject.place.longitude
            ),
            placesName = dtoObject.place.name,
            score = dtoObject.score ?: 0.0,
            ratingAverage = dtoObject.ratingAverage ?: 0.0,
            ratingCount = dtoObject.ratingCount?.toUInt() ?: 0u,
            imageUrl = dtoObject.imageUrl
        )
    }

}