import { storage } from '../progress';
import type { LegacySource } from './migrate';

export function mmkvLegacySource(): LegacySource {
  return {
    keys: () => storage.getAllKeys(),
    getString: key => storage.getString(key),
    delete: key => storage.delete(key),
  };
}
