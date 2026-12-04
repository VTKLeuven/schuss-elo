import assert from 'node:assert/strict';
import { test } from 'node:test';

import { expectedScore, initialsOf, kFactor, rateGame } from '../src/elo.js';

test('gelijke teams hebben elk de helft kans', () => {
  assert.ok(Math.abs(expectedScore(1000, 1000) - 0.5) < 1e-9);
  assert.ok(Math.abs(expectedScore(1400, 1000) - 10 / 11) < 1e-9);
});

test('de K zakt naarmate je meer speelt', () => {
  assert.deepEqual([kFactor(0), kFactor(9), kFactor(10), kFactor(30)], [40, 40, 28, 20]);
});

test('vier nieuwe spelers verschuiven evenveel, de winnaars omhoog', () => {
  const results = rateGame(
    [
      { id: 'a', team: 1, rating: 1000, games: 0 },
      { id: 'b', team: 1, rating: 1000, games: 0 },
      { id: 'c', team: 2, rating: 1000, games: 0 },
      { id: 'd', team: 2, rating: 1000, games: 0 },
    ],
    1,
  );
  assert.deepEqual(results.map((r) => r.delta), [20, 20, -20, -20]);
});

test('een zege tegen een sterker team levert meer op', () => {
  const players = [
    { id: 'a', team: 1 as const, rating: 900, games: 40 },
    { id: 'b', team: 1 as const, rating: 900, games: 40 },
    { id: 'c', team: 2 as const, rating: 1200, games: 40 },
    { id: 'd', team: 2 as const, rating: 1200, games: 40 },
  ];
  assert.ok(rateGame(players, 1)[0].delta > 15);
  const favourite = rateGame(players, 2)[2].delta;
  assert.ok(favourite > 0 && favourite < 5);
});

test('het teamgemiddelde, maar ieders eigen K', () => {
  const [newbie, veteran] = rateGame(
    [
      { id: 'new', team: 1, rating: 1000, games: 0 },
      { id: 'old', team: 1, rating: 1000, games: 100 },
      { id: 'c', team: 2, rating: 1000, games: 100 },
      { id: 'd', team: 2, rating: 1000, games: 100 },
    ],
    1,
  );
  assert.equal(newbie.delta, 20);
  assert.equal(veteran.delta, 10);
});

test('initialen', () => {
  assert.equal(initialsOf('Jan Peeters'), 'JP');
  assert.equal(initialsOf('Marie van den Berg'), 'MB');
  assert.equal(initialsOf('cher'), 'CH');
  assert.equal(initialsOf('  '), '?');
});
