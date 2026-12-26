import React, { memo, useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { attachmentUri } from '../attachments/files';
import type { TaskListItem } from '../db/tasksRepo';
import { taskSummary, taskTitle } from '../domain/format';
import { t } from '../i18n';
import { useStyles, useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';
import { Checkbox } from './Checkbox';

export interface TaskRowProps {
  item: TaskListItem;
  today: string;
  selected?: boolean;
  selectionMode?: boolean;
  onPress(id: string): void;
  onLongPress?(id: string): void;
  onToggle(id: string, done: boolean): void;
  onDelete?(id: string): void;
  testID?: string;
}

export const TaskRow = memo(function TaskRow(props: TaskRowProps) {
  const {
    item,
    today,
    selected,
    selectionMode,
    onPress,
    onLongPress,
    onToggle,
    onDelete,
  } = props;
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const swipe = useRef<Swipeable>(null);
  const title = taskTitle(item.title);
  const summary = taskSummary(item, today);

  const row = (
    <View
      testID={props.testID}
      style={[styles.row, selected && styles.selected]}
    >
      <Checkbox
        checked={selectionMode ? !!selected : item.done}
        title={title}
        onChange={next =>
          selectionMode ? onPress(item.id) : onToggle(item.id, next)
        }
      />
      <Pressable
        style={styles.main}
        accessibilityRole="button"
        accessibilityLabel={[title, summary, item.important && t('important')]
          .filter(Boolean)
          .join(', ')}
        accessibilityState={
          selectionMode ? { selected: !!selected } : undefined
        }
        onPress={() => onPress(item.id)}
        onLongPress={() => onLongPress?.(item.id)}
      >
        <View style={styles.texts}>
          <Text
            numberOfLines={2}
            style={[styles.title, item.done && styles.done]}
          >
            {title}
          </Text>
          {summary !== '' && (
            <Text numberOfLines={1} style={styles.summary}>
              {summary}
            </Text>
          )}
        </View>
        {item.important && (
          <Icon name="star" size={20} color={colors.star} />
        )}
        {item.firstAttachment && (
          <Image
            source={{ uri: attachmentUri(item.firstAttachment) }}
            style={styles.thumb}
            resizeMethod="resize"
          />
        )}
      </Pressable>
    </View>
  );

  if (selectionMode || !onDelete) {
    return row;
  }
  return (
    <Swipeable
      ref={swipe}
      overshootFriction={8}
      leftThreshold={80}
      rightThreshold={80}
      renderLeftActions={() => (
        <View style={[styles.action, styles.complete]}>
          <Icon
            name={item.done ? 'undo' : 'check'}
            size={24}
            color={colors.onpri}
          />
        </View>
      )}
      renderRightActions={() => (
        <View style={[styles.action, styles.remove]}>
          <Icon name="delete" size={24} color={colors.bg} />
        </View>
      )}
      onSwipeableOpen={direction => {
        swipe.current?.close();
        if (direction === 'left') {
          onToggle(item.id, !item.done);
        } else {
          onDelete(item.id);
        }
      }}
    >
      {row}
    </Swipeable>
  );
});

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bg,
      paddingLeft: 6,
      paddingRight: 18,
      minHeight: 60,
    },
    selected: { backgroundColor: c.soft },
    main: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 11,
      minHeight: 60,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.line,
    },
    texts: { flex: 1 },
    title: { fontSize: 16.5, lineHeight: 22, color: c.ink },
    done: { color: c.mute, textDecorationLine: 'line-through' },
    summary: { fontSize: 14, lineHeight: 19, color: c.mute, marginTop: 1 },
    thumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: c.soft },
    action: { width: 96, justifyContent: 'center', paddingHorizontal: 24 },
    complete: { backgroundColor: c.pri, alignItems: 'flex-start' },
    remove: { backgroundColor: c.hot, alignItems: 'flex-end' },
  });
