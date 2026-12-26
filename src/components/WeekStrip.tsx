import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { dayToDate, lastSevenDays } from '../domain/day';
import { formatDay } from '../domain/format';
import i18n, { t } from '../i18n';
import type { Progress } from '../progress.types';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

const R = 15;
const LENGTH = 2 * Math.PI * R;

/** The last seven days as goal rings: the habit at a glance. */
export function WeekStrip({
  progress,
  today,
}: {
  progress: Progress;
  today: string;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {lastSevenDays(today).map(day => {
        const stat = progress.days[day];
        const done = stat?.completed ?? 0;
        const full = stat?.goalMet ?? false;
        const part = full ? 1 : Math.min(done / progress.dailyGoal, 1);
        const isToday = day === today;
        return (
          <View
            key={day}
            testID={`day-${day}`}
            style={styles.day}
            accessible
            accessibilityLabel={t('day_status', {
              day: formatDay(day, today),
              done,
              goal: progress.dailyGoal,
            })}
          >
            <Svg width={38} height={38} viewBox="0 0 36 36">
              <Circle
                cx={18}
                cy={18}
                r={R}
                stroke={full ? colors.pri : colors.line}
                strokeWidth={4}
                fill={full ? colors.pri : 'none'}
              />
              {part > 0 && !full && (
                <Circle
                  cx={18}
                  cy={18}
                  r={R}
                  fill="none"
                  stroke={colors.pri}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray={`${LENGTH * part} ${LENGTH * 2}`}
                  transform="rotate(-90 18 18)"
                />
              )}
              {full && (
                <Path
                  testID="day-full"
                  d="M12 18l4.500 4.500 8-9"
                  fill="none"
                  stroke={colors.onpri}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </Svg>
            <Text
              style={[styles.label, isToday && styles.today]}
              maxFontSizeMultiplier={1.4}
            >
              {i18n.t(`dow_${dayToDate(day).getDay()}`)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 16,
    },
    day: { alignItems: 'center', gap: 4 },
    label: { fontSize: 12, color: c.mute },
    today: { color: c.ink, fontWeight: '700' },
  });
