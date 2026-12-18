package com.devanshu.peercall.bridge

import android.os.Build
import com.devanshu.peercall.discovery.NsdHelper
import com.devanshu.peercall.signaling.SignalingClient
import com.devanshu.peercall.signaling.SignalingServer
import com.devanshu.peercall.util.NetworkUtils
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class PeerCallModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private class RunningServer(val server: SignalingServer, val info: Map<String, Any?>)

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private var running: RunningServer? = null

  private val nsd = NsdHelper(reactContext).apply {
    onHostFound = { emit("hostFound", mapOf("name" to it.name, "ip" to it.ip, "port" to it.port, "roomId" to it.roomId)) }
    onHostLost = { emit("hostLost", mapOf("name" to it)) }
    onError = { code, message -> emitError(code, message) }
  }

  private val client = SignalingClient(Build.MODEL).apply {
    onState = { state, attempt, peerName ->
      emit("connectionState", mapOf("state" to state, "attempt" to attempt, "peerName" to peerName))
    }
    onError = { code, message -> emitError(code, message) }
  }

  override fun getName() = "PeerCall"

  @ReactMethod
  fun startLocalServer(promise: Promise) {
    scope.launch {
      try {
        val ip = NetworkUtils.localIpv4()
        if (ip == null) {
          promise.reject("no_network", "Not connected to Wi-Fi or a hotspot")
        } else {
          promise.resolve(startServer(ip))
        }
      } catch (e: Exception) {
        promise.reject("start_failed", e.message, e)
      }
    }
  }

  @ReactMethod
  fun stopLocalServer(promise: Promise) {
    scope.launch {
      stopServer()
      promise.resolve(null)
    }
  }

  @ReactMethod
  fun startDiscovery(promise: Promise) {
    try {
      nsd.startDiscovery()
      promise.resolve(null)
    } catch (e: Exception) {
      promise.reject("discovery_failed", e.message, e)
    }
  }

  @ReactMethod
  fun stopDiscovery(promise: Promise) {
    nsd.stopDiscovery()
    promise.resolve(null)
  }

  @ReactMethod
  fun connectToHost(ip: String, port: Int, roomId: String, promise: Promise) {
    client.connect(ip.trim(), port, roomId.trim().uppercase())
    promise.resolve(null)
  }

  @ReactMethod
  fun disconnect(promise: Promise) {
    client.disconnect()
    promise.resolve(null)
  }

  @ReactMethod
  fun addListener(eventName: String) = Unit

  @ReactMethod
  fun removeListeners(count: Int) = Unit

  override fun invalidate() {
    stopServer()
    client.release()
    nsd.release()
    scope.cancel()
    super.invalidate()
  }

  @Synchronized
  private fun startServer(ip: String): WritableMap {
    running?.let { return toMap(it.info) }
    val server = SignalingServer(Build.MODEL).apply {
      onPeerConnected = { name -> emit("connectionState", mapOf("state" to "connected", "peerName" to name)) }
      onPeerDisconnected = { emit("connectionState", mapOf("state" to "disconnected")) }
    }
    val started = server.start()
    val serviceName = try {
      nsd.registerHost(started.roomId, started.port)
    } catch (e: Exception) {
      server.stop()
      throw e
    }
    val info = mapOf("ip" to ip, "port" to started.port, "roomId" to started.roomId, "serviceName" to serviceName)
    running = RunningServer(server, info)
    emit("serverState", mapOf("state" to "started") + info)
    return toMap(info)
  }

  @Synchronized
  private fun stopServer() {
    val current = running ?: return
    running = null
    nsd.unregisterHost()
    current.server.stop()
    emit("serverState", mapOf("state" to "stopped"))
  }

  private fun emitError(code: String, message: String) = emit("error", mapOf("code" to code, "message" to message))

  private fun emit(event: String, payload: Map<String, Any?>) {
    if (!reactContext.hasActiveReactInstance()) return
    reactContext.emitDeviceEvent("PeerCall:$event", toMap(payload))
  }

  private fun toMap(values: Map<String, Any?>): WritableMap = Arguments.createMap().also { map ->
    values.forEach { (key, value) ->
      when (value) {
        null -> Unit
        is String -> map.putString(key, value)
        is Int -> map.putInt(key, value)
        is Double -> map.putDouble(key, value)
        else -> error("Unsupported payload type for $key")
      }
    }
  }
}
