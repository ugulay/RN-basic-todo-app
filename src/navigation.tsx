import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeScreen } from './screens/HomeScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SearchScreen } from './screens/SearchScreen';
import { TaskScreen } from './screens/TaskScreen';
import { TrashScreen } from './screens/TrashScreen';
import { UnreadableScreen } from './screens/UnreadableScreen';

export type RootParams = {
  Home: undefined;
  Task: { id: string };
  Search: undefined;
  Trash: undefined;
  Unreadable: undefined;
  Progress: undefined;
};

const Stack = createNativeStackNavigator<RootParams>();

export function RootStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Task" component={TaskScreen} />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="Trash" component={TrashScreen} />
      <Stack.Screen name="Unreadable" component={UnreadableScreen} />
      <Stack.Screen name="Progress" component={ProgressScreen} />
    </Stack.Navigator>
  );
}
