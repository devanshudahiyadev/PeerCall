package com.devanshu.peercall.call

import android.util.Log
import com.devanshu.peercall.signaling.SignalingMessage
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.RtpTransceiver
import org.webrtc.SessionDescription
import org.webrtc.VideoTrack

/**
 * One PeerConnection per call. The client is always the offerer; the host answers.
 * Every operation runs on one thread, in order, via [submit] (WebRTC callbacks included).
 * Signaling loss and ICE loss share a single grace timer.
 */
class CallManager(
  private val isClient: Boolean,
  private val media: LocalMedia,
  private val signaling: Signaling,
  private val events: Events,
  private var signalingUp: Boolean,
) {
  fun interface Signaling {
    fun send(message: SignalingMessage): Boolean
  }

  interface Events {
    fun onState(state: String)
    fun onRemoteMedia(mic: Boolean, camera: Boolean)
    fun onFatal(reason: String)
  }

  private val executor = Executors.newSingleThreadExecutor { Thread(it, "peercall-rtc") }
  private val scope = CoroutineScope(SupervisorJob() + executor.asCoroutineDispatcher())
  private val ops = Channel<suspend () -> Unit>(Channel.UNLIMITED)
  private val released = AtomicBoolean(false)

  @Volatile private var pc: PeerConnection? = null
  private val pendingIce = ArrayList<IceCandidate>()
  private var remoteDescriptionSet = false
  private var iceUp = true
  private var networkUp = true
  private var graceJob: Job? = null

  init {
    scope.launch {
      for (op in ops) {
        try {
          op()
        } catch (e: CancellationException) {
          throw e
        } catch (e: Exception) {
          Log.w(TAG, "call operation failed", e)
        }
      }
    }
  }

  fun startOffer() = submit { guarded { createPeerConnection(); negotiate() } }

  fun onSignal(message: SignalingMessage) = submit {
    when (message) {
      is SignalingMessage.Offer -> guarded { handleOffer(message.sdp) }
      is SignalingMessage.Answer -> guarded { handleAnswer(message.sdp) }
      is SignalingMessage.Ice -> handleRemoteIce(IceCandidate(message.sdpMid, message.sdpMLineIndex, message.candidate))
      is SignalingMessage.MediaState -> events.onRemoteMedia(message.audio, message.video)
      else -> Unit
    }
  }

  fun onSignalingState(up: Boolean) = submit {
    signalingUp = up
    evaluateGrace()
    if (up && isClient && !iceUp) restartIce()
  }

  fun onNetworkState(up: Boolean) = submit {
    networkUp = up
    if (!up) events.onState("reconnecting")
    evaluateGrace()
    if (up) {
      if (iceUp && signalingUp) {
        events.onState("connected")
      } else if (isClient && signalingUp && !iceUp) {
        restartIce()
      }
    }
  }

  /** Tells the peer our camera state. [videoOverride] = false while the app is in the background. */
  fun sendMediaState(videoOverride: Boolean? = null) = submit {
    val video = videoOverride ?: (media.cameraEnabled && !media.paused)
    signaling.send(SignalingMessage.MediaState(media.micEnabled, video))
  }

  /** Idempotent. Also releases [media]. */
  fun release() {
    if (!released.compareAndSet(false, true)) return
    ops.close()
    scope.cancel()
    VideoTrackHub.remote = null
    pc?.let {
      it.close()
      it.dispose()
    }
    pc = null
    media.release()
    executor.shutdown()
    Log.i(TAG, "resources released")
  }

  private fun submit(op: suspend () -> Unit) {
    ops.trySend(op)
  }

  private suspend fun guarded(block: suspend () -> Unit) {
    try {
      block()
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Log.w(TAG, "negotiation failed", e)
      events.onFatal("negotiation_failed")
    }
  }

  private fun createPeerConnection(): PeerConnection {
    val config = PeerConnection.RTCConfiguration(emptyList()).apply {
      sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
      continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
    }
    val connection = RtcEnvironment.factory.createPeerConnection(config, observer)
      ?: throw IllegalStateException("createPeerConnection returned null")
    connection.addTrack(media.audioTrack, listOf(STREAM_ID))
    connection.addTrack(media.videoTrack, listOf(STREAM_ID))
    pc = connection
    return connection
  }

  private suspend fun negotiate() {
    val connection = pc ?: return
    val offer = connection.createOfferAwait(MediaConstraints())
    connection.setLocalDescriptionAwait(offer)
    signaling.send(SignalingMessage.Offer(offer.description))
  }

  // An offer on an existing connection is an ICE-restart renegotiation: reuse the PeerConnection.
  private suspend fun handleOffer(sdp: String) {
    val connection = pc ?: createPeerConnection()
    connection.setRemoteDescriptionAwait(SessionDescription(SessionDescription.Type.OFFER, sdp))
    onRemoteDescriptionSet(connection)
    val answer = connection.createAnswerAwait(MediaConstraints())
    connection.setLocalDescriptionAwait(answer)
    signaling.send(SignalingMessage.Answer(answer.description))
  }

  private suspend fun handleAnswer(sdp: String) {
    val connection = pc ?: return
    connection.setRemoteDescriptionAwait(SessionDescription(SessionDescription.Type.ANSWER, sdp))
    onRemoteDescriptionSet(connection)
  }

  private fun onRemoteDescriptionSet(connection: PeerConnection) {
    remoteDescriptionSet = true
    pendingIce.forEach { connection.addIceCandidate(it) }
    pendingIce.clear()
  }

  private fun handleRemoteIce(candidate: IceCandidate) {
    val connection = pc
    if (remoteDescriptionSet && connection != null) connection.addIceCandidate(candidate) else pendingIce.add(candidate)
  }

  private suspend fun restartIce() {
    val connection = pc ?: return
    connection.restartIce()
    guarded { negotiate() }
  }

  private suspend fun onIceState(state: PeerConnection.IceConnectionState) {
    when (state) {
      PeerConnection.IceConnectionState.CHECKING -> events.onState("connecting")
      PeerConnection.IceConnectionState.CONNECTED, PeerConnection.IceConnectionState.COMPLETED -> {
        iceUp = true
        events.onState("connected")
        sendMediaState()
        evaluateGrace()
      }
      PeerConnection.IceConnectionState.DISCONNECTED -> {
        iceUp = false
        events.onState("reconnecting")
        evaluateGrace()
      }
      PeerConnection.IceConnectionState.FAILED -> {
        iceUp = false
        events.onState("reconnecting")
        evaluateGrace()
        if (isClient && signalingUp) restartIce()
      }
      else -> Unit
    }
  }

  /** Runs one 20s timer while signaling, ICE or the network is down; cancelled when all are back. */
  private fun evaluateGrace() {
    if (signalingUp && iceUp && networkUp) {
      graceJob?.cancel()
      graceJob = null
    } else if (graceJob == null) {
      graceJob = scope.launch {
        delay(GRACE_MS)
        graceJob = null
        events.onFatal("network_lost")
      }
    }
  }

  private val observer = object : PeerConnection.Observer {
    override fun onIceCandidate(candidate: IceCandidate) = submit {
      signaling.send(SignalingMessage.Ice(candidate.sdp, candidate.sdpMid, candidate.sdpMLineIndex))
    }

    override fun onIceConnectionChange(state: PeerConnection.IceConnectionState) = submit { onIceState(state) }

    override fun onTrack(transceiver: RtpTransceiver) {
      val track = transceiver.receiver.track() as? VideoTrack ?: return
      track.setEnabled(true)
      VideoTrackHub.remote = track
    }

    override fun onSignalingChange(state: PeerConnection.SignalingState) = Unit
    override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
    override fun onIceGatheringChange(state: PeerConnection.IceGatheringState) = Unit
    override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>) = Unit
    override fun onAddStream(stream: MediaStream) = Unit
    override fun onRemoveStream(stream: MediaStream) = Unit
    override fun onDataChannel(channel: org.webrtc.DataChannel) = Unit
    override fun onRenegotiationNeeded() = Unit
  }

  private companion object {
    const val TAG = "PeerCall"
    const val STREAM_ID = "peercall"
    const val GRACE_MS = 20_000L
  }
}
