import test from 'node:test';
import assert from 'node:assert/strict';
import { newPerformanceId, performanceEvents, unseenPerformances } from '../src/utils/performanceNotice.ts';

test('only creation of a performance can enqueue an event', () => {
  assert.equal(newPerformanceId(null), null);
  assert.equal(newPerformanceId({id:'plan1'}), null);
  assert.equal(newPerformanceId({id:'a',logged_at:'t1',updated_at:'t2'}), null);
  assert.equal(newPerformanceId({id:'a',logged_at:'t1',updated_at:'t1'}), 'a');
});

test('first join, offline catch-up, repeated snapshots and deletions', () => {
  const events = performanceEvents([{id:'a'},{id:'b'},{id:'c'}], ['a','b'], ['b','deleted','c']);
  assert.deepEqual(events, ['a','b','c']);
  assert.deepEqual(unseenPerformances(null, events), []);
  assert.deepEqual(unseenPerformances(['a'], events), ['b','c']);
  assert.deepEqual(unseenPerformances(events, events), []);
  assert.deepEqual(performanceEvents([], events), []);
});
