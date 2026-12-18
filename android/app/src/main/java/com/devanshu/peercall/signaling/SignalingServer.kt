package com.devanshu.peercall.signaling

import android.os.SystemClock
import java.io.IOException
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.security.SecureRandom
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Host side: one client at a time. Single-use: create a new instance after [stop]. */
class SignalingServer(private val hostName: String) {
  data class Started(val port: Int, val roomId: String)

  var onPeerConnected: ((peerName: String) -> Unit)? = null
  var onPeerDisconnected: ((reason: String) -> Unit)? = null
  var onMessage: ((SignalingMessage) -> Unit)? = null

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val lock = Any()
  private var serverSocket: ServerSocket? = null
  private var roomId = ""
  private var peer: LineConnection? = null
  private var peerClientId: String? = null

  // A client whose connection died (no clean close) keeps its place while it reconnects.
  private var reservedClientId: String? = null
  private var reservedUntil = 0L

  fun start(): Started {
    check(serverSocket == null) { "already started" }
    val socket = bind()
    serverSocket = socket
    roomId = generateRoomId()
    scope.launch { acceptLoop(socket) }
    return Started(socket.localPort, roomId)
  }

  fun send(message: SignalingMessage): Boolean {
    val target = synchronized(lock) { peer }
    return target?.send(message) ?: false
  }

  fun peerIp(): String? = synchronized(lock) { peer }?.remoteIp

  fun stop() {
    try {
      serverSocket?.close()
    } catch (_: IOException) {
    }
    serverSocket = null
    synchronized(lock) { peer }?.close("local")
    scope.cancel()
  }

  private fun bind(): ServerSocket {
    for (port in FIRST_PORT..LAST_PORT) {
      val socket = ServerSocket()
      try {
        socket.reuseAddress = true
        socket.bind(InetSocketAddress(port))
        return socket
      } catch (e: IOException) {
        socket.close()
      }
    }
    throw IOException("No free port in $FIRST_PORT-$LAST_PORT")
  }

  private fun acceptLoop(socket: ServerSocket) {
    while (true) {
      val accepted = try {
        socket.accept()
      } catch (e: IOException) {
        return
      }
      handleSocket(accepted)
    }
  }

  private fun handleSocket(socket: java.net.Socket) {
    val conn = LineConnection(socket)
    conn.onMessage = { message -> onConnectionMessage(conn, message) }
    conn.onClosed = { reason -> onConnectionClosed(conn, reason) }
    conn.start()
    scope.launch {
      delay(JOIN_TIMEOUT_MS)
      if (!isPeer(conn)) conn.close("join_timeout")
    }
  }

  private fun onConnectionMessage(conn: LineConnection, message: SignalingMessage) {
    when {
      message is SignalingMessage.Join -> handleJoin(conn, message)
      isPeer(conn) -> onMessage?.invoke(message)
    }
  }

  private fun handleJoin(conn: LineConnection, join: SignalingMessage.Join) {
    if (join.roomId != roomId) return reject(conn, "wrong_room")
    val busy: Boolean
    val replaced: LineConnection?
    synchronized(lock) {
      val held = reservedClientId != null &&
        reservedClientId != join.clientId &&
        SystemClock.elapsedRealtime() < reservedUntil
      busy = (peer != null && peerClientId != join.clientId) || (peer == null && held)
      replaced = if (busy || peer === conn) null else peer
      if (!busy) {
        peer = conn
        peerClientId = join.clientId
        reservedClientId = null
      }
    }
    if (busy) return reject(conn, "room_busy")
    replaced?.close("replaced")
    conn.send(SignalingMessage.Joined(hostName))
    onPeerConnected?.invoke(join.name)
  }

  private fun reject(conn: LineConnection, reason: String) {
    conn.send(SignalingMessage.JoinError(reason))
    // Let the error reach the client before the socket closes.
    scope.launch {
      delay(REJECT_LINGER_MS)
      conn.close("rejected")
    }
  }

  private fun onConnectionClosed(conn: LineConnection, reason: String) {
    val wasPeer = synchronized(lock) {
      if (peer === conn) {
        if (reason in DEAD_CONNECTION_REASONS) {
          reservedClientId = peerClientId
          reservedUntil = SystemClock.elapsedRealtime() + RESERVE_MS
        }
        peer = null
        peerClientId = null
        true
      } else {
        false
      }
    }
    if (wasPeer) onPeerDisconnected?.invoke(reason)
  }

  private fun isPeer(conn: LineConnection) = synchronized(lock) { peer === conn }

  private fun generateRoomId(): String {
    val random = SecureRandom()
    val chars = CharArray(6) { ROOM_ALPHABET[random.nextInt(ROOM_ALPHABET.length)] }
    return String(chars, 0, 3) + "-" + String(chars, 3, 3)
  }

  private companion object {
    const val FIRST_PORT = 8890
    const val LAST_PORT = 8899
    const val ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    const val JOIN_TIMEOUT_MS = 5_000L
    const val REJECT_LINGER_MS = 300L
    const val RESERVE_MS = 30_000L
    val DEAD_CONNECTION_REASONS = setOf("timeout", "error")
  }
}
