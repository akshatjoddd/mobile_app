# Chat Mobile App (Expo / React Native)

A dark-themed mobile chat application built with **React Native** and **Expo**, featuring a Chat List screen and an Individual Chat screen with local persistence, remote data fetching, message delivery lifecycle, media attachments with preview, and local notifications with deep-linking.

## Features

- **Chat List Screen (`src/screens/ChatListScreen.js`)**
  - Remote user fetch via `fetch()` with loading indicator (`ActivityIndicator`) and offline fallback/retry banner
  - Search bar and category filter pills (`All`, `Unread`, `Groups`, `Pinned`)
  - Animated online status story bubbles and unread message badges
  - Last-opened chat tracking persisted in `AsyncStorage`
  - Quick camera capture and 2-second test notification trigger

- **Individual Chat Screen (`src/screens/ChatScreen.js`)**
  - Date-grouped message timeline with animated incoming/outgoing bubbles
  - Outgoing message lifecycle (`sending` → `sent` / `failed`) with tap-to-retry on failure
  - Simulated offline toggle in the header to test failed message delivery and retry
  - Draft and message history persistence across app restarts via `AsyncStorage` (`JSON.stringify` / `JSON.parse`)
  - Camera and photo library picker (`expo-image-picker`) with permission handling and a photo preview modal before sending

- **Notifications & App State (`App.js`)**
  - React Navigation native stack (`ChatList` ↔ `Chat`)
  - `AppState` awareness and `expo-notifications` permission setup
  - Notification tap deep-linking directly to the matching `Chat` screen
  - Suppresses duplicate notification alerts when the user is already viewing that active chat

## Project Structure

```text
mobile_app/
├── App.js                        # Navigation container, AppState, and notification deep-linking
├── app.json                      # Expo configuration (com.akshat.mobileapp)
├── eas.json                      # EAS Build config (preview APK profile)
├── package.json
└── src/
    ├── constants/
    │   └── theme.js              # Color palette, typography, shadows, spacing
    ├── data/
    │   └── mockData.js           # Initial contacts, chats, and conversation messages
    ├── screens/
    │   ├── ChatListScreen.js     # Chat list, search, filters, stories, remote fetch
    │   └── ChatScreen.js         # Conversation view, lifecycle, drafts, media preview
    └── utils/
        └── storage.js            # AsyncStorage helpers & remote chat fetch
```

## Tech Stack

- **Framework:** Expo (`~58.0.26`), React Native (`0.88.1`), React (`19.3.0`)
- **Navigation:** `@react-navigation/native`, `@react-navigation/native-stack`
- **Persistence:** `@react-native-async-storage/async-storage`
- **Device & Media:** `expo-image-picker`, `expo-notifications`, `@expo/vector-icons`

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the Expo development server**
   ```bash
   npx expo start
   ```
   - Press `i` to open in the **iOS Simulator** (Xcode)
   - Press `a` to open in the **Android Emulator**
   - Or scan the QR code with **Expo Go**

## Building an Android APK (EAS)

```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview
```
