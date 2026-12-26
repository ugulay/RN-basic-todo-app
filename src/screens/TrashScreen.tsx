import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '../components/IconButton';
import { ScreenHeader } from '../components/ScreenHeader';
import type { TaskListItem } from '../db/tasksRepo';
import { taskSummary, taskTitle } from '../domain/format';
import { t } from '../i18n';
import { useTasks } from '../state/TasksProvider';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

export function TrashScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { repo, today, restore, purge } = useTasks();
  const [items, setItems] = useState<TaskListItem[] | null>(null);

  const load = useCallback(
    async () => setItems(await repo.listTrash()),
    [repo],
  );
  useEffect(() => {
    load();
  }, [load]);

  const askPurge = (id: string) =>
    Alert.alert(t('delete_forever'), t('delete_forever_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete_forever'),
        style: 'destructive',
        onPress: () => purge([id]).then(load),
      },
    ]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader
        title={t('trash_title')}
        onBack={() => navigation.goBack()}
      />
      <Text style={styles.hint}>{t('trash_hint')}</Text>
      <FlatList
        data={items ?? []}
        keyExtractor={x => x.id}
        ListEmptyComponent={
          items ? <Text style={styles.hint}>{t('trash_empty')}</Text> : null
        }
        renderItem={({ item }) => {
          const title = taskTitle(item.title);
          const summary = taskSummary(item, today, true);
          return (
            <View style={styles.row}>
              <View style={styles.texts}>
                <Text style={styles.title} numberOfLines={2}>
                  {title}
                </Text>
                {summary !== '' && (
                  <Text style={styles.summary} numberOfLines={1}>
                    {summary}
                  </Text>
                )}
              </View>
              <IconButton
                name="restore"
                label={`${t('restore')}: ${title}`}
                color={colors.pri}
                onPress={() => restore([item.id]).then(load)}
              />
              <IconButton
                name="delete"
                label={`${t('delete_forever')}: ${title}`}
                color={colors.hot}
                onPress={() => askPurge(item.id)}
              />
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    hint: {
      fontSize: 15,
      color: c.mute,
      paddingHorizontal: 18,
      paddingBottom: 10,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 18,
      paddingRight: 6,
      minHeight: 60,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.line,
    },
    texts: { flex: 1, paddingVertical: 10 },
    title: { fontSize: 16.5, color: c.ink },
    summary: { fontSize: 14, color: c.mute, marginTop: 1 },
  });
