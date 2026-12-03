package com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.comments

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.cpen321application.R
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.presentation.TestTags

@Composable
fun CommentCard(
    comment: Comment,
    onCommentDeleted: (String) -> Unit
) {
    Card(
        modifier = Modifier
            .padding(16.dp)
            .fillMaxWidth()
            .testTag(TestTags.COMMENT_CARD)
    ) {
        Row (
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = comment.authorName ?: "Unknown",
                fontSize = 20.sp,
                modifier = Modifier.padding(8.dp).testTag(TestTags.COMMENT_AUTHOR).weight(1f)
            )

            if (comment.isCreator ?: false) {
                IconButton(
                    onClick = {
                        onCommentDeleted(comment.id)
                    }
                ){
                    Icon(
                        painter = painterResource(R.drawable.outline_cancel_24),
                        contentDescription = "Delete comment button",
                        tint = Color.Red,
                    )
                }
            }
        }

        Text(
            text = "Date Added: ${comment.dateAdded ?: ""}",
            fontSize = 12.sp,
            modifier = Modifier.padding(8.dp)
        )

        HorizontalDivider(
            modifier = Modifier.fillMaxWidth()
        )

        Text(
            text = comment.body,
            fontSize = 12.sp,
            modifier = Modifier.padding(8.dp).testTag(TestTags.COMMENT_BODY)
        )
    }
}

@Preview
@Composable
fun CommentCardPreview(){
    CommentCard(
        Comment(
            id = "",
            body = "testing comment",
            author = "",
            authorName = "comment author",
            dateAdded = "2025-12-12",
            isCreator = true,
        )
    ){}
}
