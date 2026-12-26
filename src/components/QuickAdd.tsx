import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { t } from '../i18n';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';
import { Chip } from './Chip';
import { IconButton } from './IconButton';

export function QuickAdd({
  hidden,
  onAdd,
}: {
  /** Out of sight, but what was typed is kept. */
  hidden: boolean;
  onAdd(title: string, forToday: boolean): Promise<void>;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [forToday, setForToday] = useState(false);
  const busy = useRef(false);

  const submit = async () => {
    const title = text.trim();
    if (!title || busy.current) {
      return;
    }
    busy.current = true;
    try {
      await onAdd(title, forToday);
      // Keep anything typed while the task was being written.
      setText(now => (now === text ? '' : now));
    } finally {
      busy.current = false;
    }
  };

  if (hidden) {
    return null;
  }
  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('add_task')}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        <Icon name="add" size={24} color={colors.onpri} />
        <Text style={styles.pillText}>{t('add_task')}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.panel}>
      <View style={styles.inputRow}>
        <TextInput
          autoFocus
          multiline
          style={styles.input}
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          submitBehavior="submit"
          returnKeyType="done"
          placeholder={t('new_task_placeholder')}
          placeholderTextColor={colors.mute}
        />
        <IconButton
          name="arrow-upward"
          label={t('add')}
          color={colors.pri}
          onPress={submit}
        />
      </View>
      <View style={styles.options}>
        <Chip
          testID="due-today"
          label={t('due_today')}
          selected={forToday}
          onPress={() => setForToday(true)}
        />
        <Chip
          label={t('due_none')}
          selected={!forToday}
          onPress={() => setForToday(false)}
        />
        <View style={styles.spring} />
        <IconButton
          name="close"
          label={t('close')}
          onPress={() => setOpen(false)}
        />
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 54,
      borderRadius: 27,
      paddingHorizontal: 20,
      marginHorizontal: 16,
      marginVertical: 12,
      backgroundColor: c.pri,
    },
    pressed: { opacity: 0.85 },
    pillText: { color: c.onpri, fontSize: 16, fontWeight: '600' },
    panel: {
      backgroundColor: c.card,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
      paddingLeft: 18,
      paddingRight: 8,
      paddingTop: 6,
      paddingBottom: 6,
    },
    inputRow: { flexDirection: 'row', alignItems: 'center' },
    input: {
      paddingHorizontal: 0,
      flex: 1,
      fontSize: 17,
      color: c.ink,
      minHeight: 48,
      maxHeight: 120,
      paddingVertical: 12,
    },
    options: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    spring: { flex: 1 },
  });
