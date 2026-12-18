import assert from 'node:assert/strict';
import test from 'node:test';
import { MilestoneState } from '@prisma/client';
import { calculateMissionProgress } from '../src/services/mission.service.js';

const milestone = (state: MilestoneState, points: number, completedPoints: number) => ({
  state,
  tasks: [
    ...(completedPoints > 0 ? [{ points: completedPoints, isCompleted: true }] : []),
    ...(points - completedPoints > 0 ? [{ points: points - completedPoints, isCompleted: false }] : []),
  ],
});

test('mission progress is 0% when all six milestones are locked', () => {
  assert.equal(calculateMissionProgress(Array.from({ length: 6 }, () => milestone(MilestoneState.LOCKED, 10, 10))), 0);
});

test('one captured milestone contributes 16.67%', () => {
  const milestones = [milestone(MilestoneState.COMPLETED, 10, 0), ...Array.from({ length: 5 }, () => milestone(MilestoneState.LOCKED, 0, 0))];
  assert.equal(calculateMissionProgress(milestones), 16.67);
});

test('one captured milestone and a second at 50% contribute 25%', () => {
  const milestones = [milestone(MilestoneState.COMPLETED, 10, 0), milestone(MilestoneState.ACTIVE, 10, 5), ...Array.from({ length: 4 }, () => milestone(MilestoneState.LOCKED, 0, 0))];
  assert.equal(calculateMissionProgress(milestones), 25);
});

test('all six captured or reclaimed milestones contribute 100%', () => {
  const milestones = [
    milestone(MilestoneState.COMPLETED, 10, 0),
    milestone(MilestoneState.RECLAIMED, 10, 0),
    ...Array.from({ length: 4 }, () => milestone(MilestoneState.COMPLETED, 0, 0)),
  ];
  assert.equal(calculateMissionProgress(milestones), 100);
});

test('active empty task pool and reclaim recovery points contribute 0%', () => {
  const milestones = [milestone(MilestoneState.ACTIVE, 0, 0), ...Array.from({ length: 5 }, () => milestone(MilestoneState.LOCKED, 0, 0))];
  assert.equal(calculateMissionProgress(milestones), 0);
});

test('LOST and RECLAIMING milestones use their dynamic normal task progress', () => {
  const milestones = [
    milestone(MilestoneState.LOST, 10, 5),
    milestone(MilestoneState.RECLAIMING, 4, 1),
    ...Array.from({ length: 4 }, () => milestone(MilestoneState.LOCKED, 0, 0)),
  ];
  assert.equal(calculateMissionProgress(milestones), 12.5);
});
