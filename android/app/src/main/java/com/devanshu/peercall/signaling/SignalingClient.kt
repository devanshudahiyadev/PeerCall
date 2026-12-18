package com.devanshu.peercall.signaling

import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.util.UUID
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/** Client side. Reusable across [connect] calls; [clientId] stays the same for the session. */
class SignalingClient(private val deviceName: String) {
  object State {
    const val CONNECTING = "connecting"
    const val CONNECTED = "connected"
    const val RECONNECTING = "reconnecting"
    const val DISCONNECTED = "disconnected"
    const val FAILED = "failed"
  }

  var onState: ((state: String, attempt: Int?, peerName: String?) -> Unit)? = null
  var onError: ((code: String, message: String) -> Unit)? = null
  var onMessage: ((SignalingMessage) -> Unit)? = null

  private sealed interface Outcome {
    class Ok(val conn: LineConnection, val peerName: String) : Outcome
    class Rejected(val reason: String) : Outcome
    class Unreachable(val message: String) : Outcome
  }

  private data class Target(val ip: String, val port: Int, val roomId: String)

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val clientId = UUID.randomUUID().toString()

  // Signalled when the network comes back, so a reconnect does not sit out the rest of its backoff.
  private val networkKick = Channel<Unit>(Channel.CONFLATED)

  @Volatile private var userClosed = false
  @Volatile private var current: LineConnection? = null
  @Volatile private var pendingSocket: Socket? = null
  private var job: Job? = null
  private var target = Target("", 0, "")

  @Synchronized
  fun connect(ip: String, port: Int, roomId: String) {
    teardown()
    userClosed = false
    target = Target(ip, port, roomId)
    job = scope.launch {
      emit(State.CONNECTING)
      when (val outcome = establish()) {
        is Outcome.Ok -> adopt(outcome)
        is Outcome.Rejected -> {
          onError?.invoke("join_error", outcome.reason)
          emit(State.FAILED)
        }
        is Outcome.Unreachable -> {
          onError?.invoke("connect_failed", outcome.message)
          emit(State.FAILED)
        }
      }
    }
  }

  fun networkAvailable() {
    networkKick.trySend(Unit)
  }

  fun send(message: SignalingMessage): Boolean = current?.send(message) ?: false

  /** User-initiated: no retry. */
  @Synchronized
  fun disconnect() {
    teardown()
    emit(State.DISCONNECTED)
  }

  @Synchronized
  fun release() {
    teardown()
    scope.cancel()
  }

  private fun teardown() {
    userClosed = true
    job?.cancel()
    job = null
    try {
      pendingSocket?.close()
    } catch (_: IOException) {
    }
    current?.let {
      current = null
      it.close("local")
    }
  }

  @Synchronized
  private fun adopt(ok: Outcome.Ok) {
    if (userClosed) {
      ok.conn.close("local")
      return
    }
    current = ok.conn
    emit(State.CONNECTED, peerName = ok.peerName)
  }

  @Synchronized
  private fun handleClosed(conn: LineConnection) {
    if (userClosed || current !== conn) return
    current = null
    job = scope.launch { reconnect() }
  }

  private suspend fun reconnect() {
    networkKick.tryReceive()
    for ((index, wait) in BACKOFF_MS.withIndex()) {
      emit(State.RECONNECTING, attempt = index + 1)
      withTimeoutOrNull(wait) { networkKick.receive() }
      when (val outcome = establish(RECONNECT_CONNECT_TIMEOUT_MS)) {
        is Outcome.Ok -> return adopt(outcome)
        is Outcome.Rejected -> {
          onError?.invoke("join_error", outcome.reason)
          return emit(State.FAILED)
        }
        is Outcome.Unreachable -> Unit
      }
    }
    emit(State.FAILED)
  }

  private suspend fun establish(connectTimeoutMs: Int = CONNECT_TIMEOUT_MS): Outcome {
    val t = target
    val socket = Socket()
    pendingSocket = socket
    try {
      socket.connect(InetSocketAddress(t.ip, t.port), connectTimeoutMs)
    } catch (e: IOException) {
      socket.close()
      return Outcome.Unreachable(e.message ?: "connect failed")
    } finally {
      pendingSocket = null
    }

    val handshake = CompletableDeferred<SignalingMessage?>()
    val conn = LineConnection(socket)
    conn.onMessage = { message ->
      if (handshake.isCompleted) {
        onMessage?.invoke(message)
      } else if (message is SignalingMessage.Joined || message is SignalingMessage.JoinError) {
        handshake.complete(message)
      }
    }
    conn.onClosed = {
      handshake.complete(null)
      handleClosed(conn)
    }
    conn.start()
    try {
      conn.send(SignalingMessage.Join(t.roomId, clientId, deviceName))
      return when (val reply = withTimeoutOrNull(HANDSHAKE_TIMEOUT_MS) { handshake.await() }) {
        is SignalingMessage.Joined -> Outcome.Ok(conn, reply.peerName)
        is SignalingMessage.JoinError -> {
          conn.close("rejected")
          Outcome.Rejected(reply.reason)
        }
        else -> {
          conn.close("handshake_failed")
          Outcome.Unreachable("No reply from host")
        }
      }
    } catch (e: CancellationException) {
      conn.close("local")
      throw e
    }
  }

  private fun emit(state: String, attempt: Int? = null, peerName: String? = null) {
    onState?.invoke(state, attempt, peerName)
  }

  private companion object {
    const val CONNECT_TIMEOUT_MS = 5_000
    const val RECONNECT_CONNECT_TIMEOUT_MS = 2_000
    const val HANDSHAKE_TIMEOUT_MS = 5_000L
    val BACKOFF_MS = longArrayOf(1_000, 2_000, 4_000, 8_000, 8_000)
  }
}
