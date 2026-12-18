package com.devanshu.peercall.call

import android.content.Context
import android.util.Log
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera1Enumerator
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraEnumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.MediaConstraints
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoSource
import org.webrtc.VideoTrack

/** Camera + microphone. The constructor opens the camera and throws if that fails. */
class LocalMedia(
  private val context: Context,
  private val onCameraError: (String) -> Unit = {},
) {
  val audioTrack: AudioTrack
  val videoTrack: VideoTrack

  @Volatile var micEnabled = true
    private set
  @Volatile var cameraEnabled = true
    private set
  @Volatile var facing = "front"
    private set

  private val lock = Any()
  private val cameraEvents = object : CameraVideoCapturer.CameraEventsHandler {
    override fun onCameraError(errorDescription: String) = reportCameraFailure(errorDescription)
    override fun onCameraDisconnected() = reportCameraFailure("camera disconnected")
    override fun onCameraFreezed(errorDescription: String) = Unit
    override fun onCameraOpening(cameraName: String) = Unit
    override fun onFirstFrameAvailable() = Unit
    override fun onCameraClosed() = Unit
  }
  private var released = false
  private var capturing = false
  @Volatile var paused = false
    private set
  private val capturer: CameraVideoCapturer
  private val textureHelper: SurfaceTextureHelper
  private val videoSource: VideoSource
  private val audioSource: AudioSource

  init {
    val factory = RtcEnvironment.factory
    val enumerator: CameraEnumerator =
      if (Camera2Enumerator.isSupported(context)) Camera2Enumerator(context) else Camera1Enumerator(true)
    val device = enumerator.deviceNames.firstOrNull { enumerator.isFrontFacing(it) }
      ?: enumerator.deviceNames.firstOrNull()
      ?: throw IllegalStateException("No camera available")
    facing = if (enumerator.isFrontFacing(device)) "front" else "back"
    capturer = enumerator.createCapturer(device, cameraEvents) ?: throw IllegalStateException("Cannot open camera $device")
    textureHelper = SurfaceTextureHelper.create("PeerCallCapture", RtcEnvironment.eglBase.eglBaseContext)
    videoSource = factory.createVideoSource(capturer.isScreencast)
    audioSource = factory.createAudioSource(MediaConstraints())
    audioTrack = factory.createAudioTrack("audio0", audioSource)
    videoTrack = factory.createVideoTrack("video0", videoSource)
    capturer.initialize(textureHelper, context, videoSource.capturerObserver)
    try {
      startCapture()
    } catch (e: Exception) {
      release()
      throw e
    }
    VideoTrackHub.local = videoTrack
  }

  fun setMicEnabled(enabled: Boolean) {
    micEnabled = enabled
    audioTrack.setEnabled(enabled)
  }

  fun setCameraEnabled(enabled: Boolean) = synchronized(lock) {
    if (released) return
    cameraEnabled = enabled
    videoTrack.setEnabled(enabled)
    if (enabled) startCapture() else stopCapture()
  }

  /** Releases the camera while the app is in the background. */
  fun pause() = synchronized(lock) {
    paused = true
    stopCapture()
  }

  fun resume() = synchronized(lock) {
    paused = false
    if (!released && cameraEnabled) startCapture()
  }

  suspend fun switchCamera(): String {
    if (!capturing) throw IllegalStateException("camera_off")
    val front = suspendCancellableCoroutine<Boolean> { cont ->
      capturer.switchCamera(object : CameraVideoCapturer.CameraSwitchHandler {
        override fun onCameraSwitchDone(isFrontCamera: Boolean) = cont.resume(isFrontCamera)
        override fun onCameraSwitchError(error: String?) =
          cont.resumeWithException(IllegalStateException("switch camera: $error"))
      })
    }
    facing = if (front) "front" else "back"
    return facing
  }

  fun release() = synchronized(lock) {
    if (released) return
    released = true
    VideoTrackHub.local = null
    stopCapture()
    capturer.dispose()
    videoTrack.dispose()
    videoSource.dispose()
    audioTrack.dispose()
    audioSource.dispose()
    textureHelper.dispose()
  }

  private fun reportCameraFailure(description: String) {
    if (!released) onCameraError(description)
  }

  private fun startCapture() {
    if (capturing || paused) return
    try {
      capturer.startCapture(1280, 720, 30)
    } catch (e: RuntimeException) {
      Log.w(TAG, "720p capture failed, falling back to 480p", e)
      capturer.startCapture(640, 480, 30)
    }
    capturing = true
  }

  private fun stopCapture() {
    if (!capturing) return
    try {
      capturer.stopCapture()
    } catch (_: InterruptedException) {
      Thread.currentThread().interrupt()
    }
    capturing = false
  }

  private companion object {
    const val TAG = "LocalMedia"
  }
}
