import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

export function Chip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress(): void;
  testID?: string;
}) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onPress}
      style={[styles.chip, selected && styles.on]}
    >
      <Text style={[styles.label, selected && styles.labelOn]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    chip: {
      minHeight: 36,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 6,
      justifyContent: 'center',
      backgroundColor: c.soft,
    },
    on: { backgroundColor: c.pri },
    label: { fontSize: 14, color: c.ink, fontWeight: '500' },
    labelOn: { color: c.onpri },
  });
