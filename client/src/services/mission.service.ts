import { apiFetch } from './api';
import type { ApiSuccess, Mission, MissionState } from '../types/api';

export async function getMissions(): Promise<Mission[]> {
  const res = await apiFetch<ApiSuccess<{ missions: Mission[] }>>('/missions');
  return res.data.missions;
}

export async function getMissionState(missionId: string): Promise<MissionState> {
  const res = await apiFetch<ApiSuccess<MissionState>>(`/missions/${missionId}/state`);
  return res.data;
}
