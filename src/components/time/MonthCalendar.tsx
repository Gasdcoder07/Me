import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { DarkPanel } from '@/components/ui/DarkPanel';
import { useTheme } from '@/theme/ThemeProvider';
import type { Reminder } from '@/types/reminders';
import {
  addMonths,
  dayKey,
  getMonthWeeks,
  isSameDay,
  monthTitle,
  startOfDay,
  WEEKDAY_LABELS_ES,
} from '@/utils/dates';

// Chips shown per day before collapsing the rest into "+N", as in the reference grid.
const MAX_CHIPS_PER_DAY = 2;
const CELL_MIN_HEIGHT = 92;
// Compact cells hold only the day number: no chips, so they can be short enough for a form.
const COMPACT_CELL_MIN_HEIGHT = 44;

type MonthHeaderProps = {
  // Any date inside the month being shown.
  month: Date;
  onChangeMonth: (month: Date) => void;
  // Tighter spacing for forms.
  compact?: boolean;
};

type MonthGridProps = {
  month: Date;
  selectedDate: Date | null;
  onSelectDate: (date: Date) => void;
  // Reminders of the month, grouped by dayKey. Each day shows up to two as chips.
  remindersByDay?: Map<string, Reminder[]>;
  // Tapping a day that has reminders calls this with the first one; a chip calls it with its own.
  onOpenReminder?: (reminder: Reminder) => void;
  // The reminder closest in time. Drawn as a solid black chip.
  nextReminderId?: string | null;
  // Current time in ms. Reminders before it are drawn muted. Without it, none is muted.
  now?: number;
  // Earlier days stay visible but cannot be picked.
  minDate?: Date;
  // Shorter rows, and the selected day is a solid black circle instead of a ring.
  compact?: boolean;
};

type MonthCalendarProps = MonthHeaderProps & MonthGridProps;

