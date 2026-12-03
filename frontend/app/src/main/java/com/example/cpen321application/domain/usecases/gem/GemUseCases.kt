package com.example.cpen321application.domain.usecases.gem

import javax.inject.Inject

/** The use cases for finding and adding gems, grouped so a view model can take them as one dependency. */
class GemUseCases @Inject constructor(
    val getNearestGems: GetNearestGemsUseCase,
    val getNewestGems: GetNewestGemsUseCase,
    val addGem: AddGemUseCase,
    val getGemCandidates: GetGemCandidatesUseCase,
    val getGemPhoto: GetGemPhotoUseCase,
)
