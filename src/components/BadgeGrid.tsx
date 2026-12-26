import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BADGES } from '../achievements';
import i18n, { t } from '../i18n';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

export function BadgeGrid({ unlocked }: { unlocked: string[] }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.grid}>
      {BADGES.map(b => {
        const has = unlocked.includes(b.id);
        const name = i18n.t(`badge_${b.id}`);
        return (
          <View
            key={b.id}
            style={styles.badge}
            accessible
            accessibilityLabel={has ? name : `${name}, ${t('locked')}`}
          >
            <Text style={[styles.icon, !has && styles.locked]}>{b.icon}</Text>
            <Text
              style={[styles.name, has && styles.owned]}
              maxFontSizeMultiplier={1.3}
            >
              {name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, marginTop: 14 },
    badge: { width: '25%', alignItems: 'center', paddingHorizontal: 2 },
    icon: { fontSize: 28 },
    locked: { opacity: 0.35 },
    name: { fontSize: 13, color: c.mute, textAlign: 'center', marginTop: 4 },
    owned: { color: c.ink },
  });
