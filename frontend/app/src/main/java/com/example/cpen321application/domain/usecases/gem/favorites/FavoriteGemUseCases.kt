package com.example.cpen321application.domain.usecases.gem.favorites

import javax.inject.Inject

/** The use cases for the user's favorite gems, grouped so a view model can take them as one dependency. */
class FavoriteGemUseCases @Inject constructor(
    val getFavoriteGems: GetFavoriteGemsUseCase,
    val addFavoriteGem: AddFavoriteGemUseCase,
    val deleteFavoriteGem: DeleteFavoriteGemUseCase,
)
