import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';
import { IconButton } from './IconButton';

export function ScreenHeader({
  title,
  onBack,
  children,
}: {
  title?: string;
  onBack(): void;
  children?: React.ReactNode;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.row}>
      <IconButton name="arrow-back" label={t('back')} onPress={onBack} />
      {title !== undefined && (
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      )}
      {children}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 6,
      minHeight: 56,
    },
    title: {
      flex: 1,
      fontSize: 21,
      fontWeight: '700',
      color: c.ink,
      letterSpacing: -0.3,
    },
  });
