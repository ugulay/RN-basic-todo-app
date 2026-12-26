import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  useNavigation,
  usePreventRemove,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  importImages,
  MAX_IMAGES,
  pickImages,
  removeFiles,
} from '../attachments/files';
import { Checkbox } from '../components/Checkbox';
import { Chip } from '../components/Chip';
import { DraftInput } from '../components/DraftInput';
import { IconButton } from '../components/IconButton';
import { ImageGrid } from '../components/ImageGrid';
import { KeyboardAvoider } from '../components/KeyboardAvoider';
import { ScreenHeader } from '../components/ScreenHeader';
import type { TaskDetail } from '../db/tasksRepo';
import { createAutosaver, type SaveState } from '../domain/autosave';
import { addDays, dayToDate } from '../domain/day';
import { formatDay, taskTitle } from '../domain/format';
import { t } from '../i18n';
import type { RootParams } from '../navigation';
import { todayKey } from '../progress';
import { useTasks } from '../state/TasksProvider';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

interface Draft {
  title: string;
  note: string;
  steps: Record<string, string>;
  newStep: string;
}

const STATE_TEXT = {
  saved: 'saved',
  saving: 'saving',
  failed: 'save_failed',
} as const;

export function TaskScreen() {
  const styles = useStyles(makeStyles);
  const { colors, scheme } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { id } = useRoute<RouteProp<RootParams, 'Task'>>().params;
  const { repo, today, reload, toggleDone, trash } = useTasks();

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [dateOpen, setDateOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newStep, setNewStep] = useState('');
  const newStepInput = useRef<TextInput>(null);
  // Text lives outside React state: re-rendering a very long note on every
  // key press would make typing lag. See DraftInput.
  const draft = useRef<Draft>({ title: '', note: '', steps: {}, newStep: '' });

  const refresh = useCallback(
    async () => setTask(await repo.get(id)),
    [repo, id],
  );

  useEffect(() => {
    let live = true;
    repo.get(id).then(found => {
      if (live && found) {
        draft.current = {
          title: found.title,
          note: found.note,
          steps: {},
          newStep: '',
        };
        setTask(found);
      }
    });
    return () => {
      live = false;
    };
  }, [repo, id]);

  const saver = useMemo(
    () =>
      createAutosaver<Draft>(async d => {
        await repo.saveText(id, { title: d.title, note: d.note });
        for (const [stepId, title] of Object.entries(d.steps)) {
          await repo.updateSubtask(stepId, { title });
        }
      }, setSaveState),
    [repo, id],
  );

  const edit = (change: Partial<Draft>) => {
    draft.current = { ...draft.current, ...change };
    saver.update(draft.current);
  };

  const commitNewStep = useCallback(async () => {
    const title = draft.current.newStep.trim();
    if (!title) {
      return;
    }
    // Emptied before saving, so the next step can be typed meanwhile.
    draft.current.newStep = '';
    setNewStep('');
    try {
      await repo.addSubtask(id, title);
    } catch (e) {
      const text = [title, draft.current.newStep].filter(Boolean).join(' ');
      draft.current.newStep = text;
      setNewStep(text);
      throw e;
    }
  }, [repo, id]);

  /** Stores everything typed so far; false when something could not be saved. */
  const saveAll = useCallback(async () => {
    try {
      await saver.flush();
      await commitNewStep();
    } catch {
      setSaveState('failed');
      return false;
    }
    if (saver.isClean()) {
      setSaveState('saved');
    }
    return saver.isClean();
  }, [saver, commitNewStep]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s !== 'active') {
        saveAll().then(refresh);
      }
    });
    return () => sub.remove();
  }, [saveAll, refresh]);

  // Leaving waits for the save; if it fails, the person decides.
  const leaving = useRef(false);
  const [canLeave, setCanLeave] = useState(false);
  const nextAction = useRef<Parameters<typeof navigation.dispatch>[0] | null>(
    null,
  );
  usePreventRemove(!canLeave, ({ data }) => {
    if (leaving.current) {
      return;
    }
    leaving.current = true;
    const leave = async () => {
      nextAction.current = data.action;
      await reload();
      setCanLeave(true);
    };
    saveAll().then(ok => {
      if (ok) {
        return leave();
      }
      leaving.current = false;
      Alert.alert(t('leave_unsaved_title'), t('leave_unsaved_body'), [
        { text: t('leave_anyway'), style: 'destructive', onPress: leave },
        { text: t('stay'), style: 'cancel' },
      ]);
    });
  });
  useEffect(() => {
    if (canLeave && nextAction.current) {
      navigation.dispatch(nextAction.current);
    }
  }, [canLeave, navigation]);

  if (!task) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScreenHeader onBack={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  const addPhotos = async (source: 'library' | 'camera') => {
    if (adding) {
      return;
    }
    const remaining = MAX_IMAGES - task.attachments.length;
    if (remaining <= 0) {
      Alert.alert(t('image_failed_title'), t('image_limit', { n: MAX_IMAGES }));
      return;
    }
    setAdding(true);
    try {
      const picked = await pickImages(source, remaining);
      if (picked.length > 0) {
        const { failed } = await importImages(repo, id, picked);
        await refresh();
        if (failed > 0) {
          Alert.alert(
            t('image_failed_title'),
            t('image_failed_body', { n: failed }),
          );
        }
      }
    } catch {
      Alert.alert(t('image_failed_title'), t('camera_failed_body'));
    } finally {
      setAdding(false);
    }
  };

  const deletePhoto = async (photoId: string) => {
    const file = await repo.deleteAttachment(photoId);
    await refresh();
    if (file) {
      await removeFiles([file]);
    }
  };

  const setDay = async (day: string | null) => {
    setDateOpen(false);
    setPickerOpen(false);
    await repo.setDueDay(id, day);
    await refresh();
  };

  const submitStep = async () => {
    await saveAll();
    await refresh();
  };

  const share = async () => {
    await saveAll();
    const now = await repo.get(id);
    if (now) {
      const steps = now.subtasks
        .map(s => `${s.done ? '[x]' : '[ ]'} ${s.title}`)
        .join('\n');
      const message = [taskTitle(now.title), now.note, steps]
        .filter(Boolean)
        .join('\n\n');
      Share.share({ message }).catch(() => undefined);
    }
  };

  const remove = async () => {
    if (await saveAll()) {
      await trash([id]);
      navigation.goBack();
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoider>
        <ScreenHeader onBack={() => navigation.goBack()}>
          <Text
            style={[styles.state, saveState === 'failed' && styles.failed]}
            accessibilityLiveRegion="polite"
          >
            {t(STATE_TEXT[saveState])}
          </Text>
          {saveState === 'failed' && (
            <Pressable
              accessibilityRole="button"
              style={styles.retry}
              onPress={() => saveAll().then(refresh)}
            >
              <Text style={styles.retryText}>{t('try_again')}</Text>
            </Pressable>
          )}
          <IconButton
            name={task.important ? 'star' : 'star-border'}
            label={t('important')}
            selected={task.important}
            color={task.important ? colors.star : colors.ink}
            onPress={() => repo.setImportant(id, !task.important).then(refresh)}
          />
          <IconButton name="share" label={t('share')} onPress={share} />
          <IconButton name="delete" label={t('delete')} onPress={remove} />
        </ScreenHeader>

        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.titleRow}>
            <Checkbox
              checked={task.done}
              title={taskTitle(task.title)}
              onChange={done => toggleDone(id, done).then(refresh)}
            />
            <DraftInput
              accessibilityLabel={t('title_placeholder')}
              style={styles.title}
              multiline
              scrollEnabled={false}
              submitBehavior="blurAndSubmit"
              readDraft={() => draft.current.title}
              onChangeText={title => edit({ title })}
              placeholder={t('title_placeholder')}
              placeholderTextColor={colors.mute}
            />
          </View>

          {(task.dueDay || dateOpen) && (
            <View style={styles.chips}>
              {dateOpen ? (
                <>
                  <Chip
                    label={t('today')}
                    selected={task.dueDay === today}
                    onPress={() => setDay(today)}
                  />
                  <Chip
                    label={t('tomorrow')}
                    selected={task.dueDay === addDays(today, 1)}
                    onPress={() => setDay(addDays(today, 1))}
                  />
                  <Chip
                    label={t('pick_date')}
                    onPress={() => setPickerOpen(true)}
                  />
                  {task.dueDay && (
                    <Chip
                      label={t('clear_date')}
                      onPress={() => setDay(null)}
                    />
                  )}
                </>
              ) : (
                <Chip
                  label={formatDay(task.dueDay!, today)}
                  onPress={() => setDateOpen(true)}
                />
              )}
            </View>
          )}
          {pickerOpen && (
            <DateTimePicker
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              themeVariant={scheme}
              accentColor={colors.pri}
              value={dayToDate(task.dueDay ?? today)}
              onChange={(event, date) => {
                setPickerOpen(false);
                if (event.type === 'set' && date) {
                  setDay(todayKey(date));
                }
              }}
            />
          )}

          <DraftInput
            accessibilityLabel={t('note_placeholder')}
            style={styles.note}
            multiline
            scrollEnabled={false}
            textAlignVertical="top"
            readDraft={() => draft.current.note}
            onChangeText={note => edit({ note })}
            placeholder={t('note_placeholder')}
            placeholderTextColor={colors.mute}
          />

          <ImageGrid images={task.attachments} onDelete={deletePhoto} />

          <Text style={styles.section} accessibilityRole="header">
            {t('steps')}
          </Text>
          {task.subtasks.map(step => (
            <View key={step.id} style={styles.step}>
              <Checkbox
                checked={step.done}
                title={step.title}
                onChange={done =>
                  repo.updateSubtask(step.id, { done }).then(refresh)
                }
              />
              <DraftInput
                style={[styles.stepText, step.done && styles.stepDone]}
                multiline
                scrollEnabled={false}
                submitBehavior="blurAndSubmit"
                accessibilityLabel={t('step')}
                readDraft={() => draft.current.steps[step.id] ?? step.title}
                onChangeText={title =>
                  edit({ steps: { ...draft.current.steps, [step.id]: title } })
                }
              />
              <IconButton
                name="close"
                size={20}
                color={colors.mute}
                label={t('delete_step')}
                onPress={() => {
                  const steps = { ...draft.current.steps };
                  delete steps[step.id];
                  draft.current = { ...draft.current, steps };
                  repo.deleteSubtask(step.id).then(refresh);
                }}
              />
            </View>
          ))}
          <View style={styles.step}>
            <IconButton
              name="add"
              label={t('add')}
              color={colors.mute}
              onPress={() =>
                newStep.trim() ? submitStep() : newStepInput.current?.focus()
              }
            />
            <TextInput
              ref={newStepInput}
              accessibilityLabel={t('add_step')}
              style={styles.stepText}
              value={newStep}
              onChangeText={v => {
                draft.current.newStep = v;
                setNewStep(v);
              }}
              onSubmitEditing={submitStep}
              submitBehavior="submit"
              returnKeyType="done"
              placeholder={t('add_step')}
              placeholderTextColor={colors.mute}
            />
          </View>
        </ScrollView>

        <View style={styles.tools}>
          <IconButton
            name="photo-library"
            label={t('add_photo')}
            onPress={() => addPhotos('library')}
          />
          <IconButton
            name="photo-camera"
            label={t('take_photo')}
            onPress={() => addPhotos('camera')}
          />
          <IconButton
            name="checklist"
            label={t('steps')}
            onPress={() => newStepInput.current?.focus()}
          />
          <IconButton
            name="event"
            label={t('set_date')}
            selected={dateOpen}
            onPress={() => setDateOpen(v => !v)}
          />
        </View>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    state: { flex: 1, fontSize: 14, color: c.mute },
    failed: { color: c.hot, fontWeight: '600' },
    retry: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
    retryText: { color: c.pri, fontWeight: '700', fontSize: 14 },
    content: { paddingHorizontal: 18, paddingBottom: 32 },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginLeft: -12,
    },
    title: {
      paddingHorizontal: 0,
      flex: 1,
      fontSize: 25,
      lineHeight: 31,
      fontWeight: '700',
      letterSpacing: -0.4,
      color: c.ink,
      paddingTop: 8,
      paddingBottom: 8,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
    note: {
      paddingHorizontal: 0,
      fontSize: 16.5,
      lineHeight: 26,
      color: c.ink,
      minHeight: 72,
      marginTop: 8,
    },
    section: {
      fontSize: 14.5,
      fontWeight: '600',
      color: c.mute,
      marginTop: 24,
    },
    step: {
      flexDirection: 'row',
      alignItems: 'center',
      marginLeft: -12,
      marginRight: -12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.line,
    },
    stepText: {
      paddingHorizontal: 0,
      flex: 1,
      fontSize: 16,
      color: c.ink,
      minHeight: 48,
      paddingVertical: 12,
    },
    stepDone: { color: c.mute, textDecorationLine: 'line-through' },
    tools: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
      paddingVertical: 4,
    },
  });
