import { TextInput, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type SearchBarProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
};

export function SearchBar({ value, onChangeText, placeholder }: SearchBarProps) {
  const { colors, appearance } = useTheme();

  return (
    <View
      className="flex-row items-center rounded-card border border-ink-faint bg-chip px-4"
      style={{ height: 56 }}
    >
      <Icon name="search" size={20} color={colors.inkMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        keyboardAppearance={appearance}
        autoCapitalize="none"
        autoCorrect={false}
        className="ml-3 flex-1 font-regular text-base text-ink"
      />
    </View>
  );
}
