import { Text, View } from 'react-native';

import { withAlpha } from '@/constants/themes';
import type { Reminder } from '@/types/reminders';
import { formatShortDay, formatTime } from '@/utils/dates';
import { useTheme } from '@/theme/ThemeProvider';

type NextReminderCardProps = {
  reminder: Reminder | null;
  reminders?: Reminder[];
};

// The reminder closest in time, shown first. Without upcoming reminders it shows an empty state.
// Translucent card for the dark top panel: a faint tint of the focus text, no hairline edge.
export function NextReminderCard({ reminder, reminders = [] }: NextReminderCardProps) {
  const { colors } = useTheme();

  if (!reminder) {
    return (
      <View
        className="flex-1 justify-center rounded-block p-5"
        style={{ backgroundColor: withAlpha(colors.focusText, 0.1), minHeight: 96 }}
      >
        <Text className="font-regular text-lg text-focus-text" style={{ opacity: 0.6 }}>
          Sin recordatorios próximos
        </Text>
      </View>
    );
  }

  const remindAt = new Date(reminder.remindAt);

  const upcoming = reminders
    .sort((a, b) => a.remindAt - b.remindAt)
    .slice(0, 3);

  return (
    <View className="relative flex-1" style={{ minHeight: 96 }}>
      {upcoming.slice(1, 3).reverse().map((item, reverseIndex) => {
        const layer = reverseIndex === 0 ? 2 : 1;
        return (
          <View
            key={item.id}
            pointerEvents="none"
            className="absolute inset-x-0 rounded-block"
            style={{
              height: 96,
              top: 8 * layer,
              transform: [{ scale: layer === 1 ? 0.95 : 0.90 }],
              opacity: layer === 1 ? 0.72 : 0.52,
              backgroundColor: withAlpha(colors.focusText, 0.12),
            }}
          />
        );
      })}
    <View
      className="justify-between rounded-block p-5"
      style={{ backgroundColor: withAlpha(colors.focusText, 0.2), minHeight: 96 }}
    >
      <Text className="font-medium text-xs uppercase text-focus-text" style={{ opacity: 0.6 }}>
        Próximo
      </Text>

      <View className="gap-1">
        <Text className="font-title text-lg text-focus-text" numberOfLines={1}>
          {reminder.title}
        </Text>
        <Text className="font-regular text-sm" style={{ color: colors.focusText, opacity: 0.8 }}>
          {formatShortDay(remindAt)} · {formatTime(remindAt)}
        </Text>
      </View>
    </View>
    </View>
  );
}
