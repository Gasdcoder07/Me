import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import { Icon } from "@/components/icons/Icon";
import { useTheme } from "@/theme/ThemeProvider";

const COPIED_FEEDBACK_MS = 1500;
// A copied secret does not stay on the clipboard, where any app or other device could read it.
const CLIPBOARD_CLEAR_MS = 30_000;

type DetailFieldProps = {
  label: string;
  value: string;
  copyValue?: string;
  // Adds a copy button beside the value.
  copyable?: boolean;
};

// Black block for one value, the same focus treatment as the vault summary.
// Selectable, so a long press copies the value. With `copyable`, the button copies it in one tap.
export function DetailField({ label, value, copyValue, copyable = false }: DetailFieldProps) {
  const { colors } = useTheme();
  const [isCopied, setIsCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const copy = async () => {
    const textToCopy = copyValue ?? value;
    try {
      await Clipboard.setStringAsync(textToCopy);
    } catch {
      Alert.alert("No se pudo copiar", "Inténtalo de nuevo.");
      return;
    }

    setIsCopied(true);
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS);

    // Clears only if the clipboard still holds this value, so a later copy from elsewhere is left alone.
    // Not cancelled on unmount: the value must still be cleared after the screen closes.
    clearTimeout(clearTimer.current);
    clearTimer.current = setTimeout(async () => {
      try {
        if ((await Clipboard.getStringAsync()) === textToCopy) await Clipboard.setStringAsync("");
      } catch {
        // Nothing to recover: the clipboard simply keeps its value.
      }
    }, CLIPBOARD_CLEAR_MS);
  };

  return (
    <View className="gap-2 rounded-block border border-ink-faint shadow-xs  p-5">
      <Text className="font-medium text-xs uppercase text-ink" style={{ opacity: 0.6 }}>
        {label}
      </Text>
      <View className="flex-row items-center gap-3">
        <Text className="flex-1 font-title text-xl text-ink/70" selectable>
          {value}
        </Text>
        {copyable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Copiar ${label}`}
            hitSlop={12}
            onPress={copy}
          >
            <Icon name={isCopied ? "check" : "copy"} size={20} color={colors.inkMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
