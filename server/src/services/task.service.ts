import { MilestoneState, Prisma } from '@prisma/client';
import prisma from '../config/prisma.js';
import { CreateTaskInput, UpdateTaskInput } from '../types/task.types.js';
import { evaluateMissionState } from './mission.service.js';

export class MilestoneNotFoundError extends Error {
  constructor(message: string = 'Milestone not found.') {
    super(message);
    this.name = 'MilestoneNotFoundError';
  }
}

export class TaskNotFoundError extends Error {
  constructor(message: string = 'Task not found.') {
    super(message);
    this.name = 'TaskNotFoundError';
  }
}

export class ImmutableMilestoneTaskError extends Error {
  constructor(state: MilestoneState) {
    super(`Tasks cannot be changed while the milestone is '${state}'.`);
    this.name = 'ImmutableMilestoneTaskError';
  }
}

const IMMUTABLE_MILESTONE_STATES = new Set<MilestoneState>([
  MilestoneState.COMPLETED,
  MilestoneState.RECLAIMED,
]);

const taskMutationTransactionOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * Creates a new task under a milestone belonging to the authenticated user's mission
 */
export const createTask = async (userId: string, milestoneId: string, input: CreateTaskInput) => {
  return prisma.$transaction(async (tx) => {
    const milestone = await tx.milestone.findFirst({
      where: { id: milestoneId, mission: { userId } },
      select: { id: true, state: true },
    });

    if (!milestone) {
      throw new MilestoneNotFoundError(`Milestone with ID '${milestoneId}' was not found.`);
    }
    if (IMMUTABLE_MILESTONE_STATES.has(milestone.state)) {
      throw new ImmutableMilestoneTaskError(milestone.state);
    }

    return tx.task.create({
      data: {
        milestoneId,
        title: input.title.trim(),
        description: input.description !== undefined && input.description !== null ? input.description.trim() : null,
        points: input.points !== undefined ? input.points : 1,
      },
    });
  }, taskMutationTransactionOptions);
};

/**
 * Retrieves all tasks for a milestone belonging to the authenticated user's mission
 */
export const getTasksByMilestone = async (userId: string, milestoneId: string) => {
  // 1. Verify milestone ownership
  const milestone = await prisma.milestone.findFirst({
    where: {
      id: milestoneId,
      mission: {
        userId,
      },
    },
  });

  if (!milestone) {
    throw new MilestoneNotFoundError(`Milestone with ID '${milestoneId}' was not found.`);
  }

  // 2. Fetch all tasks ordered by creation time
  const tasks = await prisma.task.findMany({
    where: {
      milestoneId,
    },
    orderBy: {
      createdAt: 'asc',
    },
  });

  return tasks;
};

/**
 * Updates a task belonging to the authenticated user's mission
 */
export const updateTask = async (userId: string, taskId: string, input: UpdateTaskInput) => {
  return prisma.$transaction(async (tx) => {
    const existingTask = await tx.task.findFirst({
      where: { id: taskId, milestone: { mission: { userId } } },
      include: { milestone: { select: { state: true } } },
    });

    if (!existingTask) {
      throw new TaskNotFoundError(`Task with ID '${taskId}' was not found.`);
    }
    if (IMMUTABLE_MILESTONE_STATES.has(existingTask.milestone.state)) {
      throw new ImmutableMilestoneTaskError(existingTask.milestone.state);
    }

    return tx.task.update({
      where: { id: taskId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description !== null ? input.description.trim() : null }
          : {}),
        ...(input.points !== undefined ? { points: input.points } : {}),
      },
    });
  }, taskMutationTransactionOptions);
};

/**
 * Deletes a task belonging to the authenticated user's mission
 */
export const deleteTask = async (userId: string, taskId: string) => {
  return prisma.$transaction(async (tx) => {
    const existingTask = await tx.task.findFirst({
      where: { id: taskId, milestone: { mission: { userId } } },
      include: { milestone: { select: { state: true } } },
    });

    if (!existingTask) {
      throw new TaskNotFoundError(`Task with ID '${taskId}' was not found.`);
    }
    if (IMMUTABLE_MILESTONE_STATES.has(existingTask.milestone.state)) {
      throw new ImmutableMilestoneTaskError(existingTask.milestone.state);
    }

    await tx.task.delete({ where: { id: taskId } });
    return { id: taskId };
  }, taskMutationTransactionOptions);
};

/**
 * Marks a task complete (or optionally incomplete) idempotently
 */
export const completeTask = async (userId: string, taskId: string, isCompleted: boolean = true) => {
  return prisma.$transaction(async (tx) => {
    const existingTask = await tx.task.findFirst({
      where: { id: taskId, milestone: { mission: { userId } } },
      include: { milestone: { select: { missionId: true, state: true } } },
    });

    if (!existingTask) {
      throw new TaskNotFoundError(`Task with ID '${taskId}' was not found.`);
    }

    const idempotentCompletion = isCompleted && existingTask.isCompleted;
    if (IMMUTABLE_MILESTONE_STATES.has(existingTask.milestone.state) && !idempotentCompletion) {
      throw new ImmutableMilestoneTaskError(existingTask.milestone.state);
    }

    const updatedTask = existingTask.isCompleted === isCompleted
      ? existingTask
      : await tx.task.update({
          where: { id: taskId },
          data: {
            isCompleted,
            completedAt: isCompleted ? new Date() : null,
          },
        });

    const missionState = isCompleted && !IMMUTABLE_MILESTONE_STATES.has(existingTask.milestone.state)
      ? await evaluateMissionState(userId, existingTask.milestone.missionId, tx)
      : null;

    return { task: updatedTask, missionState };
  }, taskMutationTransactionOptions);
};

/**
 * Dynamically calculates totalPoints, completedPoints, and progress percentage for a milestone
 */
export const getMilestoneProgress = async (userId: string, milestoneId: string) => {
  // 1. Verify milestone ownership through the relation chain (Milestone -> Mission -> User)
  const milestone = await prisma.milestone.findFirst({
    where: {
      id: milestoneId,
      mission: {
        userId,
      },
    },
    select: {
      id: true,
      tasks: {
        select: {
          points: true,
          isCompleted: true,
        },
      },
    },
  });

  if (!milestone) {
    throw new MilestoneNotFoundError(`Milestone with ID '${milestoneId}' was not found.`);
  }

  // 2. Compute totalPoints and completedPoints
  let totalPoints = 0;
  let completedPoints = 0;

  for (const task of milestone.tasks) {
    totalPoints += task.points;
    if (task.isCompleted) {
      completedPoints += task.points;
    }
  }

  // 3. Compute progress percentage (0 if totalPoints is 0, otherwise rounded to 2 decimal places)
  const rawProgress = totalPoints > 0 ? (completedPoints / totalPoints) * 100 : 0;
  const progress = Number(rawProgress.toFixed(2));

  return {
    milestoneId: milestone.id,
    totalPoints,
    completedPoints,
    progress,
  };
};
