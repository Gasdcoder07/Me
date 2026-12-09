import { memo, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import { Icon } from "@/components/icons/Icon";
import { radii } from "@/constants/theme";
import { glassOnFocus } from "@/constants/themes";
import { usePressScale } from "@/hooks/usePressScale";
import { useTheme } from "@/theme/ThemeProvider";
import type { Credential } from "@/types/vault";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type CredentialCardProps = {
  credential: Credential;
  accessibilityLabel: string;
  // Receives the credential back, so the list can pass one stable handler to every card.
  onPress: (credential: Credential) => void;
  onCopyPassword?: (credential: Credential) => Promise<void>;
};

// Landscape card on a dithered field. The title sits on the left, the category's dithered shape on the right.
// The category label is at the top and the username chip under the title. Identity has no chip.
function CredentialCardBase({ credential, accessibilityLabel, onPress, onCopyPassword }: CredentialCardProps) {
  const { colors } = useTheme();
  const chipStyle = glassOnFocus(colors);
  const { animatedStyle, onPressIn, onPressOut } = usePressScale();
  const chips = credential.category === "identity" ? [] : [credential.username];
  const [isCopied, setIsCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleCopy = async () => {
    if (!onCopyPassword || credential.category === "identity") return;
    await onCopyPassword(credential);
    setIsCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIsCopied(false), 1500);
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => onPress(credential)}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[{ borderRadius: radii.block, backgroundColor: colors.focus, overflow: "hidden" }, animatedStyle]}
    >
      {/*<DitherEmblem category={credential.category}>*/}
      <View className="flex-1 justify-center p-4 h-24 bg-linear-to-r from-focus to-focus/90">
        <View className="flex-row items-center justify-between">
        <View className="flex-1 gap-2 pr-3" style={{ maxWidth: "70%" }}>
          {/* Line height >= 1.2x font size keeps the top of the glyphs inside the line box. */}
          <Text
            className="font-display text-focus-text"
            style={{ fontSize: 24, lineHeight: 30, letterSpacing: -0.8 }}
            numberOfLines={2}
          >
            {credential.title}
          </Text>

          {chips.map((chip) => (
            <View key={chip} className="self-start rounded-full px-3 py-1.5" style={chipStyle}>
              <Text className="font-medium text-xs text-focus-text" numberOfLines={1}>
                {chip}
              </Text>
            </View>
          ))}
        </View>
        {credential.category !== "identity" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Copiar contraseña de ${credential.title}`}
            onPress={handleCopy}
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full"
            style={chipStyle}
          >
            <Icon name={isCopied ? "check" : "copy"} size={20} color={colors.focusText} />
          </Pressable>
        )}
        </View>
      </View>
      {/*</DitherEmblem>*/}
    </AnimatedPressable>
  );
}

export const CredentialCard = memo(CredentialCardBase);
