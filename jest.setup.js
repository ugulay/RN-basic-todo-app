/* eslint-env jest */
import 'react-native-gesture-handler/jestSetup';

// Mock device localization so i18n can resolve a locale during tests.
jest.mock('react-native-localize', () => ({
  getLocales: () => [
    {
      countryCode: 'US',
      languageTag: 'en-US',
      languageCode: 'en',
      isRTL: false,
    },
  ],
  findBestLanguageTag: () => ({ languageTag: 'en-US', isRTL: false }),
}));

// Mock the MMKV native storage with a simple in-memory implementation.
jest.mock('react-native-mmkv', () => {
  const store = new Map();
  const listeners = new Set();
  const notify = key => listeners.forEach(l => l(key));
  return {
    MMKV: jest.fn().mockImplementation(() => ({
      set: (key, value) => {
        store.set(key, value);
        notify(key);
      },
      getString: key => store.get(key),
      delete: key => {
        store.delete(key);
        notify(key);
      },
      clearAll: () => store.clear(),
      getAllKeys: () => Array.from(store.keys()),
      addOnValueChangedListener: l => {
        listeners.add(l);
        return { remove: () => listeners.delete(l) };
      },
    })),
  };
});

// op-sqlite backed by Node's real SQLite.
jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(() => {
    const { DatabaseSync } = require('node:sqlite');
    const raw = new DatabaseSync(':memory:');
    return {
      execute: async (sql, params = []) => ({
        rows: raw.prepare(sql).all(...params),
      }),
    };
  }),
}));

// In-memory file system: path -> { mtime }.
jest.mock('@dr.pogodin/react-native-fs', () => {
  const files = new Map();
  const strip = p => p.replace(/^file:\/\//, '');
  return {
    __files: files,
    DocumentDirectoryPath: '/docs',
    CachesDirectoryPath: '/cache',
    stat: jest.fn(async p => {
      const f = files.get(strip(p));
      if (!f) {
        throw new Error('ENOENT');
      }
      return { size: f.size ?? 1 };
    }),
    mkdir: jest.fn(async () => {}),
    copyFile: jest.fn(async (from, to) => {
      if (!files.has(strip(from))) {
        throw new Error('ENOENT');
      }
      files.set(strip(to), { ...files.get(strip(from)), mtime: new Date() });
    }),
    exists: jest.fn(
      async p => files.has(strip(p)) || strip(p) === '/docs/attachments',
    ),
    unlink: jest.fn(async p => {
      if (!files.delete(strip(p))) {
        throw new Error('ENOENT');
      }
    }),
    readDir: jest.fn(async dir =>
      [...files]
        .filter(([p]) => p.startsWith(dir + '/'))
        .map(([path, f]) => ({
          path,
          name: path.slice(dir.length + 1),
          mtime: f.mtime,
          isFile: () => true,
        })),
    ),
  };
});

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
  launchCamera: jest.fn(async () => ({ didCancel: true })),
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: 'DateTimePicker',
}));

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Circle: 'Circle',
  Path: 'Path',
}));

// Vector icons render to a simple component in tests.
jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
