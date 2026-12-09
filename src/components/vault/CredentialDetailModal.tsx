import { useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, Text, View } from "react-native";

import { Icon } from "@/components/icons/Icon";
import { CenteredModal } from "@/components/ui/CenteredModal";
import { DetailField } from "@/components/ui/DetailField";
import { Tag } from "@/components/ui/Tag";
import {
  credentialCategoryLabel,
  credentialSecretLabel,
  credentialUsernameLabel,
} from "@/components/vault/credentialCategory";
import { radii } from "@/constants/theme";
import { withAlpha } from "@/constants/themes";
import { useTheme } from "@/theme/ThemeProvider";
import type { Credential } from "@/types/vault";

type CredentialDetailModalProps = {
  credential: Credential;
  secret: string;
  onClose: () => void;
  onEdit: (credential: Credential) => void;
  onDelete: (credential: Credential) => void;
};

// Shown only after Face ID. The header block mirrors the card: the dithered emblem on top, then black with the accent color and display title.
export function CredentialDetailModal({ credential, secret, onClose, onEdit, onDelete }: CredentialDetailModalProps) {
  const { colors } = useTheme();
  const [isSecretVisible, setIsSecretVisible] = useState(false);

  return (
    <CenteredModal onClose={onClose}>
      {/* Gradient colors come from the theme as raw values: NativeWind's /opacity on a gradient stop resolves to white. */}
      <LinearGradient
        colors={[withAlpha(colors.focus, 0.9), colors.focus]}
        start={{ x: 1, y: 1 }}
        end={{ x: 0, y: 0 }}
        style={{ borderRadius: radii.block, overflow: "hidden" }}
      >
        <View className="gap-8 p-6">
          <View className="flex-row items-center justify-between">
            <Text
              className="font-medium text-xs uppercase text-focus-text"
              style={{ opacity: 0.6 }}
            >
              {credentialCategoryLabel[credential.category]}
            </Text>
          </View>

          {/* pt-2 + line height >= 1.2x font size: keeps the top of the glyphs inside the line box. */}
          <View className="pt-2">
            <Text
              className="font-display text-focus-text"
              style={{ fontSize: 40, lineHeight: 48, letterSpacing: -1.5 }}
              numberOfLines={2}
            >
              {credential.title}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {credential.category !== "identity" && (
        <>
          <View className="flex-row flex-wrap gap-2">
            <Tag label={credential.username} />
          </View>

          <DetailField
            label={credentialUsernameLabel[credential.category]}
            value={credential.username}
            copyable
          />
        </>
      )}

      <DetailField
        label={credentialSecretLabel[credential.category]}
        value={isSecretVisible ? secret : "••••••••"}
        copyValue={secret}
        copyable
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isSecretVisible ? "Ocultar contraseña" : "Mostrar contraseña"}
        onPress={() => setIsSecretVisible((current) => !current)}
        className="self-start rounded-full border border-ink-faint px-4 py-2"
      >
        <View className="flex-row items-center gap-2">
          <Icon name={isSecretVisible ? "eyeOff" : "eye"} size={18} color={colors.ink} />
          <Text className="font-medium text-sm text-ink">{isSecretVisible ? "Ocultar" : "Mostrar"}</Text>
        </View>
      </Pressable>
      <View className="flex-row gap-3">
        <Pressable
          accessibilityRole="button"
          onPress={() => onEdit(credential)}
          className="flex-1 items-center rounded-full bg-accent py-4"
        >
          <Text className="font-title text-base text-on-accent">Editar</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => onDelete(credential)}
          className="flex-1 items-center rounded-full border border-coral py-4"
        >
          <Text className="font-title text-base text-coral">Eliminar</Text>
        </Pressable>
      </View>
    </CenteredModal>
  );
}
