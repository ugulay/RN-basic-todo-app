import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { t } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';

export function Checkbox({
  checked,
  title,
  onChange,
}: {
  checked: boolean;
  title: string;
  onChange(next: boolean): void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={t('mark_done', { title })}
      onPress={() => onChange(!checked)}
      style={styles.hit}
    >
      <View
        style={[
          styles.circle,
          { borderColor: checked ? colors.pri : colors.mute },
          checked && { backgroundColor: colors.pri },
        ]}
      >
        {checked && <Icon name="check" size={17} color={colors.onpri} />}
      </View>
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
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
