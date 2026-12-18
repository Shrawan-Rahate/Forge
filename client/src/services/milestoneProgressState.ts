export interface MilestoneProgressState {
  milestoneId: string;
  progressPercent: number | null;
}

export function getProgressForMilestone(
  currentMilestoneId: string | undefined,
  progress: MilestoneProgressState | null,
): number | null {
  if (!currentMilestoneId || progress?.milestoneId !== currentMilestoneId) return null;
  return progress.progressPercent;
}
