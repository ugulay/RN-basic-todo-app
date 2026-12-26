import React, { useRef } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

/**
 * A text field whose text lives outside React state.
 *
 * Android copies `defaultValue` into the field when it changes, and also when
 * the text style changes. So the value given stays the same while typing (a
 * change would drop letters), and moves to the latest draft only together with
 * a style change such as another theme (or the typed text would be lost).
 */
export function DraftInput({
  readDraft,
  ...props
}: Omit<TextInputProps, 'value' | 'defaultValue'> & { readDraft(): string }) {
  const style = JSON.stringify(StyleSheet.flatten(props.style));
  const given = useRef({ style, text: readDraft() });
  if (given.current.style !== style) {
    given.current = { style, text: readDraft() };
  }
  return <TextInput {...props} defaultValue={given.current.text} />;
}
