package com.devanshu.peercall.util

import java.net.Inet4Address
import java.net.NetworkInterface

object NetworkUtils {
  private val PREFERRED = listOf("wlan", "ap", "swlan")
  private val MOBILE = listOf("rmnet", "ccmni", "pdp", "v4-")

  /** Site-local IPv4 of the Wi-Fi or hotspot interface, or null when neither is up. */
  fun localIpv4(): String? {
    val candidates = NetworkInterface.getNetworkInterfaces().toList()
      .filter { it.isUp && !it.isLoopback }
      .flatMap { nif ->
        nif.inetAddresses.toList()
          .filter { it is Inet4Address && it.isSiteLocalAddress }
          .map { nif.name to it.hostAddress }
      }
    return (candidates.firstOrNull { (name, _) -> PREFERRED.any(name::startsWith) }
      ?: candidates.firstOrNull { (name, _) -> MOBILE.none(name::startsWith) })?.second
  }
}
