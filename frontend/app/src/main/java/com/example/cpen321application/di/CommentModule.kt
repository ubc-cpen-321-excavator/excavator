package com.example.cpen321application.di

import com.example.cpen321application.data.dto.GemCommentDTO
import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.data.remote.CommentAPIService
import com.example.cpen321application.data.repositories.CommentRepositoryImpl
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.domain.models.NearbyComment
import com.example.cpen321application.domain.repositories.CommentRepository
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton


@Module
@InstallIn(SingletonComponent::class)
object CommentModule {

    @Provides
    @Singleton
    fun provideCommentRepository(
        commentAPIService: CommentAPIService,
        @InjectCommentMapper commentMapper: Mapper<Comment,Comment>,
        @InjectCommentListMapper commentListMapper: Mapper<List<Comment>,List<Comment>>,
        @InjectNearbyCommentListMapper nearbyCommentListMapper: Mapper<List<NearbyComment>, List<GemCommentDTO>>
    ) : CommentRepository {
        return CommentRepositoryImpl(
            service = commentAPIService,
            mapper = commentMapper,
            listMapper = commentListMapper,
            nearbyListMapper = nearbyCommentListMapper
        )
    }

}