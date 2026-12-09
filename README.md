# Mi

A private, offline personal vault for iOS and Android. Mi keeps your credentials, documents and reminders
on your device only: no server, no account, no sync. Everything is encrypted at rest and unlocked with
Face ID / Touch ID (or an app password on devices without a screen lock).

The UI is in Spanish.

## Features

- **Bóveda**: credentials in three categories: *Identidad*, *Bancos* and *Accesos*. Search, swipe to delete, and
  Face ID / Touch ID confirmation before revealing or deleting a secret.
- **Archivos**: PDFs and images imported with the document picker and stored encrypted. Built-in categories
  (*Identificación*, *Documento escolar*) plus your own. Documents can be viewed and shared. The plain copies are
  temporary and are deleted when the viewer closes, when the share sheet closes and when the app locks.
- **Tiempo**: month calendar, a "next reminder" card, and reminders with local notifications and a custom
  alarm sound.
- **Ajustes**: light or dark appearance combined with six color themes (*Niebla*, *Esmeralda*, *Añil*, *Rosa*,
  *Ruby*, *Morado*). The choice is saved and applied at launch.

## Security model

- **Master key**: a random 256-bit key stored in the Keychain / Keystore (`WHEN_PASSCODE_SET_THIS_DEVICE_ONLY`).
  It never leaves the device and is loaded into memory only after a biometric unlock. It is cleared from memory on lock.
- **Database**: SQLite encrypted with SQLCipher.
- **Documents**: each file is sealed with AES-GCM (`@noble/ciphers`) and written as `<id>.enc`. The plain file
  is never stored permanently.
- **Credential secrets**: passwords and identity data are never stored in SQLite. Each one goes in its own SecureStore entry.
- **App password fallback**: devices with no screen lock use an app password (minimum 8 characters) instead of biometrics.
- **Session hardening**: the app locks when it goes to the background, screenshots and screen recording are blocked,
  the app switcher preview is blurred, and Android backups are disabled (`allowBackup: false`).

See `src/services/crypto.ts`, `src/services/authentication.ts`, `src/components/security/AppLock.tsx` and
`src/data/credentials.ts` for the implementation.

## Tech stack

- [Expo](https://expo.dev) SDK 57 · React Native 0.86 · React 19 · TypeScript
- Expo Router (file-based routing, typed routes)
- NativeWind 5 / Tailwind CSS 4 for styling, with theme tokens switched at runtime
- Reanimated 4 + Gesture Handler for animations and gestures
- expo-sqlite (SQLCipher), expo-secure-store, expo-local-authentication, expo-notifications, expo-file-system

## Getting started

### Prerequisites

- Node.js (LTS) and npm
- Xcode (iOS) and/or Android Studio (Android)

### Run

```bash
npm install
npm run ios       # or: npm run android
```

Mi needs a **development build**. Expo Go does not support SQLCipher or the notification setup, so in Expo Go the app
uses a reduced fallback mode and reminders do not trigger notifications.

> **iOS signing:** `plugins/withoutPushEntitlement.js` removes the `aps-environment` entitlement so the app can be
> signed with a free Apple developer team (local notifications do not need it). It must stay listed **before**
> `expo-notifications` in `app.json`.

## Scripts

| Command             | Description                              |
| ------------------- | ---------------------------------------- |
| `npm start`         | Start the Expo dev server                |
| `npm run ios`       | Build and run on the iOS simulator/device |
| `npm run android`   | Build and run on Android                 |
| `npm run web`       | Start the web target                     |
| `npm run lint`      | Lint with ESLint (`expo lint`)           |
| `npx tsc --noEmit`  | Type-check the project                   |

## Project structure

```
src/
├── app/                 # Expo Router routes
│   ├── (tabs)/          # index (Bóveda), files (Archivos), time (Tiempo)
│   ├── settings.tsx     # Ajustes
│   └── _layout.tsx
├── components/
│   ├── vault/           # credential cards, list, forms, detail
│   ├── documents/       # document list, filters, forms, detail
│   ├── time/            # calendar, reminders, time picker
│   ├── security/        # AppLock, LockScreen
│   ├── launch/          # splash, welcome, launch gate
│   ├── navigation/      # floating tab bar, progressive blur
│   ├── ui/              # shared primitives (modals, sheets, fields, buttons…)
│   └── icons/
├── constants/           # motion tokens, themes, layout tokens
├── data/                # SQLite access: credentials, documents, reminders, owner
├── hooks/               # data hooks, usePressScale, useKeyboard
├── services/            # crypto, authentication, reminder notifications
├── theme/               # ThemeProvider
├── types/
└── utils/
plugins/                 # Expo config plugins
assets/                  # icons, emblems, sounds
design/                  # icon generation scripts and proposals
```

## Design rules and contributing

Read [`CLAUDE.md`](./CLAUDE.md) before changing any UI. In short:

- Take every animation value from `src/constants/motion.ts` and respect Reduce Motion.
- Give every pressable immediate feedback (`usePressScale()`).
- Never hard-code colors. Use the theme tokens (`bg-canvas`, `text-ink`, `bg-accent`…) or `useTheme().colors`.
- A new color token has to be added in five places (see `CLAUDE.md` §3).
- UI copy is in Spanish. Code, comments and docs are in English.

Before opening a change, run:

```bash
npx tsc --noEmit
npx eslint src
```

and check the affected screens in light and dark appearance with at least two color themes.
