# PeerCall

Local peer-to-peer video calls between two Android phones on the same Wi-Fi network or hotspot. One phone hosts, the other joins, and audio and video flow directly between them over WebRTC. There is no cloud, no STUN/TURN server and no external signaling server: the host phone runs the signaling server itself.

React Native (TypeScript) draws the UI and holds UI state. Kotlin owns everything with a socket, a camera or a microphone: signaling, discovery, WebRTC, camera, audio and the foreground service.

**Tested environment:** Samsung SM-M325F (Android 13, host) and Vivo I2127 (Android 14, client), on the same home Wi-Fi router.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Component diagram, signaling sequence diagram, reconnection sequence, key design decisions |
| [docs/CONNECTION_AND_LIFECYCLE.md](docs/CONNECTION_AND_LIFECYCLE.md) | Heartbeats, timeouts, reconnection, ICE restart, background/foreground, foreground service, audio focus, permissions, resource release |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md) | Known limitations and what was not verified |

## Features

- **Host** starts a local TCP signaling server and shows a room ID, IP address and port.
- **Join** finds hosts on the network automatically (Android NSD / mDNS) or connects by IP, port and room ID.
- One-to-one video calls with a ringing, accept and reject flow.
- In-call controls: mute microphone, camera on/off, switch front/back camera, end call (from either side).
- Reconnection: signaling reconnects with backoff, and media recovers with an ICE restart. A call ends only after a 20 second grace period.
- Background handling: the camera pauses when the app is backgrounded (the other side sees "camera off"), audio continues through a foreground service with an ongoing notification and an End action.
- Permission handling for camera, microphone and notifications, with a dedicated screen and a link to system settings.
- Audio focus handling (for example another app starting playback) and speakerphone routing.
- Dark UI built from the PeerCall design system.

## Screenshots

_Placeholder: add screenshots to `docs/screenshots/` and link them here._

| Home | Host lobby | Join | In call |
| --- | --- | --- | --- |
| _(screenshot)_ | _(screenshot)_ | _(screenshot)_ | _(screenshot)_ |

## Tech stack

| Layer | Technology |
| --- | --- |
| UI | React Native 0.89.1 (New Architecture), React 19.3, TypeScript 6 |
| State | Zustand |
| Navigation | React Navigation (native stack) |
| Native | Kotlin 2.3.21, coroutines |
| Video and audio | WebRTC through `stream-webrtc-android` (`org.webrtc`) |
| Signaling | Plain TCP, newline-delimited JSON, served by the host phone |
| Discovery | Android NSD (`_peercall._tcp`) |
| Build | Gradle 9.4.1, Android Gradle Plugin 9.2.1, compileSdk and targetSdk 37, minSdk 24 |

## Setup

You need:

- **Node.js 22.11 or newer** and npm
- **JDK 17 or newer** (built and tested here with Temurin 25)
- **Android SDK** with platform 37, build-tools 37.0.0 and NDK 28.2.13676358 (Android Studio installs these on first sync)
- **Two physical Android phones** (Android 7.0 / API 24 or newer) with USB debugging enabled, both on the same Wi-Fi network or hotspot. WebRTC cameras do not work on emulators in a useful way, and an emulator cannot reach phones on your LAN.

```sh
npm install
```

## Run (debug build)

Check that both phones are listed:

```sh
adb devices
```

Start Metro once, then install on each phone. The `--port` value must match on both commands:

```sh
npx react-native start --port 8082

# in a second terminal, once per device
npx react-native run-android --port 8082 --deviceId <device-id> --no-packager
adb -s <device-id> reverse tcp:8082 tcp:8082
```

If you only have one device connected, `npx react-native run-android` is enough.

Other useful commands:

```sh
npm run lint        # ESLint
npx tsc --noEmit    # type check (ignore errors under ios/build, which is generated)
npm test            # Jest unit tests (validation, formatting, call store, call phase)
adb logcat -s PeerCall   # native lifecycle log, includes "resources released"
```

## Build the APK

