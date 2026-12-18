# Known limitations

Tested environment: Samsung SM-M325F (Android 13) and Vivo I2127 (Android 14) on the same home Wi-Fi router. Behaviour described elsewhere in these docs as intended (for example the camera pausing in the background, or a call ending after the 20 second grace period) is not repeated here.

## Networking

- **Same subnet only.** Both phones must be on the same local network. There is no relay and no cross-network connectivity.
- **Host candidates only.** There are no STUN or TURN servers, so there is no NAT traversal. Phones on different subnets, behind separate NATs, on a VPN, or on mobile data cannot connect.
- **Client or access-point isolation blocks everything.** Networks that isolate wireless clients (many guest networks, hotel and office Wi-Fi) block both discovery and media.
- **Discovery depends on the router.** NSD (mDNS) can be slow or filtered by some routers and guest networks. It was verified on one router only. Entering the host's IP, port and room ID manually is the fallback, and that path was tested.
- **One client per room.** A room holds one client at a time, and calls are two-party only. There are no group calls.
- **Second-client refusal not tested.** The host reserves the room for a reconnecting client for 30 seconds and refuses other clients with `room_busy` during that time. This was not exercised, because only two devices were available.
- **Android 17 local-network permission.** The app targets SDK 37. `ACCESS_LOCAL_NETWORK` is not requested, and the app was not tested on an API 37 device.

## Audio

- **Two device models tested.** Audio and video were verified on the two devices above (two-way audio on speakerphone, no echo). Hardware echo cancellation and noise suppression are enabled, but their behaviour varies by device, and other models were not tested.

## Lifecycle

Not verified on a device:

- **Audio focus regain.** The microphone is restored when focus returns after a transient loss. Only a permanent loss (another app starting playback) was exercised.
- **Headset unplug.** The speaker is meant to be re-selected on `ACTION_AUDIO_BECOMING_NOISY`. It was not tested with a real headset.
- **Notifications denied.** The foreground service is meant to keep running with `POST_NOTIFICATIONS` denied (the notification is hidden). It was tested with notifications allowed only.
- **Other Android versions.** Lifecycle behaviour was verified on Android 13 and 14 only.

## Packaging

- **Debug signing.** The release APK is signed with the debug keystore (the React Native template default). It is suitable for testing and sideloading, not for the Play Store.
