package com.devanshu.peercall.call

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build

/**
 * Call audio routing. Losing focus (e.g. an incoming phone call) mutes the mic through
 * [setMicEnabled]; regaining it restores whatever the mic state was before.
 */
class AudioController(
  context: Context,
  private val isMicEnabled: () -> Boolean,
  private val setMicEnabled: (Boolean) -> Unit,
) {
  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
  private var focusRequest: AudioFocusRequest? = null
  private var started = false
  private var micBeforeLoss: Boolean? = null

  private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
    when (change) {
      AudioManager.AUDIOFOCUS_LOSS, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        if (micBeforeLoss == null) micBeforeLoss = isMicEnabled()
        setMicEnabled(false)
      }
      AudioManager.AUDIOFOCUS_GAIN -> micBeforeLoss?.let {
        micBeforeLoss = null
        setMicEnabled(it)
      }
    }
  }

  @Suppress("DEPRECATION")
  fun start() {
    if (started) return
    started = true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()
      focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(attributes)
        .setOnAudioFocusChangeListener(focusListener)
        .build()
        .also { audioManager.requestAudioFocus(it) }
    } else {
      audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_VOICE_CALL, AudioManager.AUDIOFOCUS_GAIN)
    }
    audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
    setSpeaker(true)
  }

  @Suppress("DEPRECATION")
  fun stop() {
    if (!started) return
    started = false
    micBeforeLoss = null
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
      focusRequest = null
    } else {
      audioManager.abandonAudioFocus(focusListener)
    }
    audioManager.mode = AudioManager.MODE_NORMAL
    setSpeaker(false)
  }

  @Suppress("DEPRECATION")
  private fun setSpeaker(on: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      if (on) {
        audioManager.availableCommunicationDevices
          .firstOrNull { it.type == android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
          ?.let { audioManager.setCommunicationDevice(it) }
      } else {
        audioManager.clearCommunicationDevice()
      }
    } else {
      audioManager.isSpeakerphoneOn = on
    }
  }
}
