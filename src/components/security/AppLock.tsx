import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';

import { SplashScreen } from '@/components/launch/SplashScreen';
import { LockScreen } from '@/components/security/LockScreen';
import { clearDecryptedFiles } from '@/data/documents';
import {
  clearMasterKey,
  createMasterKeyWithPassword,
  hasPasswordUnlock,
  unlockMasterKey,
  unlockMasterKeyWithPassword,
} from '@/services/crypto';
import { getDeviceSecurityLevel } from '@/services/authentication';

type LockStatus = 'checking' | 'locked' | 'failed' | 'setup' | 'unlocked';
type UnlockMode = 'checking' | 'device' | 'password';

type AppLockProps = {
  children: ReactNode;
};

// Blurs the app in the app switcher snapshot. iOS only: Android uses the window flag below instead.
const SWITCHER_BLUR_INTENSITY = 1;

// Wraps the database and every screen. Nothing below mounts, and the database cannot open, until the user passes
// Face ID / Touch ID / the device passcode, or the app password on devices with no screen lock.
// Going to the background locks the vault: the key leaves memory, the plain copies are deleted, and the children unmount.
// Inactive is not a lock: the system sheets (document picker, share sheet, notification prompt) all cause it.
export function AppLock({ children }: AppLockProps) {
  const [status, setStatus] = useState<LockStatus>('checking');
  const [mode, setModeState] = useState<UnlockMode>('checking');
  // Mirror of `status` and `mode` for AppState listeners, which would otherwise see a stale value.
  const statusRef = useRef<LockStatus>('checking');
  const modeRef = useRef<UnlockMode>('checking');
  const isAuthenticatingRef = useRef(false);

  // Screenshots and screen recording are blocked for as long as the app is open.
  ScreenCapture.usePreventScreenCapture();

  const updateStatus = useCallback((next: LockStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const setMode = useCallback((next: UnlockMode) => {
    modeRef.current = next;
    setModeState(next);
  }, []);

  const lock = useCallback(() => {
    clearMasterKey();
    clearDecryptedFiles();
    // During first-launch setup there is nothing to hide yet: keep the form in place.
    if (statusRef.current === 'checking') return;
    updateStatus(statusRef.current === 'setup' ? 'setup' : 'locked');
  }, [updateStatus]);

  // Device authentication: Face ID / Touch ID, with the system passcode as fallback. On devices with no biometrics
  // but a passcode, the system prompt asks for the passcode. On devices with neither, it switches to the app password.
  const authenticate = useCallback(async () => {
    if (isAuthenticatingRef.current) return;
    isAuthenticatingRef.current = true;

    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Desbloquea Mi',
        cancelLabel: 'Cancelar',
        disableDeviceFallback: false,
      });
      if (!result.success) {
        const cannotAuthenticate =
          result.error === 'not_enrolled' ||
          result.error === 'not_available' ||
          result.error === 'passcode_not_set';

        if (cannotAuthenticate) {
          const hasPassword = await hasPasswordUnlock();
          setMode('password');
          updateStatus(hasPassword ? 'locked' : 'setup');
          return;
        }

        updateStatus('failed');
        return;
      }

      // Fails when the device has no passcode: the Keychain refuses the key, so the vault stays locked.
      await unlockMasterKey();
      if (AppState.currentState === 'active') {
        updateStatus('unlocked');
      } else {
        clearMasterKey();
        updateStatus('locked');
      }
    } catch {
      updateStatus('failed');
    } finally {
      isAuthenticatingRef.current = false;
    }
  }, [setMode, updateStatus]);

  // On launch, prefer the app password when it was set up before. Otherwise use the device lock,
  // and when the device has no lock at all, ask the user to create an app password.
  useEffect(() => {
    let cancelled = false;

    const prepare = async () => {
      const hasPassword = await hasPasswordUnlock();
      if (cancelled) return;

      if (hasPassword) {
        setMode('password');
        updateStatus('locked');
        return;
      }

      const level = await getDeviceSecurityLevel();
      if (cancelled) return;

      if (level === LocalAuthentication.SecurityLevel.NONE) {
        setMode('password');
        updateStatus('setup');
        return;
      }

      setMode('device');
      updateStatus('locked');
      void authenticate();
    };

    void prepare();
    return () => {
      cancelled = true;
    };
  }, [authenticate, setMode, updateStatus]);

  const submitPassword = useCallback(
    async (password: string): Promise<string | null> => {
      const isSetup = statusRef.current === 'setup';

      if (isSetup) {
        try {
          await createMasterKeyWithPassword(password);
        } catch {
          return 'No se pudo crear la contraseña. Inténtalo de nuevo.';
        }
      } else {
        const unlocked = await unlockMasterKeyWithPassword(password);
        if (!unlocked) return 'Contraseña incorrecta.';
      }

      // The user may have left the app while PBKDF2 was running. Never keep the vault open in the background.
      if (AppState.currentState !== 'active') {
        clearMasterKey();
        if (isSetup) setMode('password');
        updateStatus('locked');
        return null;
      }

      updateStatus('unlocked');
      return null;
    },
    [setMode, updateStatus],
  );

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    void ScreenCapture.enableAppSwitcherProtectionAsync(SWITCHER_BLUR_INTENSITY).catch(() => undefined);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'background') {
        lock();
      } else if (nextAppState === 'active' && statusRef.current === 'locked' && modeRef.current === 'device') {
        void authenticate();
      }
    });

    return () => subscription.remove();
  }, [authenticate, lock]);

  if (status === 'unlocked') {
    return <>{children}</>;
  }

  if (status === 'checking') {
    return <SplashScreen showTitle={false} />;
  }

  return (
    <LockScreen
      mode={status === 'setup' ? 'setup' : mode === 'device' ? 'device' : 'password'}
      deviceFailed={status === 'failed'}
      onRetryDevice={() => void authenticate()}
      onSubmitPassword={submitPassword}
    />
  );
}
