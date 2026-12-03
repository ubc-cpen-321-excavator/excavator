package com.example.cpen321application.utils.images

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.testTag
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import coil3.compose.AsyncImagePainter
import com.example.cpen321application.presentation.TestTags

/**
 * A gem's photo, on a plain grey box. The box stays empty while the photo loads, and says
 * "No photo" if there is none ([imageUrl] is null) or it fails to load. For tests, the photo has the
 * tag `GEM_PHOTO` and [contentDescription]; "No photo" has the tag `NO_PHOTO` and that description.
 *
 * @param imageUrl a link to the photo, e.g. a gem's `imageUrl`.
 * @param contentDescription what the photo shows, for accessibility (e.g. the gem's title).
 * @param isLoading true while the link itself is still being fetched: shows the empty box, not "No photo".
 */
@Composable
fun GemPhoto(
    imageUrl: String?,
    contentDescription: String,
    modifier: Modifier = Modifier,
    isLoading: Boolean = false
) {
    // Reset when the link changes, so a failed photo doesn't stay "No photo" for the next one.
    var failed by remember(imageUrl) { mutableStateOf(false) }

    Box(
        modifier = modifier
            .clip(MaterialTheme.shapes.small)
            .background(NO_PHOTO_GREY),
        contentAlignment = Alignment.Center
    ) {
        if (imageUrl != null && !failed) {
            AsyncImage(
                model = imageUrl,
                contentDescription = contentDescription,
                contentScale = ContentScale.Crop,
                onState = { failed = it is AsyncImagePainter.State.Error },
                modifier = Modifier.fillMaxSize().testTag(TestTags.GEM_PHOTO)
            )
        } else if (!isLoading) {
            Text(
                text = NO_PHOTO,
                color = Color.DarkGray,
                style = MaterialTheme.typography.bodySmall,
                // A description, not text: inside a gem card, the card's text must stay the gem's title.
                modifier = Modifier.clearAndSetSemantics {
                    this.contentDescription = NO_PHOTO
                    this.testTag = TestTags.NO_PHOTO
                }
            )
        }
    }
}

private const val NO_PHOTO = "No photo"
private val NO_PHOTO_GREY = Color(0xFFE0E0E0)

@Preview(showBackground = true)
@Composable
private fun NoPhotoPreview() {
    GemPhoto(imageUrl = null, contentDescription = "Wreck Beach", modifier = Modifier.size(96.dp))
}
