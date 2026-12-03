package com.example.cpen321application.presentation.activities.dashboard

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import com.example.cpen321application.presentation.activities.AppNavBar
import com.example.cpen321application.presentation.activities.NavDestination
import com.example.cpen321application.presentation.activities.dashboard.composables.DashboardScreen
import com.example.cpen321application.presentation.activities.dashboard.composables.utils.LocationChecker
import com.example.cpen321application.presentation.activities.dashboard.ui.theme.CPEN321ApplicationTheme
import com.example.cpen321application.utils.auth.AuthenticatedActivity
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class DashboardActivity : AuthenticatedActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        enableEdgeToEdge()

        setContent {
            CPEN321ApplicationTheme {

                LocationChecker()

                Scaffold(
                    modifier = Modifier.fillMaxSize(),
                    bottomBar = {
                        AppNavBar(current = NavDestination.DASHBOARD)
                    }
                ) { innerPadding ->
                    DashboardScreen(modifier = Modifier.padding(innerPadding))
                }
            }
        }
    }
}