import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useTheme } from '../theme/ThemeProvider';

export function IconButton({
  name,
  label,
  onPress,
  color,
  size = 24,
  selected,
}: {
  name: string;
  label: string;
  onPress(): void;
  color?: string;
  size?: number;
  selected?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      android_ripple={{ color: colors.line, borderless: true, radius: 24 }}
      onPress={onPress}
      style={styles.hit}
    >
      <Icon name={name} size={size} color={color ?? colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
