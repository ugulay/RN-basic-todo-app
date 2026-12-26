import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '../components/IconButton';
import { KeyboardAvoider } from '../components/KeyboardAvoider';
import { QuickAdd } from '../components/QuickAdd';
import { SelectionBar } from '../components/SelectionBar';
import { TaskRow } from '../components/TaskRow';
import { UndoBar } from '../components/UndoBar';
import { WeekStrip } from '../components/WeekStrip';
import { formatLongDay } from '../domain/format';
import { groupTasks, type SectionKey } from '../domain/sections';
import { useProgress } from '../hooks/useProgress';
import { t } from '../i18n';
import type { RootParams } from '../navigation';
import { useTasks } from '../state/TasksProvider';
import {
  useStyles,
  useTheme,
  type ThemePreference,
} from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

const SECTION_TITLE = {
  overdue: 'section_overdue',
  today: 'section_today',
  upcoming: 'section_upcoming',
  undated: 'section_undated',
  done: 'section_done',
} as const satisfies Record<SectionKey, string>;

const THEMES: {
  value: ThemePreference;
  label: 'theme_system' | 'theme_light' | 'theme_dark';
}[] = [
  { value: 'system', label: 'theme_system' },
  { value: 'light', label: 'theme_light' },
  { value: 'dark', label: 'theme_dark' },
];

