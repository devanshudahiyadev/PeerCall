# Connection handling and lifecycle management

This document describes how PeerCall detects a broken connection, repairs it, behaves when the app leaves the foreground, and releases what it holds. The numbers below are the constants in the Kotlin source.

## Signaling connection

### Framing and heartbeat

`LineConnection` wraps one TCP socket. It reads one JSON object per line on an IO coroutine and writes with a synchronized `send()`.

| Behaviour | Value |
| --- | --- |
| Ping sent every | 3 seconds |
| Close if nothing received for | 10 seconds (reason `timeout`) |
| `ping` handling | answered with `pong` inside `LineConnection`, never forwarded to the app |
| Close reasons | `remote_closed` (end of stream), `error` (I/O error), `timeout`, `local`, `replaced`, `rejected`, `join_timeout`, `handshake_failed` |

`close()` is idempotent: it flips an atomic flag, cancels the connection's coroutine scope, closes the socket and calls `onClosed` once.

### Joining

- The host binds the first free port in **8890 to 8899** and generates a six-character room ID from the alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0`, `O`, `1`, `I`), shown as `XXX-XXX`.
- A new socket that does not send a valid `join` within **5 seconds** is closed (`join_timeout`).
- A wrong room ID gets `join_error {wrong_room}`. A second client with a different `clientId` while one is connected gets `join_error {room_busy}`. Rejected sockets are closed after a 300 ms linger so the error reaches the client.
- A `join` with the **same `clientId`** replaces the old socket. This is how reconnection works.

### Client connect and reconnect

| Step | Timeout / delay |
| --- | --- |
| First TCP connect | 5 seconds |
| Wait for `joined` | 5 seconds |
| TCP connect while reconnecting | 2 seconds (a LAN connect is instant; a longer wait would only hide a dead network) |
| Reconnect backoff before each attempt | 1 s, 2 s, 4 s, 8 s, 8 s (5 attempts) |

When an established connection closes without the user asking for it, `SignalingClient` emits `reconnecting` with the attempt number and rejoins the same room with the same `clientId`. After five failed attempts it emits `failed`, and the UI returns to Join. `disconnect()` is user-initiated and never retries. A `join_error` during a retry (for example `wrong_room`) is final.

The backoff wait is cut short by the Wi-Fi `NetworkCallback`: when the network comes back, `onAvailable` nudges the client and it retries immediately instead of finishing the wait.

### Host side of a drop

When the host loses a client socket it emits `connectionState disconnected` and clears the slot. If the socket died without a clean close (`timeout` or `error`), the host **reserves the room for that `clientId` for 30 seconds**: a different client is refused with `room_busy` during that window, while the original client can rejoin.

## Media connection

### ICE and the grace period

There are no ICE servers; candidates are host candidates only and gathering is continual. `CallManager` maps ICE connection states to the call state shown in the UI:

| ICE state | Call state |
| --- | --- |
| CHECKING | `connecting` |
| CONNECTED / COMPLETED | `connected` |
| DISCONNECTED | `reconnecting` |
| FAILED | `reconnecting`, and the client restarts ICE |

One **20 second grace timer** covers three conditions: signaling up, ICE up, and the Wi-Fi network up. It starts when any of them goes down (if it is not already running) and is cancelled when all three are up again. If it fires, the call ends with reason `network_lost`, which the UI shows as "Call dropped — connection lost". Using one timer means a signaling drop and an ICE drop at the same moment can never produce two timers or a double hang-up.

The Wi-Fi `NetworkCallback` registered in `PeerCallModule` feeds the third condition: `onLost` during a call moves the UI to `reconnecting` immediately, and `onAvailable` re-checks the other two.

### ICE restart

- The **client** restarts ICE: `restartIce()` followed by a new offer. This happens when ICE reports FAILED while signaling is up, when signaling comes back while ICE is down, and when the network returns while ICE is down.
- The **host** never initiates. On an offer it reuses the existing `PeerConnection` (`setRemoteDescription` then `createAnswer`) and only creates one if none exists.
- Remote ICE candidates that arrive before the remote description is set are queued and flushed afterwards.
- All `CallManager` operations run one at a time on a single thread (`peercall-rtc`), including WebRTC callbacks, so negotiation steps cannot interleave.

### Ending the call

A call ends with one of these reasons, mapped to a message by the JS layer: `hangup` / `remote_hangup` → "Call ended", `declined` → "Call declined", `network_lost` → "Call dropped — connection lost". Other reasons (`error`, `signaling_lost`, `negotiation_failed`) show "Call ended". Ending is idempotent on both sides.

## Background and foreground

`PeerCallModule` implements `LifecycleEventListener` and forwards pause and resume to `CallCoordinator`.

| App state | Behaviour |
| --- | --- |
| Backgrounded during a call | Camera capture stops (the camera is freed). A `media_state {video: false}` message tells the other side, which shows "camera is off". Audio keeps flowing through the foreground service. |
| Foregrounded again | Capture resumes if the user had not turned the camera off, and `media_state` is sent again. Video resumes without re-accepting the call. |
| Backgrounded while ringing | Capture is paused and resumed the same way. |
| Backgrounded with no call (for example the client-room preview) | The local preview is released. When the app returns to the foreground, the client room restarts it. |

The camera pause is by design. It frees the camera for other apps, and stays correct on Android 14 and later where camera use from the background is restricted.

## Foreground service

`CallService` keeps the process, microphone and network alive while the call is in the background.

- **Started** by `CallCoordinator` when the call state becomes `connected` (the app is in the foreground at that moment, which Android 14 requires). **Stopped** on every call-end path: hang-up, remote hang-up, declined, `network_lost`, errors, and module shutdown.
- On API 30 and later it enters the foreground with type `camera|microphone` through `ServiceCompat.startForeground`. The manifest declares the same type, and `FOREGROUND_SERVICE_CAMERA` and `FOREGROUND_SERVICE_MICROPHONE`.
- The ongoing notification reads **"PeerCall · In call with X"**, shows a chronometer, opens the app when tapped, and has an **End** action that hangs up through the coordinator.
- The notification channel (`peercall_call`, low importance) is created once.
- If `POST_NOTIFICATIONS` is denied the service still runs and the notification is simply hidden. If starting the service is refused by the system, the error is logged and the call continues without it.

## Audio

`AudioController` starts when the call starts and stops when it ends.

- **Start:** request audio focus (`AudioFocusRequest` with `USAGE_VOICE_COMMUNICATION` on API 26+, the legacy call below that), set `MODE_IN_COMMUNICATION`, route to the speaker (`setCommunicationDevice` on API 31+, `isSpeakerphoneOn` before), and register a receiver for `ACTION_AUDIO_BECOMING_NOISY`.
- **Focus loss** (`AUDIOFOCUS_LOSS`, `AUDIOFOCUS_LOSS_TRANSIENT`): remember the current microphone state, mute the microphone, and report the new `mediaState`.
- **Focus gain:** restore the remembered microphone state. A permanent loss (for example another app starts playing audio) has no matching gain event, so the microphone stays muted until the user unmutes it.
- **Headset unplugged** (`ACTION_AUDIO_BECOMING_NOISY`): the speaker is selected again.
- **Stop:** abandon focus, `MODE_NORMAL`, speaker off, unregister the receiver. Idempotent.

## Permissions

| Situation | Behaviour |
| --- | --- |
| Before hosting, or before starting a call | `usePermissions` requests camera and microphone (and notifications on Android 13+). If camera or microphone is not granted, the **Permissions** screen is shown with a status row for each, **Open Settings** (`Linking.openSettings()`) and **Try again**. |
| "Don't ask again" | Android reports it as a denied result. The hook remembers it as `blocked` for that session so the screen can say so. |
| Returning from Settings | `usePermissions` re-checks on every `AppState` change to `active`, and the Permissions screen continues on its own once both are granted. |
| Native failure | Before opening the camera, `CallCoordinator` checks both permissions. A `SecurityException`, a camera access error, or a camera error or disconnect reported by the capturer emits `error {code: "PERMISSION_DENIED"}`, ends the call cleanly (the peer is told) and releases the camera. |
| JS reaction | `CallRouter` sees `PERMISSION_DENIED` and opens the Permissions screen. If the permissions are still granted (the camera is in use by another app, or blocked by policy) the screen says "Camera or microphone unavailable" and stays put instead of bouncing back, so the preview does not retry in a loop. |
| Revoking a permission in system settings while the app runs | Android kills the app process. On relaunch the app starts on Home, and the peer's call ends after the 20 second grace period. |

## Resource release

Nothing is started without a matching stop, and every stop is idempotent.

### End of a call (`CallCoordinator.finish`)

1. Send `end_call` to the peer (when the end was local).
2. Mark the phase idle.
3. `CallManager.release()`:
   1. close the operation queue and cancel its coroutine scope (this also cancels the grace timer);
   2. clear the remote track from `VideoTrackHub`, so video views drop their sinks first;
   3. close and dispose the `PeerConnection`;
   4. `LocalMedia.release()`: clear the local track from the hub, stop capture, dispose the capturer, the video track, the video source, the audio track, the audio source and the texture helper, in that order;
   5. shut down the `peercall-rtc` thread;
   6. log `resources released` (tag `PeerCall`).
4. Stop `AudioController` (focus, audio mode, speaker, receiver).
5. Stop `CallService`.
6. Clear `FLAG_KEEP_SCREEN_ON`.
7. Emit `callEnded {reason}`.

### Other stops

- **Stop server / leave the host lobby:** unregister the NSD service, close the server socket and the client socket, cancel the server's coroutine scope. The port is free again.
- **Disconnect / leave Join:** stop NSD discovery, close the client socket, cancel the client's jobs. The multicast lock is released when neither registration nor discovery is active.
- **Video view removed:** `onDropViewInstance` removes the hub listener and the sink and releases the renderer.
- **Module `invalidate()`** (app reload or teardown): remove the lifecycle listener and the network callback, end any call, shut down the coordinator (audio, service, thread), stop the server, release the client and NSD helper, cancel the module scope, then dispose the shared `PeerConnectionFactory`, audio device module and EGL context. `RtcEnvironment` is created once on first use and disposed only here.

To watch it happen: `adb logcat -s PeerCall` shows `resources released` after each call. After leaving the screens, the process keeps only its long-lived threads (the coordinator thread and WebRTC's shared worker); the camera, audio focus, foreground service, multicast lock and the listening port are all released.

## How duplicate listeners are prevented

**JavaScript**

- `useNativeEvents` is mounted exactly once, in `App`. It calls `PeerCallNative.subscribe()` once.
- `subscribe()` registers one listener per event name and returns **one** function that removes all of them. The hook returns that function from its effect cleanup, so Fast Refresh and unmounts remove the listeners before the effect runs again.
- It is the only writer of native-driven state (server, connection, call, media, errors, notices). Screens read the store and issue commands; they do not subscribe.
- The only other listeners are two `AppState` subscriptions (permission re-check, client-room preview restart). They only touch UI, and each is removed in its effect cleanup. Timers (the copy-confirmation reset, the toast, the call timer) are cleared on unmount.

**Kotlin**

- The module has no listener lists to grow. Its callbacks (`SignalingServer`, `SignalingClient`, `NsdHelper`, `CallCoordinator`) are assigned once in the module's constructor, and `addListener` / `removeListeners` are deliberate no-ops (they exist only because `NativeEventEmitter` calls them).
- The Wi-Fi `NetworkCallback` and the `LifecycleEventListener` are each registered once and unregistered in `invalidate()`. The one network callback serves both signaling reconnect and the in-call logic.
- `VideoTrackHub` listeners are added when a video view is created and removed when it is dropped.
- A second `startLocalServer` while the server is running returns the existing server instead of starting another.
