package com.example.cpen321application.di

import com.example.cpen321application.BuildConfig
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit
import javax.inject.Qualifier
import javax.inject.Singleton


/** The OkHttpClient shared by the live-feed WebSockets. */
@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class WebSocketClient

/** Request for the live feed of Gems, `ws://<server>/feed`. */
@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class LatestGemsFeed

/** Request for the live feed of comments, `ws://<server>/feed/comments`. */
@Qualifier
@Retention(AnnotationRetention.BINARY)
annotation class LatestCommentsFeed

@Module
@InstallIn(SingletonComponent::class)
object WebSocketModule {

    @Provides
    @Singleton
    @WebSocketClient
    fun provideWebSocketOkHttpClient(okHttpClient: OkHttpClient): OkHttpClient =
        okHttpClient.newBuilder()
            .pingInterval(30, TimeUnit.SECONDS)
            .build()

    /** WS_ENDPOINT is the Gem feed's full URL, e.g. `ws://10.0.2.2:3000/feed`. */
    @Provides
    @Singleton
    @LatestGemsFeed
    fun provideLatestGemsRequest(): Request =
        Request.Builder()
            .url(BuildConfig.WS_ENDPOINT)
            .build()

    /** The comment feed lives under the Gem feed, so one setting covers both. */
    @Provides
    @Singleton
    @LatestCommentsFeed
    fun provideLatestCommentsRequest(@LatestGemsFeed gemsFeed: Request): Request =
        gemsFeed.newBuilder()
            .url(gemsFeed.url.newBuilder().addPathSegment("comments").build())
            .build()
}
