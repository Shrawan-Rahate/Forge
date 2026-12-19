import { useCallback, useEffect, useState } from 'react';
import type { EvaluatedMilestone, Mission, Milestone, MilestoneState } from '../types/api';
import { getMilestoneProgress, getMissionProgress } from '../services/progress.service';
import { getMissionState } from '../services/mission.service';
import { getProgressForMilestone, type MilestoneProgressState } from '../services/milestoneProgressState';
import ArtifactTrack from './ArtifactTrack';
import ProgressBar from './ProgressBar';
import CurrentMilestone from './CurrentMilestone';

// Determine which milestone is "current" for display purposes:
// ACTIVE first, then RECLAIMING, then LOST, then COMPLETED (last one)
function findCurrentMilestone(milestones: Milestone[]): Milestone | null {
  const sorted = [...milestones].sort((a, b) => a.order - b.order);
  const priority: MilestoneState[] = ['ACTIVE', 'RECLAIMING', 'LOST'];
  for (const state of priority) {
    const found = sorted.find((m) => m.state === state);
    if (found) return found;
  }
  // Fallback: last completed
  const completed = sorted.filter((m) => m.state === 'COMPLETED');
  return completed.length > 0 ? completed[completed.length - 1] : sorted[0] ?? null;
}

const STATUS_BADGE: Record<string, string> = {
  ACTIVE:    'border-forge-ember/40 bg-forge-ember/10 text-forge-ember shadow-[0_0_10px_rgba(245,158,11,0.15)]',
  COMPLETED: 'border-forge-triumph/40 bg-forge-triumph/10 text-forge-triumph shadow-[0_0_10px_rgba(16,185,129,0.15)]',
  FAILED:    'border-forge-ash/40 bg-forge-ash/10 text-forge-ash shadow-[0_0_10px_rgba(220,38,38,0.15)]',
};

interface Props {
  mission: Mission;
}

export default function MissionCard({ mission }: Props) {
  const [milestones, setMilestones] = useState<Milestone[]>(mission.milestones);
  const [enemyProgress, setEnemyProgress] = useState<number | null>(null);
  const [missionProgress, setMissionProgress] = useState<number | null>(null);
  const [currentMilestoneProgress, setCurrentMilestoneProgress] = useState<MilestoneProgressState | null>(null);
  const [milestoneProgressRefresh, setMilestoneProgressRefresh] = useState(0);
  const [missionRefresh, setMissionRefresh] = useState(0);

  useEffect(() => { setMilestones(mission.milestones); }, [mission.milestones]);

  useEffect(() => {
    let cancelled = false;
    getMissionState(mission.id).then((state) => {
      if (!cancelled) { setMilestones(state.milestones); setMissionRefresh((n) => n + 1); }
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [mission.id]);

  const currentMilestone = findCurrentMilestone(milestones);

  const refreshMissionState = useCallback((evaluated?: EvaluatedMilestone[]) => {
    if (evaluated) setMilestones(evaluated);
  }, []);

  // Fetch mission-level progress — also callable as a refresh callback
  const refreshProgress = useCallback(async () => {
    // Enemy (time) progress
    try {
      const ep = await getMissionProgress(mission.id);
      setEnemyProgress(ep.enemyProgress);
      setMissionProgress(ep.missionProgress);
    } catch {
      setEnemyProgress(0);
      setMissionProgress(0);
    }

  }, [mission.id, missionRefresh]);

  useEffect(() => {
    refreshProgress();
  }, [refreshProgress]);

  useEffect(() => {
    const milestoneId = currentMilestone?.id;
    if (!milestoneId) {
      setCurrentMilestoneProgress(null);
      return;
    }

    let cancelled = false;
    getMilestoneProgress(milestoneId)
      .then((progress) => {
        if (!cancelled) {
          setCurrentMilestoneProgress({ milestoneId, progressPercent: progress.progressPercent });
        }
      })
      .catch(() => {
        if (!cancelled) setCurrentMilestoneProgress({ milestoneId, progressPercent: 0 });
      });

    return () => { cancelled = true; };
  }, [currentMilestone?.id, milestoneProgressRefresh]);

  const currentMilestoneProgressPercent = getProgressForMilestone(
    currentMilestone?.id,
    currentMilestoneProgress,
  );

  const startDate = new Date(mission.startDate).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
  const endDate = new Date(mission.endDate).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <article className="forge-surface-card overflow-hidden">

      {/* ── MISSION HEADER ──────────────────────────────── */}
      <div className="border-b border-forge-void-700/70 bg-gradient-to-b from-forge-void-850/70 to-transparent px-6 pt-6 pb-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h2 className="truncate text-xl sm:text-2xl font-extrabold tracking-tight text-forge-void-100">
              {mission.title}
            </h2>
            {mission.description && (
              <p className="mt-1.5 text-sm leading-relaxed text-forge-void-300">
                {mission.description}
              </p>
            )}
          </div>
          <span
            className={`flex-shrink-0 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${
              STATUS_BADGE[mission.status] ?? STATUS_BADGE['ACTIVE']
            }`}
          >
            {mission.status}
          </span>
        </div>

        {/* Date Timeline */}
        <div className="mt-3.5 flex flex-wrap items-center gap-4 text-xs font-mono text-forge-void-400">
          <span className="flex items-center gap-1.5">
            <span className="font-semibold uppercase tracking-wider text-forge-void-500">Start</span>
            <span className="text-forge-void-300">{startDate}</span>
          </span>
          <span className="text-forge-void-600">·</span>
          <span className="flex items-center gap-1.5">
            <span className="font-semibold uppercase tracking-wider text-forge-void-500">Deadline</span>
            <span className="text-forge-void-300">{endDate}</span>
          </span>
        </div>
      </div>

      {/* ── DUAL PROGRESS ───────────────────────────────── */}
      <div className="grid grid-cols-1 gap-5 border-b border-forge-void-700/70 bg-forge-void-950/60 px-6 py-5 sm:grid-cols-2">
        <ProgressBar
          label="Your Progress"
          percent={missionProgress ?? 0}
          variant="user"
          loading={missionProgress === null}
        />
        <ProgressBar
          label="Enemy Threat"
          percent={enemyProgress ?? 0}
          variant="enemy"
          loading={enemyProgress === null}
        />
      </div>

      {/* ── SIX ARTIFACTS ───────────────────────────────── */}
      <div className="border-b border-forge-void-700/70 bg-forge-void-900/40 px-6 py-6">
        <p className="mb-4 text-xs font-bold uppercase tracking-widest text-forge-void-400">
          Mission Path · 6 Artifacts
        </p>
        <ArtifactTrack milestones={milestones} />
      </div>

      {/* ── CURRENT MILESTONE ───────────────────────────── */}
      {currentMilestone && (
        <div className="bg-forge-void-900/60 px-6 py-6">
          <CurrentMilestone
            milestone={currentMilestone}
            missionId={mission.id}
            userProgressPercent={currentMilestoneProgressPercent}
            onProgressRefresh={(evaluated) => {
              refreshMissionState(evaluated);
              setMilestoneProgressRefresh((version) => version + 1);
              void refreshProgress();
            }}
            onReclaimStart={() => { void getMissionState(mission.id).then((state) => setMilestones(state.milestones)); }}
            onReclaimSuccess={(evaluated) => {
              setMilestones(evaluated);
              setMilestoneProgressRefresh((version) => version + 1);
              void refreshProgress();
              setMissionRefresh((n) => n + 1);
            }}
          />
        </div>
      )}
    </article>
  );
}
