package com.devanshu.peercall.signaling

import org.json.JSONException
import org.json.JSONObject

sealed class SignalingMessage(val type: String) {
  data class Join(val roomId: String, val clientId: String, val name: String) : SignalingMessage("join")
  data class Joined(val peerName: String) : SignalingMessage("joined")
  data class JoinError(val reason: String) : SignalingMessage("join_error")
  data class CallRequest(val name: String) : SignalingMessage("call_request")
  data object CallAccept : SignalingMessage("call_accept")
  data class CallReject(val reason: String?) : SignalingMessage("call_reject")
  data class Offer(val sdp: String) : SignalingMessage("offer")
  data class Answer(val sdp: String) : SignalingMessage("answer")
  data class Ice(val candidate: String, val sdpMid: String?, val sdpMLineIndex: Int) : SignalingMessage("ice")
  data class MediaState(val audio: Boolean, val video: Boolean) : SignalingMessage("media_state")
  data object EndCall : SignalingMessage("end_call")
  data object Ping : SignalingMessage("ping")
  data object Pong : SignalingMessage("pong")

  fun toJson(): JSONObject {
    val o = JSONObject().put("type", type)
    when (this) {
      is Join -> o.put("roomId", roomId).put("clientId", clientId).put("name", name)
      is Joined -> o.put("peerName", peerName)
      is JoinError -> o.put("reason", reason)
      is CallRequest -> o.put("name", name)
      is CallReject -> o.put("reason", reason)
      is Offer -> o.put("sdp", sdp)
      is Answer -> o.put("sdp", sdp)
      is Ice -> o.put("candidate", candidate).put("sdpMid", sdpMid).put("sdpMLineIndex", sdpMLineIndex)
      is MediaState -> o.put("audio", audio).put("video", video)
      CallAccept, EndCall, Ping, Pong -> Unit
    }
    return o
  }

  fun toLine(): String = toJson().toString()

  companion object {
    /** Returns null for malformed JSON, unknown types or missing required fields. */
    fun parse(line: String): SignalingMessage? = try {
      val o = JSONObject(line)
      when (o.getString("type")) {
        "join" -> Join(o.getString("roomId"), o.getString("clientId"), o.getString("name"))
        "joined" -> Joined(o.getString("peerName"))
        "join_error" -> JoinError(o.getString("reason"))
        "call_request" -> CallRequest(o.getString("name"))
        "call_accept" -> CallAccept
        "call_reject" -> CallReject(o.nullableString("reason"))
        "offer" -> Offer(o.getString("sdp"))
        "answer" -> Answer(o.getString("sdp"))
        "ice" -> Ice(o.getString("candidate"), o.nullableString("sdpMid"), o.getInt("sdpMLineIndex"))
        "media_state" -> MediaState(o.getBoolean("audio"), o.getBoolean("video"))
        "end_call" -> EndCall
        "ping" -> Ping
        "pong" -> Pong
        else -> null
      }
    } catch (e: JSONException) {
      null
    }

    private fun JSONObject.nullableString(key: String): String? = if (isNull(key)) null else getString(key)
  }
}
