import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, StyleSheet } from 'react-native';

/**
 * KeyboardAvoidingView keeps a gap as tall as the navigation bar after the
 * keyboard closes on edge-to-edge Android, so it is only enabled while the
 * keyboard is open.
 */
export function KeyboardAvoider({ children }: { children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ];
    return () => subs.forEach(s => s.remove());
  }, []);
  return (
    <KeyboardAvoidingView style={styles.fill} behavior="padding" enabled={open}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
