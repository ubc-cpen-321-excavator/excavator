package com.example.cpen321application.presentation.activities.dashboard.composables.comments

import android.content.Context
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.example.cpen321application.domain.models.Gem
import com.example.cpen321application.presentation.activities.navigateToDiscovery

@Composable
fun LatestCommentCard(
    gem: Gem,
    authorName: String,
    commentBody: String,
    context: Context
) {
    Card (
        modifier = Modifier
            .fillMaxWidth()
            .padding(8.dp)
            .clickable(
                onClick = { navigateToDiscovery(context, gem) }
            )
    ) {

        LatestCommentCardTextEntry(
            titleText = "$authorName said:",
            bodyText = commentBody
        )

        LatestCommentCardTextEntry(
            titleText = "On gem:",
            bodyText = gem.title
        )
    }
}

@Composable
fun LatestCommentCardTextEntry(
    titleText: String,
    bodyText: String
){
    Text(
        buildAnnotatedString {
            withStyle(style = SpanStyle(fontWeight = FontWeight.Bold)) {
                append(titleText)
            }
            append(" ")
            append(bodyText)
        },
        overflow = TextOverflow.Ellipsis,
        maxLines = 1,
        modifier = Modifier.padding(8.dp)
    )
}
