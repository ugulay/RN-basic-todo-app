import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BADGES } from '../achievements';
import { BadgeGrid } from '../components/BadgeGrid';
import { IconButton } from '../components/IconButton';
import { ScreenHeader } from '../components/ScreenHeader';
import { useProgress } from '../hooks/useProgress';
import i18n, { t } from '../i18n';
import { useTasks } from '../state/TasksProvider';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

const BAR_MAX = 72;

export function ProgressScreen() {
  const styles = useStyles(makeStyles);
  const navigation = useNavigation();
  const { today } = useTasks();
  const { stats, setDailyGoal } = useProgress(today);
  const max = Math.max(1, ...stats.last7.map(d => d.completed));

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader
        title={t('progress_title')}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.streak} accessible>
          <Text style={styles.big} maxFontSizeMultiplier={1.3}>
            {stats.currentStreak}
          </Text>
          <View style={styles.streakTexts}>
            <Text style={styles.body}>{t('day_streak')}</Text>
            <Text style={styles.body}>
              {t('best_streak', { n: stats.bestStreak })}
            </Text>
          </View>
        </View>

        <View style={styles.panel}>
          <View style={styles.between}>
            <Text style={styles.heading}>{t('level', { n: stats.level })}</Text>
            <Text style={styles.body}>
              {stats.xpIntoLevel}/{stats.xpSpan} XP
            </Text>
          </View>
          <View style={styles.track}>
            <View
              style={[styles.fill, { width: `${stats.levelProgress * 100}%` }]}
            />
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.heading}>{t('last_7_days')}</Text>
          <View style={styles.chart}>
            {stats.last7.map(d => {
              const height = d.completed
                ? Math.max(6, (d.completed / max) * BAR_MAX)
                : 4;
              return (
                <View key={d.key} style={styles.column} accessible>
                  <Text style={styles.small} maxFontSizeMultiplier={1.3}>
                    {d.completed || ''}
                  </Text>
                  <View
                    style={[
                      styles.bar,
                      { height },
                      d.completed === 0 && styles.barEmpty,
                    ]}
                  />
                  <Text
                    style={[styles.small, d.isToday && styles.today]}
                    maxFontSizeMultiplier={1.3}
                  >
                    {i18n.t(`dow_${d.dow}`)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.heading}>
            {t('badges')} {stats.unlockedBadges.length}/{BADGES.length}
          </Text>
          <BadgeGrid unlocked={stats.unlockedBadges} />
        </View>

        <View style={[styles.panel, styles.between]}>
          <Text style={styles.heading}>{t('daily_goal')}</Text>
          <View style={styles.stepper}>
            <IconButton
              name="remove"
              label={t('decrease')}
              onPress={() => setDailyGoal(stats.dailyGoal - 1)}
            />
            <Text style={styles.goal}>{stats.dailyGoal}</Text>
            <IconButton
              name="add"
              label={t('increase')}
              onPress={() => setDailyGoal(stats.dailyGoal + 1)}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    content: { paddingHorizontal: 18, paddingBottom: 28, gap: 14 },
    streak: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 12,
      marginVertical: 6,
    },
    streakTexts: { paddingBottom: 8 },
    big: {
      fontSize: 60,
      lineHeight: 66,
      fontWeight: '700',
      letterSpacing: -2,
      color: c.hot,
    },
    body: { fontSize: 15, color: c.mute },
    heading: { fontSize: 16, fontWeight: '700', color: c.ink },
    panel: { backgroundColor: c.card, borderRadius: 18, padding: 18 },
    between: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    track: {
      height: 8,
      borderRadius: 4,
      marginTop: 12,
      backgroundColor: c.line,
      overflow: 'hidden',
    },
    fill: { height: 8, borderRadius: 4, backgroundColor: c.pri },
    chart: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      marginTop: 12,
    },
    column: { alignItems: 'center', gap: 5, minWidth: 30 },
    small: { fontSize: 13, color: c.mute },
    today: { color: c.ink, fontWeight: '700' },
    bar: { width: 28, borderRadius: 6, backgroundColor: c.pri },
    barEmpty: { backgroundColor: c.line },
    stepper: { flexDirection: 'row', alignItems: 'center', marginVertical: -8 },
    goal: {
      fontSize: 21,
      fontWeight: '700',
      color: c.ink,
      minWidth: 32,
      textAlign: 'center',
    },
  });
