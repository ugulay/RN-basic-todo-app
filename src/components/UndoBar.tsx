import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { useTasks } from '../state/TasksProvider';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

const VISIBLE_MS = 5000;

export function UndoBar() {
  const styles = useStyles(makeStyles);
  const { undoIds, dismissUndo, restore } = useTasks();

  useEffect(() => {
    if (undoIds) {
      const timer = setTimeout(dismissUndo, VISIBLE_MS);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new delete restarts the clock
  }, [undoIds]);

  if (!undoIds) {
    return null;
  }
  return (
    <View style={styles.bar} accessibilityLiveRegion="polite">
      <Text style={styles.text}>
        {undoIds.length === 1
          ? t('deleted_one')
          : t('deleted_many', { n: undoIds.length })}
      </Text>
      <Pressable
        accessibilityRole="button"
        style={styles.button}
        onPress={() => restore(undoIds)}
      >
        <Text style={styles.action}>{t('undo')}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 16,
      paddingLeft: 18,
      borderRadius: 14,
      backgroundColor: c.ink,
    },
    text: { flex: 1, color: c.bg, fontSize: 15 },
    button: { minHeight: 48, paddingHorizontal: 18, justifyContent: 'center' },
    action: {
      color: c.bg,
      fontSize: 15,
      fontWeight: '700',
      textDecorationLine: 'underline',
    },
  });
