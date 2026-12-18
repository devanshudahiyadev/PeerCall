package com.devanshu.peercall.call

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.devanshu.peercall.MainActivity

/**
 * Foreground service that keeps the camera and microphone alive while the app is in the background.
 * The call itself lives in [CallCoordinator]; this only owns the ongoing notification. If notifications
 * are denied the service still runs, the notification is just not shown.
 */
class CallService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_END) {
      val endCall = onEndRequested
      if (endCall != null) endCall() else stopSelf()
    } else {
      startInForeground(intent?.getStringExtra(EXTRA_PEER).orEmpty())
    }
    return START_NOT_STICKY
  }

  private fun startInForeground(peerName: String) {
    ensureChannel(this)
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
    } else {
      0
    }
    try {
      ServiceCompat.startForeground(this, NOTIFICATION_ID, buildNotification(peerName), type)
    } catch (e: Exception) {
      Log.w(TAG, "could not enter foreground", e)
      stopSelf()
    }
  }

  private fun buildNotification(peerName: String): Notification {
    val open = PendingIntent.getActivity(
      this,
      0,
      Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val end = PendingIntent.getService(
      this,
      1,
      Intent(this, CallService::class.java).setAction(ACTION_END),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_phone_call)
      .setContentTitle("PeerCall · In call with $peerName")
      .setContentText("Camera and microphone are in use")
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setUsesChronometer(true)
      .setContentIntent(open)
      .addAction(android.R.drawable.ic_menu_close_clear_cancel, "End", end)
      .build()
  }

  companion object {
    private const val TAG = "PeerCall"
    private const val CHANNEL_ID = "peercall_call"
    private const val NOTIFICATION_ID = 4711
    private const val EXTRA_PEER = "peer"
    private const val ACTION_END = "com.devanshu.peercall.END_CALL"

    /** Set by the coordinator; called when the notification's End action is tapped. */
    @Volatile var onEndRequested: (() -> Unit)? = null

    private var channelCreated = false

    @Synchronized
    private fun ensureChannel(context: Context) {
      if (channelCreated || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
      val channel = NotificationChannel(CHANNEL_ID, "Calls", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Shown while a PeerCall video call is running"
        setShowBadge(false)
      }
      context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
      channelCreated = true
    }

    fun start(context: Context, peerName: String) {
      try {
        ContextCompat.startForegroundService(
          context,
          Intent(context, CallService::class.java).putExtra(EXTRA_PEER, peerName),
        )
      } catch (e: Exception) {
        // E.g. started from the background on Android 12+. The call carries on without the service.
        Log.w(TAG, "could not start call service", e)
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, CallService::class.java))
    }
  }
}
