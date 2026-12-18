import assert from 'node:assert/strict';
import test from 'node:test';
import { getProgressForMilestone } from './milestoneProgressState.js';

test('progress from a previous milestone is not shown after the active milestone changes', () => {
  assert.equal(getProgressForMilestone('development', {
    milestoneId: 'core-cs',
    progressPercent: 100,
  }), null);
});

test('an empty current milestone pool displays 0%', () => {
  assert.equal(getProgressForMilestone('development', {
    milestoneId: 'development',
    progressPercent: 0,
  }), 0);
});