// Month header: prev/next outline buttons, the month title and the weekday row.
// Default has no background of its own, so it sits on the dark panel. Compact is ink on the canvas.
export function MonthHeader({ month, onChangeMonth, compact = false }: MonthHeaderProps) {
  const { colors } = useTheme();
  const ink = compact ? colors.ink : colors.focusText;

  return (
    <View className={compact ? 'gap-4 px-6 pb-3 pt-2' : 'gap-5 px-5 pb-5 pt-3'}>
      <View className="flex-row items-center justify-between">
        <NavButton
          label="Mes anterior"
          direction="prev"
          color={ink}
          onPress={() => onChangeMonth(addMonths(month, -1))}
        />
        <Text className="font-title text-xl" style={{ color: ink }}>
          {monthTitle(month)}
        </Text>
        <NavButton
          label="Mes siguiente"
          direction="next"
          color={ink}
          onPress={() => onChangeMonth(addMonths(month, 1))}
        />
      </View>

      <View className="flex-row">
        {WEEKDAY_LABELS_ES.map((label) => (
          <View key={label} className="flex-1 items-center">
            <Text
              className="font-medium text-xs"
              style={compact ? { color: colors.inkMuted } : { color: colors.focusText, opacity: 0.55 }}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// Grid of week rows on the canvas, separated by hairlines. Each day shows its number and reminder chips.
export function MonthGrid({
  month,
  selectedDate,
  onSelectDate,
  remindersByDay,
  onOpenReminder,
  nextReminderId = null,
  now,
  minDate,
  compact = false,
}: MonthGridProps) {
  const today = startOfDay(new Date());
  const weeks = useMemo(() => getMonthWeeks(month), [month]);

  return (
    <View>
      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} className="flex-row">
          {week.map((date, dayIndex) => {
            const dayReminders = date ? remindersByDay?.get(dayKey(date)) ?? [] : [];

            return (
              <DayCell
                key={dayIndex}
                date={date}
                dayIndex={dayIndex}
                hasTopBorder={weekIndex > 0}
                isToday={date !== null && isSameDay(date, today)}
                isSelected={date !== null && selectedDate !== null && isSameDay(date, selectedDate)}
                isDisabled={date !== null && minDate !== undefined && date < minDate}
                reminders={dayReminders}
                onOpenReminder={onOpenReminder}
                nextReminderId={nextReminderId}
                now={now}
                compact={compact}
                onSelect={onSelectDate}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

// Compact: header and grid flat on the canvas, edge to edge. Default: header and grid in one rounded dark block.
export function MonthCalendar(props: MonthCalendarProps) {
  const grid = (
    <MonthGrid
      month={props.month}
      selectedDate={props.selectedDate}
      onSelectDate={props.onSelectDate}
      remindersByDay={props.remindersByDay}
      onOpenReminder={props.onOpenReminder}
      nextReminderId={props.nextReminderId}
      now={props.now}
      minDate={props.minDate}
      compact={props.compact}
    />
  );

  if (props.compact) {
    return (
      <View>
        <MonthHeader month={props.month} onChangeMonth={props.onChangeMonth} compact />
        {grid}
      </View>
    );
  }

  return (
    <View style={{ borderRadius: 32, overflow: 'hidden' }}>
      <DarkPanel>
        <MonthHeader month={props.month} onChangeMonth={props.onChangeMonth} />
      </DarkPanel>
      {grid}
    </View>
  );
}

type NavButtonProps = {
  label: string;
  direction: 'prev' | 'next';
  color: string;
  onPress: () => void;
};

// Thin outline circle. The chevron points down in the icon set, so it is rotated.
function NavButton({ label, direction, color, onPress }: NavButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      className="h-10 w-10 items-center justify-center rounded-full"
      style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: color }}
    >
      <View style={{ transform: [{ rotate: direction === 'prev' ? '90deg' : '-90deg' }] }}>
        <Icon name="chevron" size={18} color={color} />
      </View>
    </Pressable>
  );
}

type DayCellProps = {
  date: Date | null;
  dayIndex: number;
  hasTopBorder: boolean;
  isToday: boolean;
  isSelected: boolean;
  isDisabled: boolean;
  reminders: Reminder[];
  onOpenReminder?: (reminder: Reminder) => void;
  nextReminderId: string | null;
  now?: number;
  compact: boolean;
  onSelect: (date: Date) => void;
};

// Memoized: the screen re-renders every minute for the clock, and most cells did not change.
const DayCell = memo(function DayCell({
  date,
  dayIndex,
  hasTopBorder,
  isToday,
  isSelected,
  isDisabled,
  reminders,
  onOpenReminder,
  nextReminderId,
  now,
  compact,
  onSelect,
}: DayCellProps) {
  const { colors } = useTheme();
  const cellStyle = {
    flex: 1,
    minHeight: compact ? COMPACT_CELL_MIN_HEIGHT : CELL_MIN_HEIGHT,
    paddingTop: compact ? 2 : 6,
    paddingHorizontal: 2,
    gap: 3,
    borderTopWidth: hasTopBorder ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.inkFaint,
  };

  if (!date) return <View style={cellStyle} />;

  const isWeekend = dayIndex === 0 || dayIndex === 6;
  // Default: today is the solid black dot, the selection a ring. Compact: the selection is the solid dot, today a ring.
  const isFilled = compact ? isSelected : isToday;
  const isRinged = compact ? isToday && !isSelected : isSelected && !isToday;
  const numberColor = isDisabled
    ? colors.inkFaint
    : isFilled
      ? colors.focusText
      : isWeekend
        ? colors.inkMuted
        : colors.ink;

  const shown = reminders.slice(0, MAX_CHIPS_PER_DAY);
  const hiddenCount = reminders.length - shown.length;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${date.getDate()}`}
      accessibilityState={{ selected: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      // The whole square opens the day's first reminder. Days without reminders select as before.
      onPress={() => (reminders[0] && onOpenReminder ? onOpenReminder(reminders[0]) : onSelect(date))}
      style={cellStyle}
    >
      <View
        className="h-7 w-7 items-center justify-center self-center rounded-full"
        style={{
          backgroundColor: isFilled ? colors.focus : 'transparent',
          borderWidth: isRinged ? 1.5 : 0,
          borderColor: colors.ink,
        }}
      >
        <Text className="font-medium text-sm" style={{ color: numberColor }}>
          {date.getDate()}
        </Text>
      </View>

      {reminders.length > 0 && (
        <View className="absolute bottom-1 self-center flex-row gap-1">
          {reminders.slice(0, 3).map((reminder) => (
            <View
              key={reminder.id}
              className="h-1 w-1 rounded-full"
              style={{ backgroundColor: isSelected ? colors.onAccent : colors.accent }}
            />
          ))}
        </View>
      )}

      {shown.map((reminder) => (
        <ReminderChip
          key={reminder.id}
          title={reminder.title}
          isNext={reminder.id === nextReminderId}
          hasPassed={now !== undefined && reminder.remindAt < now}
          onPress={() => onOpenReminder?.(reminder)}
        />
      ))}

      {hiddenCount > 0 && (
        <Text className="text-center font-medium" style={{ fontSize: 10, lineHeight: 13, color: colors.inkMuted }}>
          +{hiddenCount}
        </Text>
      )}
    </Pressable>
  );
});

type ReminderChipProps = {
  title: string;
  isNext: boolean;
  hasPassed: boolean;
  onPress: () => void;
};

// Truncated title on a soft fill. The next reminder is solid black; passed ones are outlined and muted.
// A tap opens the reminder. Being a nested Pressable, it does not also select the day under it.
function ReminderChip({ title, isNext, hasPassed, onPress }: ReminderChipProps) {
  const { colors } = useTheme();
  const surface = isNext
    ? { backgroundColor: colors.focus }
    : hasPassed
      ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.inkFaint }
      : { backgroundColor: colors.chip };

  const textColor = isNext ? colors.focusText : hasPassed ? colors.inkMuted : colors.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${title}`}
      hitSlop={4}
      onPress={onPress}
      className="rounded-md px-1 py-0.5"
      style={surface}
    >
      <Text numberOfLines={1} className="font-medium" style={{ fontSize: 10, lineHeight: 13, color: textColor }}>
        {title}
      </Text>
    </Pressable>
  );
}