export function HomeScreen() {
  const styles = useStyles(makeStyles);
  const { colors, preference, setPreference } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { tasks, today, repo, reload, toggleDone, setDoneMany, trash } =
    useTasks();
  const { progress, stats } = useProgress(today);

  const [showDone, setShowDone] = useState(false);
  const [selection, setSelection] = useState<string[] | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasUnreadable, setHasUnreadable] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      repo.listUnreadable().then(r => live && setHasUnreadable(r.length > 0));
      return () => {
        live = false;
      };
    }, [repo]),
  );

  const sections = useMemo(
    () =>
      groupTasks(tasks, today).map(g => ({
        key: g.key,
        count: g.tasks.length,
        data: g.key === 'done' && !showDone ? [] : g.tasks,
      })),
    [tasks, today, showDone],
  );

  const toggleSelected = useCallback((id: string) => {
    setSelection(now => {
      const next = now?.includes(id)
        ? now.filter(x => x !== id)
        : [...(now ?? []), id];
      return next.length > 0 ? next : null;
    });
  }, []);
  const open = useCallback(
    (id: string) => navigation.navigate('Task', { id }),
    [navigation],
  );
  const removeOne = useCallback((id: string) => trash([id]), [trash]);

  const add = async (title: string, forToday: boolean) => {
    await repo.create(title, forToday ? today : null);
    await reload();
  };

  const go = (screen: 'Trash' | 'Unreadable') => {
    setMenuOpen(false);
    navigation.navigate(screen);
  };

  const completeSelected = () => {
    if (selection) {
      const allDone = selection.every(id => tasks.find(x => x.id === id)?.done);
      setDoneMany(selection, !allDone);
      setSelection(null);
    }
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.top}>
        <View style={styles.titles}>
          <Text style={styles.title} accessibilityRole="header">
            {t('home_title')}
          </Text>
          <Text style={styles.date}>{formatLongDay(today)}</Text>
        </View>
        <IconButton
          name="search"
          label={t('search')}
          onPress={() => navigation.navigate('Search')}
        />
        <IconButton
          name="bar-chart"
          label={t('progress_title')}
          onPress={() => navigation.navigate('Progress')}
        />
        <IconButton
          name="more-vert"
          label={t('more')}
          onPress={() => setMenuOpen(true)}
        />
      </View>
      <WeekStrip progress={progress} today={today} />
      <Text style={styles.streak}>
        {stats.currentStreak > 0 ? (
          <Text style={styles.streakHot}>
            {t('streak_line', { n: stats.currentStreak })}
          </Text>
        ) : (
          t('streak_none')
        )}
        {', '}
        {t('goal_line', { done: stats.todayCompleted, goal: stats.dailyGoal })}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoider>
        {selection && (
          <SelectionBar
            count={selection.length}
            onClose={() => setSelection(null)}
            onSelectAll={() =>
              setSelection(sections.flatMap(s => s.data.map(x => x.id)))
            }
            onComplete={completeSelected}
            onDelete={() => {
              if (selection.length > 0) {
                trash(selection);
                setSelection(null);
              }
            }}
          />
        )}
        <SectionList
          sections={sections}
          keyExtractor={x => x.id}
          extraData={selection}
          stickySectionHeadersEnabled={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={selection ? null : header}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{t('empty_home_title')}</Text>
              <Text style={styles.emptyBody}>{t('empty_home_body')}</Text>
            </View>
          }
          renderSectionHeader={({ section }) => {
            const label = t(SECTION_TITLE[section.key]);
            if (section.key !== 'done') {
              return (
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.section,
                    section.key === 'overdue' && styles.late,
                  ]}
                >
                  {label}
                </Text>
              );
            }
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${section.count}`}
                accessibilityState={{ expanded: showDone }}
                onPress={() => setShowDone(v => !v)}
                style={styles.doneHeader}
              >
                <Text style={styles.sectionText}>
                  {label} {section.count}
                </Text>
                <Icon
                  name={showDone ? 'expand-less' : 'expand-more'}
                  size={24}
                  color={colors.mute}
                />
              </Pressable>
            );
          }}
          renderItem={({ item }) => (
            <TaskRow
              item={item}
              today={today}
              selectionMode={!!selection}
              selected={selection?.includes(item.id)}
              onPress={selection ? toggleSelected : open}
              onLongPress={toggleSelected}
              onToggle={toggleDone}
              onDelete={removeOne}
            />
          )}
        />
        <UndoBar />
        <QuickAdd hidden={!!selection} onAdd={add} />
      </KeyboardAvoider>

      <Modal
        transparent
        visible={menuOpen}
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          style={styles.scrim}
          onPress={() => setMenuOpen(false)}
          accessibilityLabel={t('close')}
        >
          <View style={styles.menu} onStartShouldSetResponder={() => true}>
            {tasks.length > 0 && (
              <MenuItem
                label={t('menu_select')}
                onPress={() => {
                  setMenuOpen(false);
                  setSelection([]);
                }}
              />
            )}
            <MenuItem label={t('menu_trash')} onPress={() => go('Trash')} />
            {hasUnreadable && (
              <MenuItem
                label={t('menu_unreadable')}
                onPress={() => go('Unreadable')}
              />
            )}
            <Text style={styles.menuLabel}>{t('menu_theme')}</Text>
            {THEMES.map(th => (
              <MenuItem
                key={th.value}
                label={t(th.label)}
                checked={preference === th.value}
                onPress={() => setPreference(th.value)}
              />
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function MenuItem({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked?: boolean;
  onPress(): void;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'radio'}
      accessibilityState={checked === undefined ? undefined : { checked }}
      onPress={onPress}
      style={styles.menuItem}
    >
      <Text style={styles.menuText}>{label}</Text>
      {checked && <Icon name="check" size={20} color={colors.pri} />}
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    list: { flexGrow: 1, paddingBottom: 16 },
    header: { paddingHorizontal: 18, paddingTop: 10 },
    top: { flexDirection: 'row', alignItems: 'flex-start', marginRight: -12 },
    titles: { flex: 1 },
    title: {
      fontSize: 32,
      fontWeight: '700',
      letterSpacing: -0.7,
      color: c.ink,
    },
    date: { fontSize: 15, color: c.mute, marginTop: 1 },
    streak: { fontSize: 15, color: c.mute, marginTop: 10 },
    streakHot: { color: c.hot, fontWeight: '700' },
    section: {
      fontSize: 14.5,
      fontWeight: '600',
      color: c.mute,
      paddingHorizontal: 18,
      marginTop: 22,
      marginBottom: 2,
    },
    late: { color: c.hot },
    doneHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      minHeight: 48,
      marginTop: 12,
    },
    sectionText: { fontSize: 14.5, fontWeight: '600', color: c.mute },
    empty: { flex: 1, justifyContent: 'center', padding: 32, gap: 8 },
    emptyTitle: { fontSize: 21, fontWeight: '700', color: c.ink },
    emptyBody: { fontSize: 16, lineHeight: 24, color: c.mute },
    scrim: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.35)',
      alignItems: 'flex-end',
    },
    menu: {
      marginTop: 64,
      marginRight: 12,
      minWidth: 230,
      borderRadius: 18,
      paddingVertical: 8,
      backgroundColor: c.card,
    },
    menuLabel: {
      fontSize: 14,
      color: c.mute,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 4,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
      marginTop: 6,
    },
    menuItem: {
      minHeight: 48,
      paddingHorizontal: 20,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    menuText: { fontSize: 16, color: c.ink },
  });
