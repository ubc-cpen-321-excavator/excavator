package com.example.cpen321application.di

import com.example.cpen321application.data.dto.GemCandidate
import com.example.cpen321application.data.dto.GemCommentDTO
import com.example.cpen321application.data.dto.GemDTO
import com.example.cpen321application.data.dto.GemPhotoDTO
import com.example.cpen321application.data.dto.NewGemRatingDTO
import com.example.cpen321application.data.mappers.Mapper
import com.example.cpen321application.data.mappers.comments.CommentListMapper
import com.example.cpen321application.data.mappers.comments.CommentMapper
import com.example.cpen321application.data.mappers.comments.NearbyCommentListMapper
import com.example.cpen321application.data.mappers.gems.GemCandidateListMapper
import com.example.cpen321application.data.mappers.gems.GemListMapper
import com.example.cpen321application.data.mappers.gems.GemMapper
import com.example.cpen321application.data.mappers.gems.GemPhotoMapper
import com.example.cpen321application.data.mappers.gems.NewGemRatingMapper
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.domain.models.NearbyComment
import com.example.cpen321application.domain.models.NewGemRating
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Qualifier
import javax.inject.Singleton


@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectGemMapper

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectGemListMapper

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectCommentMapper

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectCommentListMapper

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectNearbyCommentListMapper

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectGemCandidatesMapper

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectNewGemRatingMapper

@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class InjectGemPhotoMapper


@Module
@InstallIn(SingletonComponent::class)
object MapperModule {

    @InjectGemMapper
    @Provides
    @Singleton
    fun provideGemMapper() : Mapper<Gem, GemDTO> {
        return GemMapper()
    }

    @InjectCommentMapper
    @Provides
    @Singleton
    fun provideCommentMapper(): Mapper<Comment, Comment> {
        return CommentMapper()
    }

    @InjectCommentListMapper
    @Provides
    @Singleton
    fun provideCommentListMapper(): Mapper<List<Comment>, List<Comment>> {
        return CommentListMapper()
    }

    @InjectNearbyCommentListMapper
    @Provides
    @Singleton
    fun provideNearbyCommentListMapper(
        @InjectGemMapper gemMapper: Mapper<Gem, GemDTO>
    ): Mapper<List<NearbyComment>, List<GemCommentDTO>> {
        return NearbyCommentListMapper(gemMapper)
    }

    @InjectGemListMapper
    @Provides
    @Singleton
    fun provideGemListMapper(@InjectGemMapper gemMapper: Mapper<Gem,GemDTO>): Mapper<List<Gem>, List<GemDTO>> {
        return GemListMapper(gemMapper)
    }

    @InjectGemCandidatesMapper
    @Provides
    @Singleton
    fun providesGemCandidatesMapper(): Mapper<List<GemCandidate>, List<GemCandidate>> {
        return GemCandidateListMapper()
    }

    @InjectNewGemRatingMapper
    @Provides
    @Singleton
    fun provideNewGemRatingMapper(@InjectGemMapper gemMapper: Mapper<Gem,GemDTO>): Mapper<NewGemRating, NewGemRatingDTO> {
        return NewGemRatingMapper(gemMapper)
    }

    @InjectGemPhotoMapper
    @Provides
    @Singleton
    fun provideGemPhotoMapper(): Mapper<String?, GemPhotoDTO> {
        return GemPhotoMapper()
    }


}

