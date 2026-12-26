import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { attachmentUri } from '../attachments/files';
import type { Attachment } from '../db/tasksRepo';
import { t } from '../i18n';
import { useStyles } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';
import { IconButton } from './IconButton';

export function ImageGrid({
  images,
  onDelete,
}: {
  images: Attachment[];
  onDelete(id: string): void;
}) {
  const styles = useStyles(makeStyles);
  const [openId, setOpenId] = useState<string | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const open = images.find(i => i.id === openId);

  if (images.length === 0) {
    return null;
  }
  const askDelete = (id: string) =>
    Alert.alert(t('delete_image'), t('delete_image_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: () => {
          setOpenId(null);
          onDelete(id);
        },
      },
    ]);

  return (
    <View style={styles.grid}>
      {images.map(image => {
        const gone = missing.includes(image.id);
        return (
          <Pressable
            key={image.id}
            accessibilityRole="imagebutton"
            accessibilityLabel={gone ? t('image_missing') : t('open_image')}
            onPress={() => (gone ? askDelete(image.id) : setOpenId(image.id))}
            style={[styles.cell, images.length === 1 && styles.single]}
          >
            {gone ? (
              <Text style={styles.gone}>{t('image_missing')}</Text>
            ) : (
              <Image
                testID={`photo-${image.id}`}
                source={{ uri: attachmentUri(image.fileName) }}
                style={styles.image}
                resizeMethod="resize"
                onError={() => setMissing(m => [...m, image.id])}
              />
            )}
          </Pressable>
        );
      })}
      <Modal
        visible={!!open}
        animationType="fade"
        onRequestClose={() => setOpenId(null)}
      >
        <SafeAreaView style={styles.viewer}>
          <View style={styles.viewerBar}>
            <IconButton
              name="close"
              label={t('close')}
              color="#ffffff"
              onPress={() => setOpenId(null)}
            />
            <IconButton
              name="delete"
              label={t('delete_image')}
              color="#ffffff"
              onPress={() => open && askDelete(open.id)}
            />
          </View>
          {open && (
            <Image
              source={{ uri: attachmentUri(open.fileName) }}
              style={styles.full}
              resizeMode="contain"
            />
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    cell: {
      flexGrow: 1,
      flexBasis: '46%',
      height: 132,
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: c.soft,
      justifyContent: 'center',
    },
    single: { height: 210 },
    image: { width: '100%', height: '100%' },
    gone: { textAlign: 'center', color: c.mute, fontSize: 14, padding: 12 },
    viewer: { flex: 1, backgroundColor: '#000000' },
    viewerBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 6,
    },
    full: { flex: 1 },
  });
