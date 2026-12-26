import * as RNFS from '@dr.pogodin/react-native-fs';
import {
  launchCamera,
  launchImageLibrary,
  type ImageLibraryOptions,
} from 'react-native-image-picker';
import uuid from 'react-native-uuid';
import type { TasksRepo } from '../db/tasksRepo';

export const MAX_IMAGES = 10;
const ORPHAN_AGE = 24 * 3600000;

export interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

// Resolved on every use: the app container path can change between updates.
const dir = () => `${RNFS.DocumentDirectoryPath}/attachments`;
const pathOf = (fileName: string) => `${dir()}/${fileName}`;

export const attachmentUri = (fileName: string) => `file://${pathOf(fileName)}`;

export async function pickImages(
  source: 'library' | 'camera',
  remaining: number,
): Promise<PickedImage[]> {
  if (remaining <= 0) {
    return [];
  }
  const options: ImageLibraryOptions = {
    mediaType: 'photo',
    maxWidth: 2048,
    maxHeight: 2048,
    quality: 0.8,
    selectionLimit: remaining,
    assetRepresentationMode: 'compatible',
  };
  const result =
    source === 'camera'
      ? await launchCamera(options)
      : await launchImageLibrary(options);
  if (result.errorCode) {
    throw new Error(result.errorCode);
  }
  return (result.assets ?? [])
    .filter(a => a.uri)
    .slice(0, remaining)
    .map(a => ({ uri: a.uri!, width: a.width ?? 0, height: a.height ?? 0 }));
}

/** The picker leaves its own copy of every photo in the cache. */
async function removePickerCopies(): Promise<void> {
  try {
    const entries = await RNFS.readDir(RNFS.CachesDirectoryPath);
    await Promise.all(
      entries
        .filter(e => e.name.startsWith('rn_image_picker_lib_temp_'))
        .map(e => RNFS.unlink(e.path).catch(() => undefined)),
    );
  } catch {
    // Only tidying up: the photo itself is already stored.
  }
}

export async function removeFiles(names: string[]): Promise<void> {
  await Promise.all(
    names.map(n => RNFS.unlink(pathOf(n)).catch(() => undefined)),
  );
}

/** File first, row second: a row never points at a file that was not written. */
export async function importImages(
  repo: TasksRepo,
  taskId: string,
  picked: PickedImage[],
): Promise<{ added: number; failed: number }> {
  await RNFS.mkdir(dir());
  let added = 0;
  let failed = 0;
  for (const image of picked) {
    const id = String(uuid.v4());
    const fileName = `${id}.jpg`;
    try {
      // The picker reports a photo it could not read as an empty file.
      if (image.width < 0 || image.height < 0) {
        throw new Error('unreadable picture');
      }
      await RNFS.copyFile(
        decodeURI(image.uri).replace(/^file:\/\//, ''),
        pathOf(fileName),
      );
      if (Number((await RNFS.stat(pathOf(fileName))).size) === 0) {
        throw new Error('empty picture');
      }
      await repo.addAttachment(taskId, {
        id,
        fileName,
        width: image.width,
        height: image.height,
      });
      added++;
    } catch {
      await removeFiles([fileName]);
      failed++;
    }
  }
  await removePickerCopies();
  return { added, failed };
}

/** Deletes files left behind by an interrupted import or delete. */
export async function sweepOrphans(
  repo: TasksRepo,
  now: number,
): Promise<number> {
  if (!(await RNFS.exists(dir()))) {
    return 0;
  }
  const entries = await RNFS.readDir(dir());
  const used = new Set(await repo.allAttachmentFiles());
  const orphans = entries.filter(
    e =>
      !used.has(e.name) &&
      now - new Date(e.mtime ?? now).getTime() > ORPHAN_AGE,
  );
  await removeFiles(orphans.map(e => e.name));
  return orphans.length;
}
