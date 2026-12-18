package com.devanshu.peercall.bridge

import android.os.Build
import com.devanshu.peercall.call.CallCoordinator
import com.devanshu.peercall.call.RtcEnvironment
import com.devanshu.peercall.discovery.NsdHelper
import com.devanshu.peercall.signaling.SignalingClient
import com.devanshu.peercall.signaling.SignalingMessage
import com.devanshu.peercall.signaling.SignalingServer
import com.devanshu.peercall.util.NetworkUtils
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.view.WindowManager
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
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
import kotlinx.coroutines.runBlocking

class PeerCallModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), LifecycleEventListener {

  private class RunningServer(val server: SignalingServer, val info: Map<String, Any?>)

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private var running: RunningServer? = null

  @Volatile private var peerLabel: String? = null

  private val nsd = NsdHelper(reactContext).apply {
    onHostFound = { emit("hostFound", mapOf("name" to it.name, "ip" to it.ip, "port" to it.port, "roomId" to it.roomId)) }
    onHostLost = { emit("hostLost", mapOf("name" to it)) }
    onError = { code, message -> emitError(code, message) }
  }

  private val client = SignalingClient(Build.MODEL).apply {
    onState = { state, attempt, peerName ->
      if (peerName != null) peerLabel = peerName
      emit("connectionState", mapOf("state" to state, "attempt" to attempt, "peerName" to peerName))
      when (state) {
        SignalingClient.State.CONNECTED -> coordinator.onSignalingState(true)
        SignalingClient.State.RECONNECTING -> coordinator.onSignalingState(false)
        SignalingClient.State.FAILED, SignalingClient.State.DISCONNECTED -> coordinator.onSignalingLost("network_lost")
      }
    }
    onError = { code, message -> emitError(code, message) }
    onMessage = { coordinator.onSignal(it) }
  }

  private val coordinator: CallCoordinator = CallCoordinator(reactContext, object : CallCoordinator.Sink {
    override fun emit(event: String, payload: Map<String, Any?>) = this@PeerCallModule.emit(event, payload)

    override fun send(message: SignalingMessage): Boolean = when (coordinator.role) {
      CallCoordinator.Role.HOST -> running?.server?.send(message) ?: false
      CallCoordinator.Role.CLIENT -> client.send(message)
      CallCoordinator.Role.NONE -> false
    }

    override fun peerIp(): String? = running?.server?.peerIp()

    override fun peerName(): String? = peerLabel

    override fun setKeepScreenOn(on: Boolean) {
      reactContext.currentActivity?.runOnUiThread {
        val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        reactContext.currentActivity?.window?.let { if (on) it.addFlags(flag) else it.clearFlags(flag) }
      }
    }
  })

  private val connectivity = reactContext.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
  private val wifiCallback = object : ConnectivityManager.NetworkCallback() {
    override fun onAvailable(network: Network) {
      client.networkAvailable()
      coordinator.onNetworkAvailable()
    }

    override fun onLost(network: Network) = coordinator.onNetworkLost()
  }

  init {
    connectivity.registerNetworkCallback(
      NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build(),
      wifiCallback,
    )
    RtcEnvironment.init(reactContext)
    reactContext.addLifecycleEventListener(this)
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
    coordinator.role = CallCoordinator.Role.CLIENT
    client.connect(ip.trim(), port, roomId.trim().uppercase())
    promise.resolve(null)
  }

  @ReactMethod
  fun disconnect(promise: Promise) {
    runBlocking { coordinator.endCall() }
    client.disconnect()
    promise.resolve(null)
  }

  @ReactMethod
  fun startLocalPreview(promise: Promise) = settle(promise, "preview_failed") { coordinator.startPreview() }

  @ReactMethod
  fun stopLocalPreview(promise: Promise) = settle(promise, "preview_failed") { coordinator.stopPreview() }

  @ReactMethod
  fun startVideoCall(promise: Promise) = settle(promise, "call_failed") { coordinator.startVideoCall() }

  @ReactMethod
  fun acceptCall(promise: Promise) = settle(promise, "call_failed") { coordinator.acceptCall() }

  @ReactMethod
  fun rejectCall(promise: Promise) = settle(promise, "call_failed") { coordinator.rejectCall() }

  @ReactMethod
  fun endCall(promise: Promise) = settle(promise, "call_failed") { coordinator.endCall() }

  @ReactMethod
  fun switchCamera(promise: Promise) = settle(promise, "switch_failed") { coordinator.switchCamera() }

  @ReactMethod
  fun toggleMicrophone(promise: Promise) =
    settle(promise, "toggle_failed") { toMap(coordinator.toggleMicrophone()) }

  @ReactMethod
  fun toggleCamera(promise: Promise) = settle(promise, "toggle_failed") { toMap(coordinator.toggleCamera()) }

  @ReactMethod
  fun addListener(eventName: String) = Unit

  @ReactMethod
  fun removeListeners(count: Int) = Unit

  override fun onHostPause() = coordinator.pause()

  override fun onHostResume() = coordinator.resume()

  override fun onHostDestroy() = Unit

  override fun invalidate() {
    reactContext.removeLifecycleEventListener(this)
    connectivity.unregisterNetworkCallback(wifiCallback)
    runBlocking { coordinator.endCall() }
    coordinator.shutdown()
    stopServer()
    client.release()
    nsd.release()
    scope.cancel()
    RtcEnvironment.dispose()
    super.invalidate()
  }

  @Synchronized
  private fun startServer(ip: String): WritableMap {
    running?.let { return toMap(it.info) }
    coordinator.role = CallCoordinator.Role.HOST
    val server = SignalingServer(Build.MODEL).apply {
      onPeerConnected = { name ->
        peerLabel = name
        emit("connectionState", mapOf("state" to "connected", "peerName" to name))
        coordinator.onSignalingState(true)
      }
      onPeerDisconnected = {
        emit("connectionState", mapOf("state" to "disconnected"))
        coordinator.onSignalingState(false)
      }
      onMessage = { coordinator.onSignal(it) }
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

  private fun settle(promise: Promise, code: String, block: suspend () -> Any?) {
    scope.launch {
      try {
        promise.resolve(block().takeUnless { it == Unit })
      } catch (e: Exception) {
        promise.reject(code, e.message, e)
      }
    }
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
        is Boolean -> map.putBoolean(key, value)
        is Double -> map.putDouble(key, value)
        else -> error("Unsupported payload type for $key")
      }
    }
  }
}
