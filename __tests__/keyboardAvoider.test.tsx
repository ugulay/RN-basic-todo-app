import React from 'react';
import { Keyboard, KeyboardAvoidingView } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { KeyboardAvoider } from '../src/components/KeyboardAvoider';

test('takes space only while the keyboard is open', () => {
  const listeners: Record<string, () => void> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    name: string,
    fn: () => void,
  ) => {
    listeners[name] = fn;
    return { remove: jest.fn() };
  }) as never);
  const view = render(<KeyboardAvoider />);
  const enabled = () =>
    view.UNSAFE_getByType(KeyboardAvoidingView).props.enabled;

  expect(enabled()).toBe(false);
  act(() => listeners.keyboardDidShow());
  expect(enabled()).toBe(true);
  act(() => listeners.keyboardDidHide());
  expect(enabled()).toBe(false);
});
