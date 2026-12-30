import assert from 'node:assert/strict';
import { test } from 'node:test';
import { replaceMember } from './team.util';

void test('the new person takes the place of the old one and is in the team once', () => {
  const leads = [
    { id: '1', ownerId: 'a', bdcIds: ['b'] },
    { id: '2', ownerId: 'b', bdcIds: ['a', 'c'] },
    { id: '3', ownerId: null, bdcIds: ['c', 'a'] },
  ];
  assert.deepEqual(
    replaceMember(leads, 'a', 'c').map(({ ownerId, bdcIds }) => [ownerId, bdcIds]),
    [
      ['c', ['b']],
      ['b', ['c']],
      [null, ['c']],
    ],
  );
});
