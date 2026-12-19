import { useEffect, useRef, useState } from 'react';
import type { ReclaimStatus, RecoveryTask } from '../types/api';
import { completeRecoveryTask, createRecoveryTask, getReclaimStatus, startReclaim } from '../services/reclaim.service';
import type { EvaluatedMilestone } from '../types/api';
import { getMissionState } from '../services/mission.service';

interface Props { milestoneId: string; missionId: string; state: 'LOST' | 'RECLAIMING'; onStarted: () => void; onSuccess: (milestones: EvaluatedMilestone[]) => void }

export default function ReclaimPanel({ milestoneId, missionId, state, onStarted, onSuccess }: Props) {
  const [status, setStatus] = useState<ReclaimStatus | null>(null);
  const [loading, setLoading] = useState(state === 'RECLAIMING');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [points, setPoints] = useState('1');
  const [requestVersion, setRequestVersion] = useState(0);
  const busyRef = useRef(false);

  useEffect(() => {
    let current = true;
    if (state !== 'RECLAIMING') { setLoading(false); setStatus(null); return () => { current = false; }; }
    setLoading(true); setError(null);
    getReclaimStatus(milestoneId).then((data) => { if (current) setStatus(data); })
      .catch((err: unknown) => { if (current) setError(err instanceof Error ? err.message : 'Failed to load reclaim challenge'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [milestoneId, state, requestVersion]);

  async function start() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setError(null);
    try { const data = await startReclaim(milestoneId); setStatus(data); onStarted(); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'Failed to start reclaim'); }
    finally { busyRef.current = false; setBusy(false); }
  }

  async function addTask(event: React.FormEvent) {
    event.preventDefault();
    const parsedPoints = Number(points);
    if (!title.trim() || !Number.isInteger(parsedPoints) || parsedPoints <= 0) { setError('Enter a title and positive whole number of points.'); return; }
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setError(null);
    try {
      const task = await createRecoveryTask(milestoneId, { title: title.trim(), description: description.trim() || undefined, points: parsedPoints });
      setStatus((previous) => previous ? { ...previous, recoveryTasks: [...previous.recoveryTasks, task] } : previous);
      setTitle(''); setDescription(''); setPoints('1');
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'Failed to add recovery task'); }
    finally { busyRef.current = false; setBusy(false); }
  }

  async function toggle(task: RecoveryTask) {
    if (busyRef.current || task.isCompleted) return;
    busyRef.current = true;
    setBusy(true); setError(null);
    try {
      const result = await completeRecoveryTask(task.id);
      setStatus(result.reclaimStatus);
      if (result.reclaimStatus.milestoneState === 'RECLAIMED') {
        const evaluated = await getMissionState(missionId);
        onSuccess(evaluated.milestones);
      }
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'Failed to complete recovery task'); }
    finally { busyRef.current = false; setBusy(false); }
  }

  if (state === 'LOST') return <div className="mt-5 border-t border-forge-void-700/60 pt-5">
    <button onClick={start} disabled={busy} className="rounded-lg bg-forge-reclaim-pulse px-4 py-2 text-sm font-bold text-forge-void-950 disabled:opacity-50">{busy ? 'Starting…' : 'Start Reclaim Challenge'}</button>
    {error && <p role="alert" className="mt-2 text-xs text-forge-ash">{error}</p>}
  </div>;

  if (loading) return <p className="mt-4 text-xs font-mono text-forge-void-400">Loading recovery challenge…</p>;
  if (error && !status) return <div><p role="alert" className="text-xs text-forge-ash">{error}</p><button onClick={() => setRequestVersion((n) => n + 1)} className="mt-2 text-xs text-forge-ember">Retry</button></div>;
  if (!status) return null;

  return <div className="mt-5 border-t border-forge-void-700/60 pt-5">
    <div className="mb-4 rounded-lg border border-forge-reclaim-pulse/30 bg-forge-reclaim-pulse/[0.06] p-4">
      <p className="text-xs font-bold uppercase tracking-widest text-forge-reclaim-pulse">Frozen recovery target</p>
      <p className="mt-1 font-mono text-lg font-bold text-forge-void-100">{status.completedPoints} completed / {status.target} pts <span className="text-sm font-medium text-forge-void-400">· {status.remainingPoints} remaining</span></p>
    </div>
    <h4 className="mb-2 text-xs font-bold uppercase tracking-widest text-forge-void-400">Recovery Tasks</h4>
    {status.recoveryTasks.length ? <ul className="flex flex-col gap-2">{status.recoveryTasks.map((task) => <li key={task.id} className="flex items-center gap-3 rounded-lg border border-forge-void-700 bg-forge-void-850/80 px-3.5 py-2.5">
      <button onClick={() => toggle(task)} disabled={busy || task.isCompleted} aria-label={`Complete ${task.title}`} className="h-4 w-4 rounded border border-forge-reclaim-pulse text-forge-reclaim-pulse disabled:opacity-60">{task.isCompleted ? '✓' : ''}</button>
      <span className={`flex-1 text-sm ${task.isCompleted ? 'text-forge-void-400 line-through' : 'text-forge-void-100'}`}>{task.title}{task.description && <small className="block text-forge-void-400">{task.description}</small>}</span><span className="font-mono text-xs text-forge-reclaim-pulse">{task.points}pt</span>
    </li>)}</ul> : <p className="text-xs text-forge-void-500">No recovery tasks yet.</p>}
    {status.remainingPoints === 0 && <p className="mt-3 text-sm font-bold text-forge-triumph">Challenge complete. Artifact restored.</p>}
    {status.milestoneState === 'RECLAIMING' && <form onSubmit={addTask} className="mt-4 space-y-2 rounded-lg border border-forge-void-700 bg-forge-void-900 p-4">
      <label className="block text-xs text-forge-void-400">Recovery task<input value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} className="mt-1 w-full rounded border border-forge-void-700 bg-forge-void-800 px-3 py-2 text-sm text-forge-void-100" /></label>
      <div className="flex gap-2"><input aria-label="Description" placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} disabled={busy} className="min-w-0 flex-1 rounded border border-forge-void-700 bg-forge-void-800 px-3 py-2 text-sm text-forge-void-100" /><input aria-label="Points" type="number" min="1" step="1" value={points} onChange={(e) => setPoints(e.target.value)} disabled={busy} className="w-20 rounded border border-forge-void-700 bg-forge-void-800 px-3 py-2 text-sm text-forge-void-100" /></div>
      <button disabled={busy} className="rounded-lg border border-forge-reclaim-pulse/40 px-3 py-2 text-xs font-bold text-forge-reclaim-pulse disabled:opacity-50">{busy ? 'Saving…' : 'Add Recovery Task'}</button>
    </form>}
    {error && <p role="alert" className="mt-2 text-xs text-forge-ash">{error}</p>}
  </div>;
}

