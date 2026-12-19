import assert from 'node:assert/strict';
import test from 'node:test';
import { MilestoneState } from '@prisma/client';
import prisma from '../src/config/prisma.js';
import {
  completeTask,
  createTask,
  deleteTask,
  ImmutableMilestoneTaskError,
  updateTask,
} from '../src/services/task.service.js';

type Operation = 'create' | 'update' | 'delete' | 'complete' | 'uncomplete';

function setup(state: MilestoneState, operation: Operation, completed = false) {
  const task = {
    id: 'task-1',
    milestoneId: 'milestone-1',
    isCompleted: completed,
    completedAt: completed ? new Date('2026-01-01T00:00:00Z') : null,
    milestone: { missionId: 'mission-1', state },
  };
  const writes: string[] = [];
  const tx = {
    milestone: {
      findFirst: async () => ({ id: 'milestone-1', state }),
    },
    task: {
      findFirst: async () => task,
      create: async () => { writes.push('create'); return task; },
      update: async ({ data }: { data: Record<string, unknown> }) => {
        writes.push('update');
        Object.assign(task, data);
        return task;
      },
      delete: async () => { writes.push('delete'); return task; },
    },
  };
  const originalTransaction = prisma.$transaction;
  (prisma as any).$transaction = (callback: (transaction: typeof tx) => unknown) => callback(tx);

  const run = () => {
    switch (operation) {
      case 'create': return createTask('user-1', 'milestone-1', { title: 'New task', points: 1 });
      case 'update': return updateTask('user-1', 'task-1', { title: 'Updated task' });
      case 'delete': return deleteTask('user-1', 'task-1');
      case 'complete': return completeTask('user-1', 'task-1', true);
      case 'uncomplete': return completeTask('user-1', 'task-1', false);
    }
  };

  return { run, writes, task, restore: () => { (prisma as any).$transaction = originalTransaction; } };
}

for (const state of [MilestoneState.COMPLETED, MilestoneState.RECLAIMED]) {
  for (const operation of ['create', 'update', 'delete', 'complete', 'uncomplete'] as const) {
    test(`${operation} is rejected for ${state} milestones without writes`, async () => {
      const fixture = setup(state, operation, operation === 'uncomplete');
      try {
        await assert.rejects(fixture.run(), ImmutableMilestoneTaskError);
        assert.deepEqual(fixture.writes, []);
      } finally { fixture.restore(); }
    });
  }
}

for (const state of [MilestoneState.COMPLETED, MilestoneState.RECLAIMED]) {
  test(`repeated completion remains idempotent for a ${state} milestone`, async () => {
    const fixture = setup(state, 'complete', true);
    try {
      const result = await fixture.run() as { task: { isCompleted: boolean } };
      assert.equal(result.task.isCompleted, true);
      assert.deepEqual(fixture.writes, []);
    } finally { fixture.restore(); }
  });
}
