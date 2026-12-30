import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sourceOf } from '../imports/lead-words.util';
import type { OptionRow } from './lead-options.types';
import {
  defaultOptions,
  findOption,
  toNewOption,
  toOptionCode,
  toOptionKey,
  childOption,
  optionsUnder,
} from './lead-options.util';

const row = (code: string, label: string): OptionRow => ({
  kind: 'lead_source',
  code,
  label,
  nameKey: toOptionKey(label),
  parentCode: '',
  isDefault: false,
});
const SOURCES = [
  row('walk_in', 'Walk-in'),
  row('phone_up', 'Phone'),
  row('trade_show', 'Trade show'),
];

void test('the same name in other spacing, case or punctuation is one entry', () => {
  for (const text of ['Walk in', 'walk-in', 'WALK IN', '  Walk   In ', 'walk_in', 'WalkIn']) {
    assert.equal(findOption(SOURCES, text)?.code, 'walk_in', text);
  }
});

void test('a name that is the code of an entry finds it; another name does not', () => {
  assert.equal(findOption(SOURCES, 'Phone up')?.code, 'phone_up');
  assert.equal(findOption(SOURCES, 'Wlak in'), undefined);
  assert.equal(findOption(SOURCES, ' - '), undefined);
});

void test('a new entry keeps its name and gets a code', () => {
  assert.deepEqual(toNewOption('lead_source', '  Trade  Show 2027! '), {
    kind: 'lead_source',
    code: 'trade_show_2027',
    label: 'Trade Show 2027!',
    nameKey: 'tradeshow2027',
  });
  assert.equal(toOptionCode('Église'), 'église');
});

void test('the defaults have no duplicate in a list', () => {
  const keys = defaultOptions().flatMap(({ kind, code, nameKey }) => [
    `${kind}:code:${code}`,
    `${kind}:name:${nameKey}`,
  ]);
  assert.equal(new Set(keys).size, keys.length);
});

void test('an import uses the sources of the dealership first, then the known words', () => {
  assert.equal(sourceOf('Trade Show', SOURCES), 'trade_show');
  assert.equal(sourceOf('phone', SOURCES), 'phone_up');
  assert.equal(sourceOf('Facebook lead form', SOURCES), 'meta_ads');
  assert.equal(sourceOf(undefined, SOURCES), 'website');
});

void test('a campaign shows under its own source and one without a source under every source', () => {
  const rows = ['', 'walk_in', 'website'].map((parentCode) => ({
    ...toNewOption('campaign', `Sale ${parentCode}`),
    parentCode,
    isDefault: false,
  }));
  const under = optionsUnder(rows, 'website').map(({ parentCode }) => parentCode);
  assert.deepEqual(under, ['', 'website']);
  assert.equal(optionsUnder(rows).length, rows.length);
});

void test('the same name under another source gets a code of its own', () => {
  const rows = [{ ...toNewOption('campaign', 'Sale'), parentCode: 'website', isDefault: false }];
  const { code } = childOption(toNewOption('campaign', 'Sale'), rows, 'walk_in');
  assert.equal(code, 'walk_in_sale');
  assert.equal(childOption(toNewOption('campaign', 'Expo'), rows, 'walk_in').code, 'expo');
});
