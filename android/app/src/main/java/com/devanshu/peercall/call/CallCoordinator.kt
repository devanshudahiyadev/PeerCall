package com.devanshu.peercall.call

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.camera2.CameraAccessException
import android.os.Build
import androidx.core.content.ContextCompat
import com.devanshu.peercall.signaling.SignalingMessage
import java.util.concurrent.Executors
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Call lifecycle: request / accept / reject / end, local media, audio and JS events.
 * Everything runs on one thread, so state needs no locks. The WebRTC part lives in [CallManager].
 */
class CallCoordinator(private val context: Context, private val sink: Sink) : CallManager.Events {
  interface Sink {
    fun emit(event: String, payload: Map<String, Any?>)
    fun send(message: SignalingMessage): Boolean
    fun peerIp(): String?
    fun setKeepScreenOn(on: Boolean)
    fun peerName(): String?
  }

  enum class Role { NONE, HOST, CLIENT }

  private enum class Phase { IDLE, RINGING_OUT, RINGING_IN, ACTIVE }

  @Volatile var role = Role.NONE

  private val executor = Executors.newSingleThreadExecutor { Thread(it, "peercall-call") }
  private val dispatcher = executor.asCoroutineDispatcher()
  private val scope = CoroutineScope(SupervisorJob() + dispatcher)
  private val audio = AudioController(context, { media?.micEnabled ?: true }, { scope.launch { applyMic(it) } })

  private var phase = Phase.IDLE
  private var media: LocalMedia? = null
  private var manager: CallManager? = null
  private var previewActive = false
  private var remoteVideo = true
  private var signalingUp = true
  private var serviceRunning = false

  init {
    CallService.onEndRequested = {
      scope.launch { if (phase != Phase.IDLE) finish("hangup", notifyPeer = true) }
    }
  }

  suspend fun startPreview() = withContext(dispatcher) {
    previewActive = true
    permissionGuard { ensureMedia() }
    emitMediaState()
  }

  suspend fun stopPreview() = withContext(dispatcher) {
    previewActive = false
    if (phase == Phase.IDLE) releaseMedia()
  }

  suspend fun startVideoCall() = withContext(dispatcher) {
    check(role == Role.CLIENT) { "not_client" }
    check(phase == Phase.IDLE) { "busy" }
    permissionGuard { ensureMedia() }
    if (!sink.send(SignalingMessage.CallRequest(Build.MODEL))) throw IllegalStateException("not_connected")
    phase = Phase.RINGING_OUT
    emitState("ringing")
    emitMediaState()
  }

  suspend fun acceptCall() = withContext(dispatcher) {
    check(phase == Phase.RINGING_IN) { "no_incoming_call" }
    try {
      permissionGuard { ensureMedia() }
    } catch (e: Exception) {
      // Tell the caller instead of leaving them ringing.
      sink.send(SignalingMessage.CallReject("error"))
      phase = Phase.IDLE
      sink.emit("callEnded", mapOf("reason" to "error"))
      throw e
    }
    if (!sink.send(SignalingMessage.CallAccept)) throw IllegalStateException("not_connected")
    beginCall(offerer = false)
  }

  suspend fun rejectCall() = withContext(dispatcher) {
    check(phase == Phase.RINGING_IN) { "no_incoming_call" }
    sink.send(SignalingMessage.CallReject("declined"))
    phase = Phase.IDLE
    sink.emit("callEnded", mapOf("reason" to "declined"))
  }

  suspend fun endCall() = withContext(dispatcher) {
    if (phase != Phase.IDLE) finish("hangup", notifyPeer = true)
  }

  suspend fun switchCamera(): String = withContext(dispatcher) {
    val facing = (media ?: throw IllegalStateException("no_media")).switchCamera()
    emitMediaState()
    facing
  }

  suspend fun toggleMicrophone(): Map<String, Any?> = withContext(dispatcher) {
    val local = media ?: throw IllegalStateException("no_media")
    applyMic(!local.micEnabled)
    mediaState()
  }

  suspend fun toggleCamera(): Map<String, Any?> = withContext(dispatcher) {
    val local = media ?: throw IllegalStateException("no_media")
    local.setCameraEnabled(!local.cameraEnabled)
    mediaStateChanged()
    mediaState()
  }

  fun onSignal(message: SignalingMessage) {
    scope.launch { handle(message) }
  }

  fun onSignalingState(up: Boolean) {
    scope.launch {
      signalingUp = up
      manager?.onSignalingState(up)
      if (!up && (phase == Phase.RINGING_OUT || phase == Phase.RINGING_IN)) finish("signaling_lost", notifyPeer = false)
    }
  }

  fun onSignalingLost(reason: String) {
    scope.launch { if (phase != Phase.IDLE) finish(reason, notifyPeer = false) }
  }

  /** App went to the background: free the camera, keep the audio running during a call. */
  fun pause() {
    scope.launch {
      when (phase) {
        Phase.IDLE -> {
          previewActive = false
          releaseMedia()
        }
        Phase.ACTIVE -> {
          media?.pause()
          manager?.sendMediaState(videoOverride = false)
        }
        else -> media?.pause()
      }
    }
  }