```sh
cd android && ./gradlew assembleRelease
# output: android/app/build/outputs/apk/release/app-release.apk
adb -s <device-id> install -r app/build/outputs/apk/release/app-release.apk
```

The release APK bundles the JavaScript (no Metro needed) and contains all four ABIs, so it is large (about 110 MB). Make sure the phone has enough free storage.

> **Signing:** the React Native template signs the `release` build type with the **debug keystore** (`android/app/debug.keystore`, configured in `android/app/build.gradle`). That is fine for testing and sideloading on your own phones, but the APK is not suitable for the Play Store. Create a real keystore and a release `signingConfig` before publishing.

## How to test

Use two phones on the same network. Grant camera and microphone when asked (and notifications on Android 13+).

**Phone A, the host**

1. Open PeerCall and tap **Host a call**.
2. The lobby shows a room ID (for example `K7M-42Q`), the IP address and the port (8890 by default). Status reads "Waiting".

**Phone B, the client**

1. Open PeerCall and tap **Join a call**.
2. Phone A appears under **Nearby hosts**. Tap it to connect.
   If nothing appears (some routers filter mDNS), enter the host's IP, port and room ID under **or enter manually** and tap **Connect**.
3. The room screen shows "Connected to" the host and your camera preview.
4. Tap **Start video call**. Phone A shows the incoming call screen.

**On phone A**

1. Tap **Accept** (or **Reject** to see the declined flow).
2. Both phones show the call screen with live video and a running timer.

**During the call**, try the microphone, camera and switch-camera buttons, press Home on one phone and come back, switch Wi-Fi off for a few seconds and on again, and end the call from either phone.

## Tested scenarios

Each scenario was run on two physical devices (Samsung SM-M325F and Vivo I2127, same home Wi-Fi router).

| Scenario | Status |
| --- | --- |
| Host starts the local server | Verified on two physical devices |
| Client discovers and connects to the host (NSD and manual IP) | Verified on two physical devices |
| Client initiates a video call | Verified on two physical devices |
| Host accepts and rejects incoming calls | Verified on two physical devices |
| Both devices receive live video and audio | Verified on two physical devices |
| Camera switching works | Verified on two physical devices |
| Microphone mute and unmute works | Verified on two physical devices |
| Camera enable and disable works | Verified on two physical devices |
| Either device can terminate the call | Verified on two physical devices |
| Network disconnects during a call | Verified on two physical devices |
| Network reconnects | Verified on two physical devices |
| App moves to background and foreground | Verified on two physical devices |
| Permissions are denied and granted again | Verified on two physical devices |
| Resources are released after ending the call | Verified on two physical devices |

