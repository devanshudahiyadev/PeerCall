package com.devanshu.peercall.call

import java.util.concurrent.CopyOnWriteArrayList
import org.webrtc.VideoTrack

/**
 * Where native views find the current tracks. Setting a track to null notifies views
 * synchronously, so they drop their sinks before the owner disposes the track.
 */
object VideoTrackHub {
  private val listeners = CopyOnWriteArrayList<() -> Unit>()

  @Volatile var local: VideoTrack? = null
    set(value) {
      field = value
      listeners.forEach { it() }
    }

  @Volatile var remote: VideoTrack? = null
    set(value) {
      field = value
      listeners.forEach { it() }
    }

  fun get(stream: String): VideoTrack? = if (stream == "remote") remote else local

  fun addListener(listener: () -> Unit) {
    listeners.add(listener)
  }

  fun removeListener(listener: () -> Unit) {
    listeners.remove(listener)
  }
}
