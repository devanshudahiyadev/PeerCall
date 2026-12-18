package com.devanshu.peercall.signaling

import android.os.SystemClock
import java.io.BufferedReader
import java.io.BufferedWriter
import java.io.IOException
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.Socket
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Newline-delimited JSON over a [Socket]. Set [onMessage]/[onClosed] before [start].
 * [send] does blocking I/O, so call it off the main thread. Ping/pong are handled
 * internally and never reach [onMessage].
 */
class LineConnection(private val socket: Socket) {
  var onMessage: ((SignalingMessage) -> Unit)? = null
  var onClosed: ((reason: String) -> Unit)? = null

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val closed = AtomicBoolean(false)
  private val writeLock = Any()
  private val writer = BufferedWriter(OutputStreamWriter(socket.getOutputStream(), Charsets.UTF_8))

  val remoteIp: String?
    get() = (socket.remoteSocketAddress as? java.net.InetSocketAddress)?.address?.hostAddress

  @Volatile private var lastInbound = SystemClock.elapsedRealtime()

  fun start() {
    socket.tcpNoDelay = true
    scope.launch { readLoop() }
    scope.launch { heartbeatLoop() }
  }

  fun send(message: SignalingMessage): Boolean {
    if (closed.get()) return false
    return try {
      synchronized(writeLock) {
        writer.write(message.toLine())
        writer.write("\n")
        writer.flush()
      }
      true
    } catch (e: IOException) {
      close("error")
      false
    }
  }

  fun close(reason: String) {
    if (!closed.compareAndSet(false, true)) return
    scope.cancel()
    try {
      socket.close()
    } catch (_: IOException) {
    }
    onClosed?.invoke(reason)
  }

  private fun readLoop() {
    try {
      val reader = BufferedReader(InputStreamReader(socket.getInputStream(), Charsets.UTF_8))
      while (true) {
        val line = reader.readLine() ?: break
        lastInbound = SystemClock.elapsedRealtime()
        when (val message = SignalingMessage.parse(line)) {
          null, SignalingMessage.Pong -> Unit
          SignalingMessage.Ping -> send(SignalingMessage.Pong)
          else -> onMessage?.invoke(message)
        }
      }
      close("remote_closed")
    } catch (e: Exception) {
      close("error")
    }
  }

  private suspend fun heartbeatLoop() {
    while (!closed.get()) {
      delay(PING_INTERVAL_MS)
      if (SystemClock.elapsedRealtime() - lastInbound > IDLE_TIMEOUT_MS) {
        close("timeout")
        return
      }
      send(SignalingMessage.Ping)
    }
  }

  private companion object {
    const val PING_INTERVAL_MS = 3_000L
    const val IDLE_TIMEOUT_MS = 10_000L
  }
}
