package com.devanshu.peercall.call

import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine
import org.webrtc.MediaConstraints
import org.webrtc.PeerConnection
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription

private abstract class SdpResult(private val onFailure: (Throwable) -> Unit) : SdpObserver {
  override fun onCreateSuccess(sdp: SessionDescription?) = Unit
  override fun onSetSuccess() = Unit
  override fun onCreateFailure(error: String?) = onFailure(IllegalStateException("create sdp: $error"))
  override fun onSetFailure(error: String?) = onFailure(IllegalStateException("set sdp: $error"))
}

suspend fun PeerConnection.createOfferAwait(constraints: MediaConstraints): SessionDescription =
  suspendCancellableCoroutine { cont ->
    createOffer(object : SdpResult(cont::resumeWithException) {
      override fun onCreateSuccess(sdp: SessionDescription?) = cont.resume(sdp!!)
    }, constraints)
  }

suspend fun PeerConnection.createAnswerAwait(constraints: MediaConstraints): SessionDescription =
  suspendCancellableCoroutine { cont ->
    createAnswer(object : SdpResult(cont::resumeWithException) {
      override fun onCreateSuccess(sdp: SessionDescription?) = cont.resume(sdp!!)
    }, constraints)
  }

suspend fun PeerConnection.setLocalDescriptionAwait(sdp: SessionDescription) =
  suspendCancellableCoroutine<Unit> { cont ->
    setLocalDescription(object : SdpResult(cont::resumeWithException) {
      override fun onSetSuccess() = cont.resume(Unit)
    }, sdp)
  }

suspend fun PeerConnection.setRemoteDescriptionAwait(sdp: SessionDescription) =
  suspendCancellableCoroutine<Unit> { cont ->
    setRemoteDescription(object : SdpResult(cont::resumeWithException) {
      override fun onSetSuccess() = cont.resume(Unit)
    }, sdp)
  }
