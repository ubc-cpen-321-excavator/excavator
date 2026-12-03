package com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLocale
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.comments.CommentCardList
import com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.comments.NewCommentInput
import com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.favorite.FavoriteButton
import com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.gemscore.GemScoreBar
import com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.rating.StarRatingBar
import com.example.cpen321application.presentation.viewmodels.GemPhotoState
import com.example.cpen321application.utils.images.GemPhoto

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun GemInfoSheetContent(gem: Gem, onShowChange: (Boolean)->Unit, showBottomSheet: Boolean, isFavorite:Boolean = false,
                        onFavoritesAdded: (String)->Unit, onFavoritesRemoved: (String)->Unit,
                        onRatingSubmitted: (Float)->Unit, photo: GemPhotoState = GemPhotoState()) {

    val sheetState = rememberModalBottomSheetState(
        skipPartiallyExpanded = false,
    )

    if (showBottomSheet) {
        ModalBottomSheet(
            modifier = Modifier.fillMaxHeight(),
            sheetState = sheetState,
            onDismissRequest = { onShowChange(false) }
        ) {
            Column() {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        gem.title.replaceFirstChar { if (it.isLowerCase()) it.titlecase(LocalLocale.current.platformLocale) else it.toString() },
                        // Title takes only the space left over, so long names wrap
                        // instead of squeezing the favorite button
                        modifier = Modifier.weight(1f).padding(16.dp),
                        fontSize = 20.sp
                    )
                    FavoriteButton(isFavorite) {
                        if (isFavorite) onFavoritesRemoved(
                            gem.placesName.removePrefix("places/")
                        ) else onFavoritesAdded(
                            gem.placesName
                        )
                    }
                }

                // The photo loaded for this gem; until it is, an empty grey box. Hidden while the keyboard
                // is open, so the comment field above the keyboard keeps enough room to be seen.
                AnimatedVisibility(visible = !WindowInsets.isImeVisible) {
                    val photoForGem = photo.placesName == gem.placesName
                    GemPhoto(
                        imageUrl = if (photoForGem) photo.imageUrl else null,
                        contentDescription = gem.title,
                        isLoading = !photoForGem || photo.isLoading,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(PHOTO_HEIGHT)
                            .padding(horizontal = 16.dp)
                    )
                }

                GemScoreBar(
                    score = gem.score,
                    maxScore = 100.0,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                )

                Column(modifier = Modifier.padding(horizontal = 16.dp)) {
                    Text(text = "Rating", fontSize = 14.sp)
                    StarRatingBar(
                        initialRating = gem.ratingAverage.toFloat(),
                        onRatingSubmit = {onRatingSubmitted(it)},
                        ratingCount = gem.ratingCount
                    )
                }

                CommentCardList(modifier = Modifier.weight(1f), gemID = gem.placesName.removePrefix("places/"))
                NewCommentInput(
                    modifier = Modifier
                        .fillMaxWidth()
                        .navigationBarsPadding()
                        .imePadding(),
                    gemID = gem.placesName.removePrefix("places/")
                )

            }

        }
    }

}

private val PHOTO_HEIGHT = 180.dp
