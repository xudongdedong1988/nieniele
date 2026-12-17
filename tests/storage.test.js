import test from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE_KEY, defaultProfile } from '../src/core.js';
import { readProfile, writeProfile, browserStorage } from '../src/storage.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    dump: () => Object.fromEntries(map),
  };
}

test('没有存档时返回干净默认档案，并记住默认角色', () => {
  const p = readProfile(fakeStorage(), { today: '2026-12-17', ids: ['peach', 'mochi'] });
  assert.equal(p.daily.count, 0);
  assert.equal(p.daily.date, '2026-12-17');
  assert.equal(p.character, 'peach');
});

test('写入后能原样读回；刷新不丢今日计数、累计、偏好', () => {
  const storage = fakeStorage();
  const p = defaultProfile('2026-12-17');
  p.daily.count = 3;
  p.total = 3;
  p.byCharacter.peach = 3;
  p.sound = false;
  p.character = 'mochi';
  assert.equal(writeProfile(p, storage), true);
  assert.equal(storage.dump()[STORAGE_KEY].includes('"daily"'), true);
  const again = readProfile(storage, { today: '2026-12-17', ids: ['peach', 'mochi'] });
  assert.deepEqual(again, p);
});

test('存档损坏 / 结构不对时退回默认，不抛错', () => {
  for (const bad of ['{oops', 'null', '[]', '"text"', '{"daily": 7}', '{"byCharacter": 3}']) {
    const p = readProfile(fakeStorage({ [STORAGE_KEY]: bad }), { today: '2026-12-17', ids: ['peach'] });
    assert.equal(p.daily.count, 0);
    assert.equal(p.total, 0);
    assert.equal(p.character, 'peach');
  }
});

test('换一天读取：今日归零，累计保留', () => {
  const storage = fakeStorage();
  const p = defaultProfile('2026-12-16');
  p.daily.count = 22;
  p.total = 50;
  p.byCharacter.peach = 50;
  p.character = 'toast';
  writeProfile(p, storage);
  const next = readProfile(storage, { today: '2026-12-17', ids: ['peach', 'toast'] });
  assert.equal(next.daily.date, '2026-12-17');
  assert.equal(next.daily.count, 0);
  assert.equal(next.total, 50);
  assert.equal(next.byCharacter.peach, 50);
  assert.equal(next.character, 'toast');
});

test('存储不可用时能读、能玩，但写入返回 false 而不抛错', () => {
  const broken = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
  const p = readProfile(broken, { today: '2026-12-17', ids: ['peach'] });
  assert.equal(p.daily.count, 0);
  assert.equal(writeProfile(p, broken), false);
  assert.equal(writeProfile(p, null), false);
  assert.equal(readProfile(null, { today: '2026-12-17', ids: ['peach'] }).character, 'peach');
  assert.doesNotThrow(() => browserStorage());
});
