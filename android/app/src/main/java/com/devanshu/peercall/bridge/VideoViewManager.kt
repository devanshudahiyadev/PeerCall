package com.devanshu.peercall.bridge

import android.content.Context
import com.devanshu.peercall.call.RtcEnvironment
import com.devanshu.peercall.call.VideoTrackHub
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import org.webrtc.RendererCommon
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoTrack

/** Renders the local or remote track, re-attaching whenever the track appears or goes away. */
class PeerCallVideoView(context: Context) : SurfaceViewRenderer(context) {
  private var stream = "local"
  private var track: VideoTrack? = null
  private val hubListener: () -> Unit = { rebind() }

  init {
    init(RtcEnvironment.eglBase.eglBaseContext, null)
    setEnableHardwareScaler(true)
    VideoTrackHub.addListener(hubListener)
  }

  fun setStream(value: String) {
    stream = value
    setZOrderMediaOverlay(value == "local")
    rebind()
  }

  fun dispose() {
    VideoTrackHub.removeListener(hubListener)
    synchronized(this) {
      track?.removeSink(this)
      track = null
    }
    release()
  }

  private fun rebind() {
    synchronized(this) {
      val next = VideoTrackHub.get(stream)
      if (next === track) return
      track?.removeSink(this)
      track = next
      if (next == null) clearImage() else next.addSink(this)
    }
  }
}

class VideoViewManager : SimpleViewManager<PeerCallVideoView>() {
  override fun getName() = "PeerCallVideoView"

  override fun createViewInstance(context: ThemedReactContext) = PeerCallVideoView(context).apply {
    setScalingType(RendererCommon.ScalingType.SCALE_ASPECT_FILL)
  }

  @ReactProp(name = "stream")
  fun setStream(view: PeerCallVideoView, stream: String?) = view.setStream(stream ?: "local")

  @ReactProp(name = "mirror")
  fun setMirror(view: PeerCallVideoView, mirror: Boolean) = view.setMirror(mirror)

  @ReactProp(name = "scaleType")
  fun setScaleType(view: PeerCallVideoView, scaleType: String?) = view.setScalingType(
    if (scaleType == "contain") RendererCommon.ScalingType.SCALE_ASPECT_FIT else RendererCommon.ScalingType.SCALE_ASPECT_FILL,
  )

  override fun onDropViewInstance(view: PeerCallVideoView) {
    view.dispose()
    super.onDropViewInstance(view)
  }
}
