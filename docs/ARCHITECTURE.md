# Architecture

PeerCall is split along one rule: **React Native draws the UI and holds UI state; Kotlin owns everything that touches the network, the camera, the microphone or WebRTC.** JavaScript sends commands to Kotlin through a native module and learns what happened through native events.

## Component diagram

```mermaid
flowchart TB
  subgraph JS["React Native (TypeScript)"]
    Screens["Screens<br/>features/*Screen + *View"]
    Router["RootNavigator + CallRouter"]
    Store["Zustand callStore"]
    Hook["useNativeEvents<br/>(the single subscription)"]
    Wrapper["PeerCallNative<br/>typed wrapper + subscribe()"]
    VideoJS["PeerCallVideoView<br/>(requireNativeComponent)"]
  end

  subgraph Kotlin["Kotlin (Android)"]
    Module["PeerCallModule<br/>React module 'PeerCall'"]
    Server["SignalingServer<br/>host, TCP 8890-8899"]
    Client["SignalingClient<br/>join + reconnect"]
    Line["LineConnection<br/>NDJSON, heartbeat"]
    Nsd["NsdHelper<br/>register / discover / resolve"]
    Coord["CallCoordinator<br/>call lifecycle, one thread"]
    CallMgr["CallManager<br/>PeerConnection, ICE, grace timer"]
    Media["LocalMedia<br/>camera + microphone"]
    Audio["AudioController<br/>audio focus, speaker"]
    Service["CallService<br/>foreground service"]
    Hub["VideoTrackHub"]
    ViewMgr["VideoViewManager<br/>SurfaceViewRenderer"]
    Rtc["RtcEnvironment<br/>PeerConnectionFactory + EGL"]
  end

  Screens -->|reads state| Store
  Router -->|reads state| Store
  Screens -->|commands| Wrapper
  Wrapper -->|"NativeModules.PeerCall (Promises)"| Module
  Module -.->|"DeviceEventEmitter 'PeerCall:*'"| Wrapper
  Wrapper -.->|events| Hook
  Hook -->|only writer of native state| Store

  Module --> Server
  Module --> Client
  Module --> Nsd
  Module --> Coord
  Server --- Line
  Client --- Line
  Coord --> CallMgr
  Coord --> Media
  Coord --> Audio
  Coord --> Service
  CallMgr --> Media
  CallMgr -->|signaling messages| Server
  CallMgr -->|signaling messages| Client
  CallMgr --> Rtc
  Media --> Rtc
  Media -->|local track| Hub
  CallMgr -->|remote track| Hub
  Hub --> ViewMgr
  VideoJS --> ViewMgr
  Service -->|"End action"| Coord
```

How to read it:

- **Commands** go down: a screen calls a method on `PeerCallNative`, which calls the `PeerCall` native module and returns a Promise.
- **Events** come up: the module emits `PeerCall:<event>` through `DeviceEventEmitter`. `PeerCallNative.subscribe()` is the only place that listens, and `useNativeEvents` is the only caller of it. It writes into the Zustand store, and screens re-render from the store.
- **Video does not cross the bridge.** `PeerCallVideoView` is a native view. `VideoViewManager` attaches a `SurfaceViewRenderer` to whatever track `VideoTrackHub` currently holds, so frames go from WebRTC straight to the surface.
- **`CallCoordinator`** owns the call lifecycle (request, accept, reject, end, background, errors) on a single thread, so call state needs no locks. `CallManager` owns the WebRTC part: one `PeerConnection` per call.

## Signaling and call flow

Both phones are on the same network. The host runs a TCP server; the client finds it with NSD or by IP, joins a room and then calls.

