import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip } from '../components/Chip';
import { ScreenHeader } from '../components/ScreenHeader';
import { TaskRow } from '../components/TaskRow';
import type { SearchFilters, TaskListItem } from '../db/tasksRepo';
import { t } from '../i18n';
import type { RootParams } from '../navigation';
import { useTasks } from '../state/TasksProvider';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

const FILTERS = [
  { key: 'important', label: 'important' },
  { key: 'withImages', label: 'filter_images' },
  { key: 'done', label: 'filter_done' },
] as const;

export function SearchScreen() {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootParams>>();
  // `tasks` changes after every edit, so results stay current.
  const { repo, tasks, today, toggleDone } = useTasks();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>({});
  const [results, setResults] = useState<TaskListItem[]>([]);
  const latest = useRef(0);
  const active = query.trim() !== '' || Object.values(filters).some(Boolean);

  useEffect(() => {
    const mine = ++latest.current;
    if (!active) {
      setResults([]);
      return;
    }
    repo.search(query, filters).then(found => {
      if (mine === latest.current) {
        setResults(found);
      }
    });
  }, [repo, query, filters, active, tasks]);

  const open = useCallback(
    (id: string) => navigation.navigate('Task', { id }),
    [navigation],
  );

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader onBack={() => navigation.goBack()}>
        <TextInput
          autoFocus
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          placeholder={t('search_placeholder')}
          placeholderTextColor={colors.mute}
        />
      </ScreenHeader>
      <View style={styles.filters}>
        {FILTERS.map(f => (
          <Chip
            key={f.key}
            label={t(f.label)}
            selected={filters[f.key]}
            onPress={() =>
              setFilters(now => ({ ...now, [f.key]: !now[f.key] }))
            }
          />
        ))}
      </View>
      <FlatList
        data={results}
        keyExtractor={x => x.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          active ? <Text style={styles.empty}>{t('search_empty')}</Text> : null
        }
        renderItem={({ item }) => (
          <TaskRow
            testID="search-row"
            item={item}
            today={today}
            onPress={open}
            onToggle={toggleDone}
          />
        )}
      />
    </SafeAreaView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    input: {
      flex: 1,
      minHeight: 48,
      fontSize: 17,
      color: c.ink,
      marginRight: 12,
    },
    filters: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: 18,
      paddingBottom: 10,
    },
    empty: { padding: 24, fontSize: 16, color: c.mute },
  });
