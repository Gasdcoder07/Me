import * as LocalAuthentication from 'expo-local-authentication';

// What the device can ask for right now: nothing, a passcode / PIN / pattern, or a biometric.
// Cached after the first call because AppLock and the sensitive-action prompts both use it.
let enrolledLevel: LocalAuthentication.SecurityLevel | null = null;

export async function getDeviceSecurityLevel(): Promise<LocalAuthentication.SecurityLevel> {
  if (enrolledLevel !== null) return enrolledLevel;

  try {
    enrolledLevel = await LocalAuthentication.getEnrolledLevelAsync();
  } catch {
    enrolledLevel = LocalAuthentication.SecurityLevel.NONE;
  }

  return enrolledLevel;
}

// Extra confirmation for revealing a secret, deleting, or sharing. When the device has no screen lock,
// the user already passed the app password at launch, so the unlocked session is the confirmation.
export async function authenticateUser(promptMessage: string): Promise<boolean> {
  if ((await getDeviceSecurityLevel()) === LocalAuthentication.SecurityLevel.NONE) return true;

  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false,
    });
    return result.success;
  } catch {
    return false;
  }
}
