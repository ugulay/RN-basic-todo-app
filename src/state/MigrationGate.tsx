import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { sweepOrphans } from '../attachments/files';
import { Button } from '../components/Button';
import { openDb } from '../db/openDb';
import { createTasksRepo, type TasksRepo } from '../db/tasksRepo';
import type { Db } from '../db/types';
import { t } from '../i18n';
import { legacyAsText, runLegacyMigration } from '../legacy/migrate';
import { mmkvLegacySource } from '../legacy/source';
import { storage } from '../progress';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';
import { purgeTasks, TasksProvider } from './TasksProvider';

const NOTICE_KEY = 'notice.unreadable';
const legacy = mmkvLegacySource();

async function cleanUp(repo: TasksRepo) {
  try {
    const expired = await repo.expiredTrash();
    if (expired.length > 0) {
      await purgeTasks(repo, legacy, expired);
    }
    await sweepOrphans(repo, Date.now());
  } catch (e) {
    // Housekeeping only; it runs again on the next start.
    console.warn('Cleanup failed', e);
  }
}

/** Opens the database and moves 3.x tasks in before any list is drawn. */
export function MigrationGate({ children }: { children: React.ReactNode }) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const [repo, setRepo] = useState<TasksRepo | null>(null);
  const [failed, setFailed] = useState(false);
  const db = useRef<Db | null>(null);

  const start = useCallback(async () => {
    setFailed(false);
    try {
      db.current ??= await openDb();
      await runLegacyMigration(db.current, legacy, Date.now());
      const next = createTasksRepo(db.current);
      await cleanUp(next);
      setRepo(next);

      const unreadable = (await next.listUnreadable()).length;
      if (unreadable > 0 && !storage.getString(NOTICE_KEY)) {
        storage.set(NOTICE_KEY, '1');
        Alert.alert(
          t('notice_unreadable_title', { n: unreadable }),
          t('notice_unreadable_body'),
        );
      }
    } catch (e) {
      console.warn('Startup failed', e);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    start();
  }, [start]);

  if (failed) {
    return (
      <View style={styles.center}>
        <Text style={styles.title} accessibilityRole="header">
          {t('migration_failed_title')}
        </Text>
        <Text style={styles.body}>{t('migration_failed_body')}</Text>
        <Button label={t('try_again')} onPress={start} />
        <Button
          kind="quiet"
          label={t('share_my_tasks')}
          onPress={() =>
            Share.share({ message: legacyAsText(legacy) }).catch(
              () => undefined,
            )
          }
        />
      </View>
    );
  }
  if (!repo) {
    return (
      <View style={styles.center} accessibilityLabel={t('migrating')}>
        <ActivityIndicator color={colors.pri} size="large" />
      </View>
    );
  }
  return (
    <TasksProvider repo={repo} legacy={legacy}>
      {children}
    </TasksProvider>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    center: {
      flex: 1,
      justifyContent: 'center',
      padding: 28,
      gap: 14,
      backgroundColor: c.bg,
    },
    title: {
      fontSize: 24,
      fontWeight: '700',
      color: c.ink,
      letterSpacing: -0.4,
    },
    body: { fontSize: 16, lineHeight: 24, color: c.mute, marginBottom: 8 },
  });
