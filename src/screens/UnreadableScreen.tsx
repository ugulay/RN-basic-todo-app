import React, { useEffect, useState } from 'react';
import { FlatList, Share, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import type { UnreadableRecord } from '../db/tasksRepo';
import { t } from '../i18n';
import { useTasks } from '../state/TasksProvider';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

export function UnreadableScreen() {
  const styles = useStyles(makeStyles);
  const navigation = useNavigation();
  const { repo } = useTasks();
  const [items, setItems] = useState<UnreadableRecord[]>([]);

  useEffect(() => {
    repo.listUnreadable().then(setItems);
  }, [repo]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader
        title={t('unreadable_title')}
        onBack={() => navigation.goBack()}
      />
      <FlatList
        data={items}
        keyExtractor={x => x.key}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.body}>{t('unreadable_body')}</Text>
        }
        renderItem={({ item }) => {
          const { raw } = item;
          return (
            <View style={styles.card}>
              <Text style={styles.raw} numberOfLines={12} selectable>
                {raw ?? t('unreadable_no_text')}
              </Text>
              {raw !== null && (
                <Button
                  kind="quiet"
                  label={t('share')}
                  onPress={() =>
                    Share.share({ message: raw }).catch(() => undefined)
                  }
                />
              )}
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
    list: { paddingHorizontal: 18, paddingBottom: 24, gap: 12 },
    body: { fontSize: 15.5, lineHeight: 23, color: c.mute, marginBottom: 6 },
    card: { backgroundColor: c.card, borderRadius: 16, padding: 16, gap: 14 },
    raw: { fontSize: 15, lineHeight: 22, color: c.ink },
  });