Anything that was not verified is listed in [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Project structure

```text
App.tsx                         Entry: mounts the single native event subscription and the navigator
src/
  theme/tokens.ts               Colors, type styles, spacing and radius from the design system
  native/
    PeerCallNative.ts           Typed wrapper around NativeModules.PeerCall + subscribe()
    PeerCallVideoView.tsx       requireNativeComponent for the native video view
    types.ts                    Event payloads and native method types
  store/callStore.ts            Zustand store: role, server, hosts, connection, call, media, notices
  hooks/
    useNativeEvents.ts          The one place native events are written into the store
    usePermissions.ts           Camera, microphone and notification permissions (re-checks on app resume)
    useCallTimer.ts             mm:ss call timer
  navigation/
    RootNavigator.tsx           Native stack
    CallRouter.tsx              Opens and closes call screens from store state; routes permission errors
    ToastHost.tsx               "Call ended / declined / dropped" message
  features/<Feature>/           One folder per screen
    <Feature>Screen.tsx           container: hooks and native calls
    <Feature>View.tsx             presentational view
    <Feature>.styles.ts           styles
    use<Feature>.ts               feature logic (where there is any)
    (Home, HostLobby, Join, ClientRoom, OutgoingCall, IncomingCall, InCall, Permissions)
  components/                   PrimaryButton, SecondaryButton, StatusPill, CallControl, Banner,
                                InfoRow, HostRow, TextField, Avatar, Icon, Toast, ScreenContainer
  utils/                        Constants, validation, formatting, labels, icon paths, permissions helpers
__tests__/App.test.tsx          Unit tests
android/app/src/main/java/com/devanshu/peercall/
  MainActivity.kt, MainApplication.kt
  bridge/
    PeerCallModule.kt           React module "PeerCall": methods, events, lifecycle and network callbacks
    PeerCallPackage.kt          Registers the module and the view manager
    VideoViewManager.kt         "PeerCallVideoView" (SurfaceViewRenderer)
  signaling/
    SignalingMessage.kt         Message types and JSON encode/decode
    LineConnection.kt           One socket: read loop, send, heartbeat, idle timeout
    SignalingServer.kt          Host: accepts one client, room ID, join validation
    SignalingClient.kt          Client: connect, join, reconnect with backoff
  discovery/NsdHelper.kt        NSD register / discover / resolve, multicast lock
  call/
    CallCoordinator.kt          Call lifecycle: request, accept, reject, end, background, errors
    CallManager.kt              One PeerConnection: offer/answer, ICE, grace timer
    LocalMedia.kt               Camera and microphone tracks
    AudioController.kt          Audio focus, communication mode, speaker routing
    CallService.kt              Foreground service and ongoing notification
    RtcEnvironment.kt           PeerConnectionFactory and EGL context (created once)
    VideoTrackHub.kt            Where video views find the current local and remote track
    SdpExt.kt                   Suspend wrappers for SDP operations
  util/NetworkUtils.kt          Picks the Wi-Fi or hotspot IPv4 address
docs/                           Architecture, lifecycle and limitations
```

## Dependencies

### JavaScript (`package.json`)

Versions are the installed versions; `package.json` declares compatible ranges.

| Package | Version | Why |
| --- | --- | --- |
| `react` | 19.3.0 | UI library |
| `react-native` | 0.89.1 | Mobile runtime (New Architecture) |
| `@react-navigation/native` | 7.5.4 | Navigation container, route state and focus hooks |
| `@react-navigation/native-stack` | 7.21.3 | Native stack navigator for the screens |
| `react-native-screens` | 4.31.0 | Native screen containers required by the native stack |
| `react-native-safe-area-context` | 5.11.1 | Safe-area insets for edge-to-edge screens |
| `zustand` | 5.1.0 | Small store for connection, call and media state |
| `react-native-svg` | 15.16.2 | Icons from the design (drawn as SVG paths) |
| `@react-native-clipboard/clipboard` | 1.17.2 | Copy button for the room ID |
| `@react-native/new-app-screen` | 0.89.1 | Template dependency (no longer used by the app) |

Development tools: TypeScript 6.0.3, ESLint 8.57.1 with `@react-native/eslint-config` 0.89.1, Prettier 2.8.8, Jest 29.7.0 with `react-test-renderer` 19.3.0, Babel and the Metro config from the React Native template (all 0.89.1).

### Android (`android/app/build.gradle`)

| Dependency | Version | Why |
| --- | --- | --- |
| `io.getstream:stream-webrtc-android` | 1.3.10 | Prebuilt WebRTC for Android (`org.webrtc`): PeerConnection, camera capture, audio device module, video renderer |
| `org.jetbrains.kotlinx:kotlinx-coroutines-android` | 1.11.0 | Coroutines for sockets, timers and serialized call operations |
| `com.facebook.react:react-android` | 0.89.1 | React Native Android runtime (version set by the RN Gradle plugin) |
| `com.facebook.react:hermes-android` | 0.89.1 | Hermes JavaScript engine |

AndroidX core (`ServiceCompat`, `NotificationCompat`, `ContextCompat`) is used and comes in transitively through React Native. Toolchain: Gradle 9.4.1, Android Gradle Plugin 9.2.1, Kotlin 2.3.21, build-tools 37.0.0, NDK 28.2.13676358.
