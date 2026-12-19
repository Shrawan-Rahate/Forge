import { apiFetch } from './api';
import type { ApiSuccess, ReclaimStatus, RecoveryTask } from '../types/api';

export interface RecoveryTaskInput { title: string; description?: string; points: number }

export async function startReclaim(milestoneId: string): Promise<ReclaimStatus> {
  const res = await apiFetch<ApiSuccess<ReclaimStatus>>(`/milestones/${milestoneId}/reclaim`, { method: 'POST' });
  return res.data;
}

export async function getReclaimStatus(milestoneId: string): Promise<ReclaimStatus> {
  const res = await apiFetch<ApiSuccess<ReclaimStatus>>(`/milestones/${milestoneId}/reclaim`);
  return res.data;
}

export async function createRecoveryTask(milestoneId: string, input: RecoveryTaskInput): Promise<RecoveryTask> {
  const res = await apiFetch<ApiSuccess<{ task: RecoveryTask }>>(`/milestones/${milestoneId}/reclaim/tasks`, { method: 'POST', body: JSON.stringify(input) });
  return res.data.task;
}

export async function completeRecoveryTask(taskId: string): Promise<{ recoveryTask: RecoveryTask; reclaimStatus: ReclaimStatus }> {
  const res = await apiFetch<ApiSuccess<{ recoveryTask: RecoveryTask; reclaimStatus: ReclaimStatus }>>(`/reclaim/tasks/${taskId}/complete`, { method: 'PATCH' });
  return res.data;
}
