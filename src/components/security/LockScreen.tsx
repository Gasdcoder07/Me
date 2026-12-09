import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons/Icon';
import { LineField } from '@/components/ui/LineField';
import { usePressScale } from '@/hooks/usePressScale';
import { MIN_PASSWORD_LENGTH } from '@/services/crypto';
import { useTheme } from '@/theme/ThemeProvider';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type LockScreenMode = 'device' | 'password' | 'setup';

type LockScreenProps = {
  mode: LockScreenMode;
  // True after a failed or cancelled Face ID / Touch ID / device passcode prompt.
  deviceFailed: boolean;
  onRetryDevice: () => void;
  // Resolves to an error message to show, or null when the unlock succeeded.
  onSubmitPassword: (password: string) => Promise<string | null>;
};

// Quiet lock surface shown above the encrypted database. It doubles as the first-launch setup when the
// device has no screen lock: the user creates the app password that will wrap the vault key.
export function LockScreen({ mode, deviceFailed, onRetryDevice, onSubmitPassword }: LockScreenProps) {
  const { colors } = useTheme();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { animatedStyle, onPressIn, onPressOut } = usePressScale(0.97);

  const isSetup = mode === 'setup';
  const confirmationMismatch = isSetup && confirmation.length > 0 && confirmation !== password;

  const handleSubmit = async () => {
    if (isSubmitting) return;

    // The button stays tappable on purpose: a disabled button would do nothing and explain nothing.
    if (isSetup && password.length < MIN_PASSWORD_LENGTH) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (isSetup && password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!isSetup && password.length === 0) {
      setError('Escribe tu contraseña.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const message = await onSubmitPassword(password);
      if (message !== null) {
        setError(message);
        return;
      }
      setPassword('');
      setConfirmation('');
    } catch {
      setError('No se pudo desbloquear. Inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const title = isSetup ? 'Protege Mi' : 'Mi está bloqueada';
  const subtitle = isSetup
    ? 'Este dispositivo no tiene bloqueo de pantalla. Crea una contraseña para proteger tu bóveda.'
    : mode === 'password'
      ? 'Ingresa tu contraseña para desbloquear tu bóveda.'
      : deviceFailed
        ? 'No pudimos verificarte. Inténtalo de nuevo.'
        : 'Confirma tu identidad para continuar.';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingHorizontal: 32,
            paddingVertical: 32,
            gap: 32,
          }}
        >
          <View className="items-center gap-4">
            <Icon name="key" size={40} color={colors.inkFaint} />
            <Text
              className="font-display text-ink"
              style={{ fontSize: 40, lineHeight: 48, letterSpacing: -1.5, textAlign: 'center' }}
            >
              {title}
            </Text>
            <Text className="font-regular text-sm text-ink-muted" style={{ textAlign: 'center' }}>
              {subtitle}
            </Text>
          </View>

          {mode === 'device' ? (
            deviceFailed && (
              <Pressable
                accessibilityRole="button"
                hitSlop={12}
                onPress={onRetryDevice}
                className="items-center"
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Text className="font-medium text-base text-ink">Intentar de nuevo</Text>
              </Pressable>
            )
          ) : (
            <View className="gap-6">
              <View className="gap-6">
                <LineField
                  label="Contraseña"
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    setError(null);
                  }}
                  placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
                  secureTextEntry
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={isSetup ? 'new-password' : 'current-password'}
                  textContentType={isSetup ? 'newPassword' : 'password'}
                  importantForAutofill="no"
                  returnKeyType={isSetup ? 'next' : 'done'}
                  onSubmitEditing={isSetup ? undefined : handleSubmit}
                />

                {isSetup && (
                  <LineField
                    label="Repetir contraseña"
                    value={confirmation}
                    onChangeText={(value) => {
                      setConfirmation(value);
                      setError(null);
                    }}
                    placeholder="Vuelve a escribirla"
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    importantForAutofill="no"
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                  />
                )}
              </View>

              {isSetup && (
                <Text className="font-regular text-xs text-ink-muted">
                  Mínimo {MIN_PASSWORD_LENGTH} caracteres.
                </Text>
              )}

              {error !== null || confirmationMismatch ? (
                <Text className="font-regular text-sm text-coral">
                  {error ?? 'Las contraseñas no coinciden.'}
                </Text>
              ) : null}

              {isSetup && (
                <Text className="font-regular text-xs text-ink-muted">
                  Si olvidas esta contraseña, no podremos recuperar tus datos.
                </Text>
              )}

              <AnimatedPressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isSubmitting }}
                disabled={isSubmitting}
                onPress={handleSubmit}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                style={[
                  {
                    alignItems: 'center',
                    borderRadius: 999,
                    paddingVertical: 16,
                    backgroundColor: colors.accent,
                    opacity: isSubmitting ? 0.7 : 1,
                  },
                  animatedStyle,
                ]}
              >
                {isSubmitting ? (
                  <View className="flex-row items-center gap-2">
                    <ActivityIndicator color={colors.onAccent} />
                    <Text className="font-title text-base" style={{ color: colors.onAccent }}>
                      {isSetup ? 'Creando contraseña…' : 'Desbloqueando…'}
                    </Text>
                  </View>
                ) : (
                  <Text className="font-title text-base" style={{ color: colors.onAccent }}>
                    {isSetup ? 'Crear contraseña' : 'Desbloquear'}
                  </Text>
                )}
              </AnimatedPressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
