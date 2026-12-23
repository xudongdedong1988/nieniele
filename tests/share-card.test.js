import test from 'node:test';
import assert from 'node:assert/strict';
import { buildShareCardModel, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT } from '../src/share-card.js';

test('分享卡：1080×1350，今日脆响文案 / 日期 / 网址 / 文件名', () => {
  assert.equal(SHARE_CARD_WIDTH, 1080);
  assert.equal(SHARE_CARD_HEIGHT, 1350);
  const model = buildShareCardModel({
    count: 3,
    date: '2026-12-23',
    url: 'https://nieniele.xudongdedong.workers.dev/',
  });
  assert.equal(model.count, 3);
  assert.equal(model.dateChip, '12.23');
  assert.equal(model.dateLong, '2026.12.23');
  assert.equal(model.headline, '咔嚓一下，烦恼碎掉。');
  assert.equal(model.note, '今天已经捏碎了 3 只脆皮捏捏');
  assert.equal(model.urlText, 'nieniele.xudongdedong.workers.dev');
  assert.equal(model.filename, 'nieniele-crisp-2026-12-23-3.png');
});

test('分享卡：0 只就说 0 只，不编造成绩；日期为空也能用', () => {
  const model = buildShareCardModel({ count: 0, date: '2026-12-23', url: 'https://example.com/' });
  assert.equal(model.count, 0);
  assert.equal(model.note, '今天还没开敲，第一声咔嚓等你来');
  assert.equal(model.headline, '来听个响，把烦恼捏碎。');
  assert.equal(model.filename, 'nieniele-crisp-2026-12-23-0.png');

  const blank = buildShareCardModel();
  assert.equal(blank.count, 0);
  assert.equal(blank.dateChip, '');
  assert.equal(blank.dateLong, '');
  assert.equal(blank.filename, 'nieniele-crisp-today-0.png');
});

test('分享卡：异常数字向下取整并归零，非法日期不进入文件名', () => {
  assert.equal(buildShareCardModel({ count: '7' }).count, 7);
  assert.equal(buildShareCardModel({ count: 4.9 }).count, 4);
  assert.equal(buildShareCardModel({ count: -2 }).count, 0);
  assert.equal(buildShareCardModel({ count: 'oops' }).count, 0);
  const badDate = buildShareCardModel({ count: 1, date: 'not-a-date' });
  assert.equal(badDate.date, '');
  assert.equal(badDate.filename, 'nieniele-crisp-today-1.png');
});
