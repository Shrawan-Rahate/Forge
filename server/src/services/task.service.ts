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

/**
 * Creates a new task under a milestone belonging to the authenticated user's mission
 */
export const createTask = async (userId: string, milestoneId: string, input: CreateTaskInput) => {
  // 1. Verify milestone ownership through the relation chain (Milestone -> Mission -> User)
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

  // 2. Create the task
  const task = await prisma.task.create({
    data: {
      milestoneId,
      title: input.title.trim(),
      description: input.description !== undefined && input.description !== null ? input.description.trim() : null,
      points: input.points !== undefined ? input.points : 1,
    },
  });

  return task;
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
  // 1. Verify task ownership through the relation chain (Task -> Milestone -> Mission -> User)
  const existingTask = await prisma.task.findFirst({
    where: {
      id: taskId,
      milestone: {
        mission: {
          userId,
        },
      },
    },
  });

  if (!existingTask) {
    throw new TaskNotFoundError(`Task with ID '${taskId}' was not found.`);
  }

  // 2. Update task fields (milestoneId cannot be modified)
  const updatedTask = await prisma.task.update({
    where: {
      id: taskId,
    },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description !== null ? input.description.trim() : null }
        : {}),
      ...(input.points !== undefined ? { points: input.points } : {}),
    },
  });

  return updatedTask;
};

/**
 * Deletes a task belonging to the authenticated user's mission
 */
export const deleteTask = async (userId: string, taskId: string) => {
  // 1. Verify task ownership
  const existingTask = await prisma.task.findFirst({
    where: {
      id: taskId,
      milestone: {
        mission: {
          userId,
        },
      },
    },
  });

  if (!existingTask) {
    throw new TaskNotFoundError(`Task with ID '${taskId}' was not found.`);
  }

  // 2. Delete task
  await prisma.task.delete({
    where: {
      id: taskId,
    },
  });

  return { id: taskId };
};

/**
 * Marks a task complete (or optionally incomplete) idempotently
 */
export const completeTask = async (userId: string, taskId: string, isCompleted: boolean = true) => {
  return prisma.$transaction(async (tx) => {
    // 1. Verify task ownership
    const existingTask = await tx.task.findFirst({
      where: {
        id: taskId,
        milestone: {
          mission: {
            userId,
          },
        },
      },
      include: { milestone: { select: { missionId: true } } },
    });

    if (!existingTask) {
      throw new TaskNotFoundError(`Task with ID '${taskId}' was not found.`);
    }

    // 2. Idempotent check: If task is already in the requested completion state, return without altering completedAt
    const updatedTask = existingTask.isCompleted === isCompleted
      ? existingTask
      : await tx.task.update({
          where: { id: taskId },
          data: {
            isCompleted,
            completedAt: isCompleted ? new Date() : null,
          },
        });

    // Evaluate and persist milestone transitions in the same transaction as completion.
    const missionState = isCompleted
      ? await evaluateMissionState(userId, existingTask.milestone.missionId, tx)
      : null;

    return { task: updatedTask, missionState };
  });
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