  fun resume() {
    scope.launch {
      media?.resume()
      if (phase == Phase.ACTIVE) manager?.sendMediaState()
    }
  }

  fun onNetworkLost() {
    scope.launch { manager?.onNetworkState(false) }
  }

  fun onNetworkAvailable() {
    scope.launch { manager?.onNetworkState(true) }
  }

  /** Ends any call and stops the coordinator thread. */
  fun shutdown() {
    scope.launch {
      if (phase != Phase.IDLE) finish("hangup", notifyPeer = true)
      releaseMedia()
      audio.stop()
      CallService.stop(context)
      CallService.onEndRequested = null
      scope.cancel()
      executor.shutdown()
    }
  }

  override fun onState(state: String) {
    scope.launch {
      if (phase != Phase.ACTIVE) return@launch
      emitState(state)
      if (state == "connected" && !serviceRunning) {
        serviceRunning = true
        CallService.start(context, sink.peerName() ?: "peer")
      }
    }
  }

  override fun onRemoteMedia(mic: Boolean, camera: Boolean) {
    scope.launch {
      remoteVideo = camera
      emitMediaState()
    }
  }

  override fun onFatal(reason: String) {
    scope.launch { if (phase == Phase.ACTIVE) finish(reason, notifyPeer = true) }
  }

  private fun handle(message: SignalingMessage) {
    when (message) {
      is SignalingMessage.CallRequest ->
        if (phase != Phase.IDLE) {
          sink.send(SignalingMessage.CallReject("busy"))
        } else {
          phase = Phase.RINGING_IN
          sink.emit("incomingCall", mapOf("peerName" to message.name, "ip" to sink.peerIp()))
        }
      SignalingMessage.CallAccept ->
        if (phase == Phase.RINGING_OUT) {
          sink.emit("callAccepted", emptyMap())
          beginCall(offerer = true)
        }
      is SignalingMessage.CallReject ->
        if (phase == Phase.RINGING_OUT) {
          phase = Phase.IDLE
          sink.emit("callRejected", mapOf("reason" to message.reason))
          if (!previewActive) releaseMedia()
        }
      SignalingMessage.EndCall -> if (phase != Phase.IDLE) finish("remote_hangup", notifyPeer = false)
      is SignalingMessage.Offer, is SignalingMessage.Answer, is SignalingMessage.Ice, is SignalingMessage.MediaState ->
        manager?.onSignal(message)
      else -> Unit
    }
  }

  private fun beginCall(offerer: Boolean) {
    val local = media ?: return
    audio.start()
    sink.setKeepScreenOn(true)
    remoteVideo = true
    val call = CallManager(role == Role.CLIENT, local, { sink.send(it) }, this, signalingUp)
    manager = call
    phase = Phase.ACTIVE
    emitState("connecting")
    emitMediaState()
    if (offerer) call.startOffer()
  }

  private fun finish(reason: String, notifyPeer: Boolean) {
    if (notifyPeer) sink.send(SignalingMessage.EndCall)
    phase = Phase.IDLE
    manager?.release()
    manager = null
    releaseMedia()
    audio.stop()
    CallService.stop(context)
    serviceRunning = false
    sink.setKeepScreenOn(false)
    previewActive = false
    sink.emit("callEnded", mapOf("reason" to reason))
  }

  private fun ensureMedia() {
    if (media != null) return
    if (!hasPermission(Manifest.permission.CAMERA) || !hasPermission(Manifest.permission.RECORD_AUDIO)) {
      throw SecurityException("Camera or microphone permission is not granted")
    }
    media = LocalMedia(context) { description -> scope.launch { handleCameraError(description) } }
  }

  private fun hasPermission(permission: String) =
    ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

  /** Reports permission/camera failures to JS as PERMISSION_DENIED before rethrowing. */
  private inline fun <T> permissionGuard(block: () -> T): T = try {
    block()
  } catch (e: Exception) {
    if (e is SecurityException || e is CameraAccessException) {
      sink.emit("error", mapOf("code" to "PERMISSION_DENIED", "message" to (e.message ?: "Camera unavailable")))
    }
    throw e
  }

  private fun handleCameraError(description: String) {
    if (media == null) return
    sink.emit("error", mapOf("code" to "PERMISSION_DENIED", "message" to "Camera unavailable: $description"))
    if (phase != Phase.IDLE) finish("error", notifyPeer = true) else releaseMedia()
    previewActive = false
  }

  private fun releaseMedia() {
    media?.release()
    media = null
  }

  private fun applyMic(enabled: Boolean) {
    media?.setMicEnabled(enabled)
    mediaStateChanged()
  }

  private fun mediaStateChanged() {
    emitMediaState()
    manager?.sendMediaState()
  }

  private fun mediaState(): Map<String, Any?> = mapOf(
    "mic" to (media?.micEnabled ?: true),
    "camera" to (media?.cameraEnabled ?: true),
    "facing" to (media?.facing ?: "front"),
    "remoteVideo" to remoteVideo,
  )

  private fun emitMediaState() = sink.emit("mediaState", mediaState())

  private fun emitState(state: String) = sink.emit("callState", mapOf("state" to state))
}
