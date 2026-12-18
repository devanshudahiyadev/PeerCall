package com.devanshu.peercall.call

import android.content.Context
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.PeerConnectionFactory
import org.webrtc.audio.JavaAudioDeviceModule

/** Process-wide WebRTC state. Created on first use, disposed only from PeerCallModule.invalidate(). */
object RtcEnvironment {
  private lateinit var appContext: Context
  private var initialized = false
  private var egl: EglBase? = null
  private var audioModule: JavaAudioDeviceModule? = null
  private var peerFactory: PeerConnectionFactory? = null

  fun init(context: Context) {
    appContext = context.applicationContext
  }

  val eglBase: EglBase
    @Synchronized get() = egl ?: EglBase.create().also { egl = it }

  val factory: PeerConnectionFactory
    @Synchronized get() = peerFactory ?: createFactory().also { peerFactory = it }

  @Synchronized
  fun dispose() {
    peerFactory?.dispose()
    peerFactory = null
    audioModule?.release()
    audioModule = null
    egl?.release()
    egl = null
  }

  private fun createFactory(): PeerConnectionFactory {
    if (!initialized) {
      PeerConnectionFactory.initialize(
        PeerConnectionFactory.InitializationOptions.builder(appContext).createInitializationOptions(),
      )
      initialized = true
    }
    val eglContext = eglBase.eglBaseContext
    val adm = JavaAudioDeviceModule.builder(appContext)
      .setUseHardwareAcousticEchoCanceler(true)
      .setUseHardwareNoiseSuppressor(true)
      .createAudioDeviceModule()
    audioModule = adm
    return PeerConnectionFactory.builder()
      .setVideoEncoderFactory(DefaultVideoEncoderFactory(eglContext, true, true))
      .setVideoDecoderFactory(DefaultVideoDecoderFactory(eglContext))
      .setAudioDeviceModule(adm)
      .createPeerConnectionFactory()
  }
}
