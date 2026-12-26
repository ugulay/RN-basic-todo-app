import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

export function Button({
  label,
  onPress,
  kind = 'primary',
}: {
  label: string;
  onPress(): void;
  kind?: 'primary' | 'quiet';
}) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[kind],
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.label,
          kind === 'primary' ? styles.onPrimary : styles.onQuiet,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    base: {
      minHeight: 52,
      borderRadius: 26,
      paddingHorizontal: 22,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primary: { backgroundColor: c.pri },
    quiet: { backgroundColor: c.soft },
    pressed: { opacity: 0.8 },
    label: { fontSize: 16, fontWeight: '600' },
    onPrimary: { color: c.onpri },
    onQuiet: { color: c.ink },
  });