```mermaid
sequenceDiagram
  autonumber
  participant CUI as Client JS
  participant C as Client (Kotlin)
  participant N as Local network (mDNS)
  participant H as Host (Kotlin)
  participant HUI as Host JS

  Note over H: startLocalServer
  H->>H: bind TCP 8890 (or 8891-8899), generate room ID
  H->>N: NSD register _peercall._tcp (TXT roomId)
  H-->>HUI: serverState started (ip, port, roomId)

  Note over C: startDiscovery
  C->>N: NSD discoverServices
  N-->>C: service found
  C->>N: resolve (one at a time)
  N-->>C: host ip, port, roomId
  C-->>CUI: hostFound

  Note over C,H: connectToHost
  C->>H: TCP connect (5 s timeout)
  C->>H: join {roomId, clientId, name}
  H->>H: validate room ID, check room is free
  H-->>C: joined {peerName}
  H-->>HUI: connectionState connected
  C-->>CUI: connectionState connected

  Note over C,H: both sides ping every 3 s, idle for 10 s closes the socket

  CUI->>C: startVideoCall
  C->>H: call_request {name}
  C-->>CUI: callState ringing
  H-->>HUI: incomingCall
  HUI->>H: acceptCall (opens camera + microphone)
  H->>C: call_accept
  C-->>CUI: callAccepted, callState connecting
  H-->>HUI: callState connecting

  Note over C: the client is always the offerer
  C->>C: create PeerConnection, add tracks, createOffer
  C->>H: offer {sdp}
  H->>H: create PeerConnection, setRemote, createAnswer
  H->>C: answer {sdp}
  C->>H: ice {candidate} (trickle)
  H->>C: ice {candidate} (trickle)
  Note over C,H: ICE checks host candidates on the LAN, then connected

  C-->>CUI: callState connected
  H-->>HUI: callState connected
  Note over C,H: audio + video flow directly between the phones (SRTP over UDP), not through the server
  C->>H: media_state {audio, video}
  H->>C: media_state {audio, video}

  CUI->>C: endCall
  C->>H: end_call
  C->>C: release PeerConnection, camera, audio, service
  H->>H: release PeerConnection, camera, audio, service
  H-->>HUI: callEnded remote_hangup
  C-->>CUI: callEnded hangup
```

Rejection and errors in the same flow:

- `join` with a wrong room ID gets `join_error {reason: wrong_room}`; a second, different client gets `join_error {reason: room_busy}`.
- The host answers a `call_request` with `call_reject {reason: declined}` instead of `call_accept` when the user taps Reject. A host that is already in a call answers `call_reject {reason: busy}`.
- Remote ICE candidates that arrive before the remote description is set are queued and applied right after it.

All messages are one JSON object per line. The full set is `join`, `joined`, `join_error`, `call_request`, `call_accept`, `call_reject`, `offer`, `answer`, `ice`, `media_state`, `end_call`, `ping` and `pong` (see `signaling/SignalingMessage.kt`).

## Reconnection sequence

The signaling socket and the media path fail independently, and are repaired independently. A single 20 second grace timer in `CallManager` covers both (and the Wi-Fi network itself).

```mermaid
sequenceDiagram
  autonumber
  participant C as Client (Kotlin)
  participant NC as Wi-Fi NetworkCallback
  participant H as Host (Kotlin)

  Note over C,H: call connected, media flowing
  NC-->>C: onLost (Wi-Fi gone)
  C->>C: callState reconnecting, start 20 s grace timer
  C->>C: socket closes, SignalingClient starts reconnecting (attempt 1 of 5)
  H->>H: no ping for 10 s, close socket
  H->>H: keep the room reserved for this clientId for 30 s
  H->>H: ICE reports disconnected, host also starts its grace timer

  NC-->>C: onAvailable (Wi-Fi back)
  C->>C: skip the rest of the backoff wait, retry now
  C->>H: TCP connect + join {roomId, same clientId}
  H->>H: same clientId, so replace the old socket
  H-->>C: joined
  C->>C: signaling up, ICE still down, so restartIce()
  C->>H: offer {sdp} (new ICE credentials)
  H->>C: answer {sdp} (same PeerConnection)
  C->>H: ice (trickle)
  H->>C: ice (trickle)
  Note over C,H: ICE connected, signaling up, network up: both grace timers cancelled
  C->>C: callState connected

  Note over C,H: if any of the three is still down after 20 s: endCall network_lost on that side
```

