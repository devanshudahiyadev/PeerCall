package com.devanshu.peercall.discovery

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import java.util.ArrayDeque
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Suppress("DEPRECATION")
class NsdHelper(context: Context) {
  data class HostInfo(val name: String, val ip: String, val port: Int, val roomId: String)

  var onHostFound: ((HostInfo) -> Unit)? = null
  var onHostLost: ((name: String) -> Unit)? = null
  var onError: ((code: String, message: String) -> Unit)? = null

  private val nsd = context.getSystemService(Context.NSD_SERVICE) as NsdManager
  private val multicastLock = (context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager)
    .createMulticastLock("peercall-nsd").apply { setReferenceCounted(false) }
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val lock = Any()

  private var registrationListener: NsdManager.RegistrationListener? = null
  private var discoveryListener: NsdManager.DiscoveryListener? = null
  private var ownServiceName: String? = null

  // NsdManager only allows one resolve at a time; resolveSeq invalidates stale callbacks/timeouts.
  private val resolveQueue = ArrayDeque<NsdServiceInfo>()
  private var resolving = false
  private var resolveSeq = 0

  /** Returns the requested service name; the network may rename it on conflict. */
  fun registerHost(roomId: String, port: Int): String {
    val info = NsdServiceInfo().apply {
      serviceName = "PeerCall · ${Build.MODEL}"
      serviceType = SERVICE_TYPE
      setPort(port)
      setAttribute("roomId", roomId)
    }
    val listener = object : NsdManager.RegistrationListener {
      override fun onServiceRegistered(registered: NsdServiceInfo) {
        ownServiceName = registered.serviceName
      }
      override fun onRegistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
        onError?.invoke("nsd_register_failed", "NSD registration failed ($errorCode)")
      }
      override fun onServiceUnregistered(serviceInfo: NsdServiceInfo) = Unit
      override fun onUnregistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) = Unit
    }
    synchronized(lock) { registrationListener = listener }
    multicastLock.acquire()
    nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener)
    return info.serviceName
  }

  fun unregisterHost() {
    val listener = synchronized(lock) { registrationListener.also { registrationListener = null } } ?: return
    ownServiceName = null
    try {
      nsd.unregisterService(listener)
    } catch (_: IllegalArgumentException) {
    }
    releaseMulticastIfIdle()
  }

  fun startDiscovery() {
    val listener = object : NsdManager.DiscoveryListener {
      override fun onDiscoveryStarted(serviceType: String) = Unit
      override fun onDiscoveryStopped(serviceType: String) = Unit
      override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
        onError?.invoke("nsd_discovery_failed", "NSD discovery failed ($errorCode)")
        stopDiscovery()
      }
      override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) = Unit
      override fun onServiceFound(serviceInfo: NsdServiceInfo) {
        if (serviceInfo.serviceName == ownServiceName) return
        synchronized(lock) { resolveQueue.add(serviceInfo) }
        resolveNext()
      }
      override fun onServiceLost(serviceInfo: NsdServiceInfo) {
        synchronized(lock) { resolveQueue.removeAll { it.serviceName == serviceInfo.serviceName } }
        onHostLost?.invoke(serviceInfo.serviceName)
      }
    }
    synchronized(lock) {
      if (discoveryListener != null) return
      discoveryListener = listener
    }
    multicastLock.acquire()
    nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
  }

  fun stopDiscovery() {
    val listener = synchronized(lock) {
      resolveQueue.clear()
      resolving = false
      resolveSeq++
      discoveryListener.also { discoveryListener = null }
    } ?: return
    try {
      nsd.stopServiceDiscovery(listener)
    } catch (_: IllegalArgumentException) {
    }
    releaseMulticastIfIdle()
  }

  fun release() {
    unregisterHost()
    stopDiscovery()
    scope.cancel()
  }

  private fun resolveNext() {
    val info: NsdServiceInfo
    val id: Int
    synchronized(lock) {
      if (resolving || discoveryListener == null) return
      info = resolveQueue.poll() ?: return
      resolving = true
      id = ++resolveSeq
    }
    scope.launch {
      delay(RESOLVE_TIMEOUT_MS)
      finishResolve(id)
    }
    try {
      nsd.resolveService(info, object : NsdManager.ResolveListener {
        override fun onResolveFailed(serviceInfo: NsdServiceInfo, errorCode: Int) = finishResolve(id)
        override fun onServiceResolved(serviceInfo: NsdServiceInfo) {
          if (synchronized(lock) { id == resolveSeq && resolving }) emitResolved(serviceInfo)
          finishResolve(id)
        }
      })
    } catch (e: Exception) {
      finishResolve(id)
    }
  }

  private fun finishResolve(id: Int) {
    synchronized(lock) {
      if (id != resolveSeq || !resolving) return
      resolving = false
    }
    resolveNext()
  }

  private fun emitResolved(info: NsdServiceInfo) {
    val ip = info.host?.hostAddress?.substringBefore('%') ?: return
    val roomId = info.attributes["roomId"]?.let { String(it, Charsets.UTF_8) } ?: return
    onHostFound?.invoke(HostInfo(info.serviceName, ip, info.port, roomId))
  }

  private fun releaseMulticastIfIdle() {
    val idle = synchronized(lock) { registrationListener == null && discoveryListener == null }
    if (idle && multicastLock.isHeld) multicastLock.release()
  }

  private companion object {
    const val SERVICE_TYPE = "_peercall._tcp"
    const val RESOLVE_TIMEOUT_MS = 5_000L
  }
}
