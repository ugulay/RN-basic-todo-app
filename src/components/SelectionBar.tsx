import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';
import { IconButton } from './IconButton';

export function SelectionBar(props: {
  count: number;
  onClose(): void;
  onSelectAll(): void;
  onComplete(): void;
  onDelete(): void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.bar}>
      <IconButton name="close" label={t('cancel')} onPress={props.onClose} />
      <Text style={styles.count}>
        {t('selected_count', { n: props.count })}
      </Text>
      <IconButton
        name="select-all"
        label={t('select_all')}
        onPress={props.onSelectAll}
      />
      <IconButton
        name="done-all"
        label={t('complete_selected')}
        onPress={props.onComplete}
      />
      <IconButton name="delete" label={t('delete')} onPress={props.onDelete} />
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 6,
      backgroundColor: c.soft,
    },
    count: { flex: 1, fontSize: 17, fontWeight: '600', color: c.ink },
  });
