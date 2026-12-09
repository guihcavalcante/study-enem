import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_STORAGE_KEY,
  loadThemePreference,
  normalizeThemeMode,
  saveThemePreference,
  toggleThemeMode,
} from './theme';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('normalizeThemeMode defaults to dark for unknown values and keeps light', () => {
  assert.equal(normalizeThemeMode('light'), 'light');
  assert.equal(normalizeThemeMode('dark'), 'dark');
  assert.equal(normalizeThemeMode(null), 'dark');
  assert.equal(normalizeThemeMode('sepia'), 'dark');
});

test('loadThemePreference and saveThemePreference persist theme selection safely', () => {
  const store = createMemoryStorage();
  assert.equal(loadThemePreference(store), 'dark');

  saveThemePreference('light', store);
  assert.equal(store.getItem(THEME_STORAGE_KEY), 'light');
  assert.equal(loadThemePreference(store), 'light');

  saveThemePreference('dark', store);
  assert.equal(loadThemePreference(store), 'dark');
});

test('toggleThemeMode flips cleanly between dark and light', () => {
  assert.equal(toggleThemeMode('dark'), 'light');
  assert.equal(toggleThemeMode('light'), 'dark');
});
