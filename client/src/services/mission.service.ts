import { apiFetch } from './api';
import type { ApiSuccess, Mission, MissionState } from '../types/api';

export interface CreateMissionInput {
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  milestones: { title: string; description?: string }[];
}

export async function getMissions(): Promise<Mission[]> {
  const res = await apiFetch<ApiSuccess<{ missions: Mission[] }>>('/missions');
  return res.data.missions;
}

export async function getMissionState(missionId: string): Promise<MissionState> {
  const res = await apiFetch<ApiSuccess<MissionState>>(`/missions/${missionId}/state`);
  return res.data;
}

export async function createMission(input: CreateMissionInput): Promise<Mission> {
  const res = await apiFetch<ApiSuccess<{ mission: Mission }>>('/missions', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data.mission;
}
