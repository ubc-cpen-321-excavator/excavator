package com.example.cpen321application.data.mappers.comments

import com.example.cpen321application.data.dto.GemCommentDTO
import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.di.InjectGemMapper
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.domain.models.NearbyComment

/** Maps `GET /comments/newest` items to NearbyComments, mapping each Gem with the Gem mapper. */
class NearbyCommentListMapper(
    @param:InjectGemMapper private val gemMapper: Mapper<Gem, GemDTO>
) : Mapper<List<NearbyComment>, List<GemCommentDTO>> {

    override fun toDTO(domainObject: List<NearbyComment>): List<GemCommentDTO> =
        domainObject.map { GemCommentDTO(gemMapper.toDTO(it.gem), it.comment) }

    override fun toDomain(dtoObject: List<GemCommentDTO>): List<NearbyComment> =
        dtoObject.map { NearbyComment(gemMapper.toDomain(it.gem), it.comment) }
}
