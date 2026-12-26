module.exports = {
  preset: 'react-native',
  setupFiles: ['./jest.setup.js'],
  testPathIgnorePatterns: ['/node_modules/', '/__tests__/helpers/', '/.superpowers/'],
  transformIgnorePatterns: [
    'node_modules/(?!(@react-native|react-native|@react-native-community|@react-navigation|@op-engineering|@dr\\.pogodin|react-native-vector-icons|react-native-gesture-handler|react-native-safe-area-context)/)',
  ],
};
