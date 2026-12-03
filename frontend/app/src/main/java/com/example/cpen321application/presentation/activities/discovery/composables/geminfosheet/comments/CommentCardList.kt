package com.example.cpen321application.presentation.activities.discovery.composables.geminfosheet.comments

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.cpen321application.domain.models.Comment
import com.example.cpen321application.presentation.viewmodels.CommentViewModel
import com.example.cpen321application.utils.confirmation.ConfirmationDialog

@Composable
fun CommentCardList(
    modifier: Modifier = Modifier,
    viewModel: CommentViewModel = hiltViewModel(),
    gemID: String
) {

    val commentState by viewModel.commentState.collectAsStateWithLifecycle()
    var showDeleteCommentDialog by remember {mutableStateOf(false)}
    var commentToDeleteID by remember { mutableStateOf("") }

    LifecycleStartEffect (Unit) {
        viewModel.getComments(gemID)
        onStopOrDispose { }
    }

    LazyColumn(modifier = modifier)  {

        item {
            Text(
                text = "Comments",
                fontSize = 20.sp,
                modifier = Modifier.padding(16.dp),
                textDecoration = TextDecoration.Underline
            )

        }

         if (commentState.errorMessage != null) {
             item {Text("Error fetching comments ${commentState.errorMessage}")}
         } else if (commentState.data.isNotEmpty()) {
            commentState.data.forEach { comment ->
                item {
                    CommentCard(comment) {
                        commentToDeleteID = it
                        showDeleteCommentDialog = true
                    }
                }
            }
        } else {
            item{Text("No comments yet!")}
        }
    }

    if (showDeleteCommentDialog) {
        DeleteCommentConfirmationDialog(
            onDialogConfirmed = {
                viewModel.deleteComment(
                    gemID, commentToDeleteID
                )
                showDeleteCommentDialog = false
            },
            onDialogDismissed = {showDeleteCommentDialog = false}
        )
    }
}

@Composable
fun DeleteCommentConfirmationDialog(
    onDialogConfirmed: () -> Unit,
    onDialogDismissed: (Boolean) -> Unit
){
    ConfirmationDialog(
        "Delete this comment?",
        onDialogConfirmed = {onDialogConfirmed()},
        onDialogDismissed = {onDialogDismissed(it)}
    )
}