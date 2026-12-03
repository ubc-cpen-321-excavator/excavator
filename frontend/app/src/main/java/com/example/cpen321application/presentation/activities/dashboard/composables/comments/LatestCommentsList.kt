package com.example.cpen321application.presentation.activities.dashboard.composables.comments

import android.content.Context
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.cpen321application.presentation.viewmodels.CommentViewModel

@Composable
fun LatestCommentsList(
    modifier: Modifier = Modifier,
    context: Context,
    viewModel: CommentViewModel = hiltViewModel()
) {
    val latestComments by viewModel.latestComments.collectAsStateWithLifecycle()

    Column(modifier) {

        Text("Latest Comments:", fontSize = 20.sp)
        LazyColumn {
            latestComments.data.forEach {
                item {
                    LatestCommentCard(
                        gem = it.gem,
                        // Older comments have no recorded author; the gem sheet's list shows them the same way.
                        authorName = it.comment.authorName ?: "Unknown",
                        commentBody = it.comment.body,
                        context = context
                    )
                }
            }
        }

    }





}