import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changeCountdown, countdownRemaining, createCountdown, tickCountdown } from '../src/countdown.ts'
import { parseSetField, shouldPersistSetField } from '../src/setInput.ts'

test('countdown uses a deadline so delayed ticks do not extend rest', () => {
  const timer = createCountdown(90, 1000)
  assert.equal(countdownRemaining(timer, 11000), 80000)
  assert.equal(countdownRemaining(timer, 80000), 11000)
  assert.equal(tickCountdown(timer, 92000).phase, 'finished')
  assert.equal(countdownRemaining(timer, 92000), 0)
})

test('pause and resume preserve the exact remaining rest', () => {
  let timer = changeCountdown(createCountdown(90, 1000), 'pause', 2250)
  assert.equal(timer.phase, 'paused')
  assert.equal(countdownRemaining(timer, 50000), 88750)
  timer = changeCountdown(timer, 'resume', 50000)
  assert.equal(timer.phase, 'running')
  assert.equal(countdownRemaining(timer, 51000), 87750)
})

test('stop cancels a running countdown without marking rest complete', () => {
  let timer = changeCountdown(createCountdown(90, 0), 'stop', 10000)
  assert.equal(timer.phase, 'stopped')
  assert.equal(countdownRemaining(timer, 10000), 0)
  timer = tickCountdown(timer, 200000)
  assert.equal(timer.phase, 'stopped')
  assert.equal(timer.deadline, null)
})

test('stop also cancels a paused countdown', () => {
  let timer = changeCountdown(createCountdown(90, 0), 'pause', 10000)
  timer = changeCountdown(timer, 'stop', 20000)
  assert.equal(timer.phase, 'stopped')
  assert.equal(countdownRemaining(timer, 200000), 0)
})

test('reset restores full rest and waits for an explicit start', () => {
  for (const phase of ['running', 'paused', 'stopped', 'finished'] as const) {
    const current = { ...createCountdown(90, 0), phase }
    const timer = changeCountdown(current, 'reset', 200000)
    assert.equal(timer.phase, 'ready')
    assert.equal(timer.deadline, null)
    assert.equal(countdownRemaining(timer, 300000), 90000)
  }
})

test('an expired countdown can be reset and started with a fresh deadline', () => {
  let timer = tickCountdown(createCountdown(30, 0), 31000)
  assert.equal(timer.phase, 'finished')
  timer = changeCountdown(timer, 'reset', 32000)
  timer = changeCountdown(timer, 'start', 50000)
  assert.equal(timer.phase, 'running')
  assert.equal(countdownRemaining(timer, 60000), 20000)
  assert.equal(tickCountdown(timer, 80000).phase, 'finished')
})

test('start after stop gives a full new rest period', () => {
  let timer = changeCountdown(createCountdown(75, 0), 'stop', 10000)
  timer = changeCountdown(timer, 'start', 20000)
  assert.equal(countdownRemaining(timer, 20000), 75000)
  assert.equal(countdownRemaining(timer, 25000), 70000)
})

test('skip ends rest the same way stop does', () => {
  const timer = changeCountdown(createCountdown(90, 0), 'skip', 10000)
  assert.equal(timer.phase, 'stopped')
  assert.equal(countdownRemaining(timer, 10000), 0)
  assert.equal(timer.deadline, null)
})

test('plus and minus 15 seconds keep a running deadline honest', () => {
  let timer = changeCountdown(createCountdown(90, 0), 'add', 10000)
  assert.equal(countdownRemaining(timer, 10000), 95000)
  timer = changeCountdown(timer, 'subtract', 10000)
  assert.equal(countdownRemaining(timer, 10000), 80000)
  timer = changeCountdown(createCountdown(10, 0), 'subtract', 0)
  assert.equal(timer.phase, 'finished')
  assert.equal(countdownRemaining(timer, 0), 0)
})

test('adding time after rest completes starts a short extra rest', () => {
  let timer = tickCountdown(createCountdown(30, 0), 31000)
  timer = changeCountdown(timer, 'add', 31000)
  assert.equal(timer.phase, 'running')
  assert.equal(countdownRemaining(timer, 31000), 15000)
})

test('expired pause and zero-length countdowns cannot produce negative time', () => {
  const timer = changeCountdown(createCountdown(10, 0), 'pause', 11000)
  assert.equal(timer.phase, 'finished')
  for (const seconds of [0, -5, NaN]) {
    const empty = createCountdown(seconds, 0)
    assert.equal(empty.phase, 'finished')
    assert.equal(countdownRemaining(empty, 1000), 0)
  }
})

test('invalid set keystrokes stay uncommitted so saved values are not wiped', () => {
  assert.deepEqual(parseSetField('weight', '135'), { status: 'value', value: 135 })
  assert.deepEqual(parseSetField('weight', '12.5'), { status: 'value', value: 12.5 })
  assert.deepEqual(parseSetField('weight', ''), { status: 'empty' })
  assert.equal(parseSetField('weight', '12.').status, 'incomplete')
  assert.equal(parseSetField('weight', '12a').status, 'invalid')
  assert.equal(parseSetField('reps', '8.5').status, 'invalid')
  assert.equal(parseSetField('rir', '6').status, 'invalid')
  assert.equal(shouldPersistSetField(parseSetField('weight', '12a')), false)
  assert.equal(shouldPersistSetField(parseSetField('reps', '8')), true)
})