## Key decisions

### Kotlin owns WebRTC, camera, audio and sockets

WebRTC, `Camera2`, `AudioManager`, foreground services and raw sockets are Android APIs with their own threads and lifecycles. Driving them from JavaScript means every frame, packet and callback would cross the bridge, and the call would depend on the JS thread being healthy and awake. With Kotlin owning them:

- video frames go from the capturer to the encoder and from the decoder to the `SurfaceViewRenderer` without touching JavaScript;
- the call keeps running when the app is backgrounded and JavaScript is throttled;
- there is one owner per resource, so release order is explicit (see [CONNECTION_AND_LIFECYCLE.md](CONNECTION_AND_LIFECYCLE.md)).

JavaScript sees a small surface: fifteen Promise methods and eleven events (`serverState`, `hostFound`, `hostLost`, `connectionState`, `error`, `incomingCall`, `callAccepted`, `callRejected`, `callState`, `callEnded`, `mediaState`).

### Plain TCP with newline-delimited JSON, not WebSocket

The host is a phone, and the only things on the wire are a handful of small JSON messages between exactly two peers.

- A WebSocket server on Android needs a library (or a hand-written HTTP upgrade, framing and masking). Plain `ServerSocket` and `Socket` are in the platform.
- Newline-delimited JSON (NDJSON) is trivial to frame (`BufferedReader.readLine()`), easy to read in `adb logcat`, and needs no extra dependency.
- WebSocket's main benefit, browser compatibility, does not apply: both ends are the same app.
- Heartbeats are implemented at the application layer (`ping` / `pong` every 3 seconds), which works the same for either transport.

The trade-off is that there is no built-in framing for binary data or per-message compression. Neither is needed here: SDP and ICE candidates are small text messages, and media never goes through this socket.

### The client is always the offerer

Only the client starts a call (it sends `call_request`). Making the client the offerer once the host has accepted means:

- there is no glare (both sides offering at once), and no tie-break logic;
- the host creates its `PeerConnection` only when the first offer arrives, so a rejected or cancelled call never allocates one;
- ICE restart has one owner. After a network change the client restarts ICE and sends a new offer, and the host answers on the same `PeerConnection`. The host never needs to decide when to renegotiate.

### No ICE servers

`RTCConfiguration` is created with an empty server list and `GATHER_CONTINUALLY`. The only candidates are **host candidates** (the phones' own LAN addresses), which is all that two devices on the same subnet need. There is no STUN or TURN server to run, configure or reach, and nothing leaves the local network. The cost is that peers on different subnets, behind NAT, or on a network that isolates clients cannot connect (see [LIMITATIONS.md](LIMITATIONS.md)).

### A single native subscription

Native events are consumed in exactly one place. `useNativeEvents` is mounted once in `App`, calls `PeerCallNative.subscribe()` once and returns that one unsubscribe function from its effect cleanup. It is also the only code that writes server, connection and call state into the store. This removes whole classes of bugs: duplicate handlers firing twice, state written from several places, and listeners leaking across Fast Refresh. Screens only read the store and call commands. Details are in [CONNECTION_AND_LIFECYCLE.md](CONNECTION_AND_LIFECYCLE.md#how-duplicate-listeners-are-prevented).

### Store-driven navigation

Call screens are not pushed by buttons. `CallRouter` watches the store: an incoming call opens `IncomingCall`, `ringing` opens `OutgoingCall`, `connecting` / `connected` / `reconnecting` open `InCall`, and when the call ends the call screen is popped, which reveals the host lobby or client room underneath with a message such as "Call ended" or "Call dropped — connection lost". Because the native side decides when a call starts and ends (remote hang-up, network loss, camera failure), the UI follows rather than leads.
