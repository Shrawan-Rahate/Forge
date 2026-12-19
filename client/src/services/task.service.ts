import { apiFetch } from './api';
import type { ApiSuccess, MissionState, Task } from '../types/api';

export interface CreateTaskInput {
  title: string;
  description?: string;
  points: number;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  points?: number;
}

export async function updateTask(taskId: string, input: UpdateTaskInput): Promise<Task> {
  const res = await apiFetch<ApiSuccess<{ task: Task }>>(`/tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return res.data.task;
}

export async function deleteTask(taskId: string): Promise<void> {
  await apiFetch<ApiSuccess<unknown>>(`/tasks/${taskId}`, { method: 'DELETE' });
}

export async function createTask(milestoneId: string, input: CreateTaskInput): Promise<Task> {
  const res = await apiFetch<ApiSuccess<{ task: Task }>>(
    `/milestones/${milestoneId}/tasks`,
    { method: 'POST', body: JSON.stringify(input) }
  );
  return res.data.task;
}

export async function getTasks(milestoneId: string): Promise<Task[]> {
  const res = await apiFetch<ApiSuccess<{ tasks: Task[] }>>(
    `/milestones/${milestoneId}/tasks`
  );
  return res.data.tasks;
}

export async function completeTask(taskId: string): Promise<{ task: Task; missionState: MissionState }> {
  const res = await apiFetch<ApiSuccess<{ task: Task; missionState: MissionState }>>(
    `/tasks/${taskId}/complete`,
    { method: 'PATCH' }
  );
  return res.data as { task: Task; missionState: MissionState };
}

export async function uncompleteTask(taskId: string): Promise<Task> {
  const res = await apiFetch<ApiSuccess<{ task: Task }>>(
    `/tasks/${taskId}/uncomplete`,
    { method: 'PATCH' }
  );
  return res.data.task;
}
