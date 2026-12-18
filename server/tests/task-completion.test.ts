import assert from 'node:assert/strict';
import test from 'node:test';
import { MilestoneState } from '@prisma/client';
import prisma from '../src/config/prisma.js';
import { TaskNotFoundError, completeTask } from '../src/services/task.service.js';

function setup(points: number, otherTaskPoints = 0, ownerMatches = true) {
  const task = {
    id: 'task-1', milestoneId: 'milestone-1', milestone: { missionId: 'mission-1' }, points,
    isCompleted: false, completedAt: null,
  };
  const tasks = [{ points, isCompleted: false }, ...(otherTaskPoints > 0 ? [{ points: otherTaskPoints, isCompleted: false }] : [])];
  const milestones = [
    { id: 'milestone-1', order: 1, title: 'First', description: null, state: MilestoneState.ACTIVE, completedAt: null, tasks },
    { id: 'milestone-2', order: 2, title: 'Second', description: null, state: MilestoneState.LOCKED, completedAt: null, tasks: [] },
  ];
  const writes: string[] = [];
  const tx = {
    task: {
      findFirst: async () => ownerMatches ? task : null,
      update: async ({ data }: { data: { isCompleted: boolean; completedAt: Date | null } }) => {
        task.isCompleted = data.isCompleted;
        task.completedAt = data.completedAt;
        tasks[0].isCompleted = data.isCompleted;
        return task;
      },
    },
    mission: {
      findFirst: async () => ({
        id: 'mission-1', status: 'ACTIVE',
        startDate: new Date(Date.now() - 1000),
        endDate: new Date(Date.now() + 86_400_000),
        milestones,
      }),
    },
    milestone: {
      update: async ({ where, data }: { where: { id: string }; data: { state: MilestoneState; completedAt?: Date } }) => {
        const milestone = milestones.find((item) => item.id === where.id)!;
        milestone.state = data.state;
        if (data.completedAt) milestone.completedAt = data.completedAt;
        writes.push(`${where.id}:${data.state}`);
        return milestone;
      },
    },
  };
  const originalTransaction = prisma.$transaction;
  (prisma as any).$transaction = (callback: (transaction: typeof tx) => unknown) => callback(tx);
  return {
    milestones,
    writes,
    restore: () => { (prisma as any).$transaction = originalTransaction; },
  };
}

test('partial completion leaves the active milestone active', async () => {
  const state = setup(1, 1);
  try {
    const result = await completeTask('user-1', 'task-1');
    assert.equal(result.missionState?.milestones[0].state, MilestoneState.ACTIVE);
    assert.equal(result.missionState?.milestones[1].state, MilestoneState.LOCKED);
  } finally { state.restore(); }
});

test('full completion before the boundary completes current and activates only next', async () => {
  const state = setup(1);
  try {
    const result = await completeTask('user-1', 'task-1');
    assert.equal(result.missionState?.milestones[0].state, MilestoneState.COMPLETED);
    assert.equal(result.missionState?.milestones[1].state, MilestoneState.ACTIVE);
    assert.deepEqual(state.writes, ['milestone-1:COMPLETED', 'milestone-2:ACTIVE']);
  } finally { state.restore(); }
});

test('repeated completion does not repeat milestone transitions', async () => {
  const state = setup(1);
  try {
    await completeTask('user-1', 'task-1');
    const writesAfterFirstRequest = state.writes.length;
    const result = await completeTask('user-1', 'task-1');
    assert.equal(result.missionState?.milestones[0].state, MilestoneState.COMPLETED);
    assert.equal(result.missionState?.milestones[1].state, MilestoneState.ACTIVE);
    assert.equal(state.writes.length, writesAfterFirstRequest);
  } finally { state.restore(); }
});

test('task ownership rejection remains enforced', async () => {
  const state = setup(1, 0, false);
  try {
    await assert.rejects(completeTask('other-user', 'task-1'), TaskNotFoundError);
    assert.deepEqual(state.writes, []);
  } finally { state.restore(); }
});
