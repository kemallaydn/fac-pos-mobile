package com.facposmobile

import android.app.Application
import com.facposmobile.recovery.FinancialDecisionRecoveryPackage
import com.facposmobile.recovery.SaleRecoveryReadPackage
import com.facposmobile.recovery.HoldReviewReadPackage
import com.facposmobile.recovery.HoldReviewJournalPackage
import com.facposmobile.recovery.CategoryReviewJournalPackage
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          add(FinancialDecisionRecoveryPackage())
          add(SaleRecoveryReadPackage())
          add(HoldReviewReadPackage())
          if (BuildConfig.DEBUG && BuildConfig.HOLD_REVIEW_SUBMISSION_ENABLED) {
            add(HoldReviewJournalPackage())
          }
          if (BuildConfig.DEBUG && BuildConfig.CATEGORY_REVIEW_SUBMISSION_ENABLED) {
            add(CategoryReviewJournalPackage())
          }
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}

