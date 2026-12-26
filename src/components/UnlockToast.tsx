import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BADGES } from '../achievements';
import { useProgress } from '../hooks/useProgress';
import i18n, { t } from '../i18n';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

/** Announces a newly unlocked badge above whichever screen is open. */
export function UnlockToast() {
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { progress } = useProgress();
  const known = useRef(progress.unlockedBadges.length);
  const [badgeId, setBadgeId] = useState<string | null>(null);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const now = progress.unlockedBadges;
    if (now.length > known.current) {
      setBadgeId(now[now.length - 1]);
    }
    known.current = now.length;
  }, [progress.unlockedBadges]);

  useEffect(() => {
    if (!badgeId) {
      return;
    }
    const move = (toValue: number) =>
      Animated.timing(anim, { toValue, duration: 250, useNativeDriver: true });
    move(1).start();
    const timer = setTimeout(
      () => move(0).start(({ finished }) => finished && setBadgeId(null)),
      2500,
    );
    return () => clearTimeout(timer);
  }, [badgeId, anim]);

  if (!badgeId) {
    return null;
  }
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          top: insets.top + 10,
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [-20, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Text style={styles.icon}>
        {BADGES.find(b => b.id === badgeId)?.icon ?? '🏅'}
      </Text>
      <Text style={styles.text}>
        {t('unlocked_badge', { name: i18n.t(`badge_${badgeId}`) })}
      </Text>
    </Animated.View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    toast: {
      position: 'absolute',
      left: 16,
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 14,
      borderRadius: 16,
      backgroundColor: c.ink,
    },
    icon: { fontSize: 24 },
    text: { flex: 1, fontSize: 16, fontWeight: '600', color: c.bg },
  });
