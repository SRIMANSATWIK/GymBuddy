# iOS build (.ipa)

Same codebase as Android and web: no asset, data file or screen was changed for iOS. `ios/` is generated (Continuous
Native Generation) and git-ignored; never edit it by hand. Settings live in `app.json` (`expo.ios`) and `eas.json`.

## What differs on iPhone
- Health Connect, the Colmi ring and BLE heart-rate strap are Android-only. On iOS they report "unavailable" and the app
  carries on (guards in `src/health/*`). Apple HealthKit is not wired up yet.
- Glass cards use the real iOS blur by default (`src/glass.tsx`).
- Local reminders work through `expo-notifications`; iOS asks for permission on first use.
- The live 3D view loads `assets/anatomy/live.html` in a WKWebView; if it cannot draw within 20 s the app falls back to the
  2D and photo views by itself. Check it once on a real iPhone.

## Checked on this Mac (2026-12-14)
- `npx expo export --platform ios` bundles the whole app to Hermes bytecode: OK.
- `npx expo prebuild --platform ios --no-install` generates the Xcode project with bundle id `com.srimansatwik.gymbuddy`: OK.
- Not possible here: Xcode is not installed (only Command Line Tools) and CocoaPods is missing, so no local `.ipa`.

## Ways to get an .ipa
1. **EAS cloud build (no Xcode needed)**: needs a free Expo account and an Apple Developer Program membership (99 USD/year).
   ```bash
   npx eas-cli@latest login
   npm run build:ios:sim     # .app for the iOS Simulator, no Apple account needed
   npm run build:ios         # internal .ipa for registered iPhones (EAS asks to register your device)
   npm run build:ios:store   # App Store / TestFlight build, then: npx eas-cli submit -p ios
   ```
2. **Local Xcode**: install Xcode from the App Store, then `sudo xcode-select -s /Applications/Xcode.app`,
   `brew install cocoapods`, `npx expo prebuild --platform ios`, `open ios/GymBuddy.xcworkspace`, choose your team under
   Signing & Capabilities, then Product, Archive, Distribute. A free Apple ID only gives 7-day installs on your own phone.
3. **Quick look without any build**: `npm run ios` (Expo Go on the phone or the Simulator).
