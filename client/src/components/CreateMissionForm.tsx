import { useRef, useState } from 'react';
import { createMission } from '../services/mission.service';
import type { Mission } from '../types/api';

interface Props { onCancel: () => void; onCreated: (mission: Mission) => void }
interface MilestoneDraft { title: string; description: string }
const INITIAL_MILESTONES = () => Array.from({ length: 6 }, () => ({ title: '', description: '' }));

function formatBoundary(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export default function CreateMissionForm({ onCancel, onCreated }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [milestones, setMilestones] = useState<MilestoneDraft[]>(INITIAL_MILESTONES);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);

  const startMs = startDate ? Date.parse(`${startDate}T00:00:00.000Z`) : NaN;
  const endMs = endDate ? Date.parse(`${endDate}T00:00:00.000Z`) : NaN;
  const validDates = Number.isFinite(startMs) && Number.isFinite(endMs) && startMs < endMs;
  const durationDays = validDates ? (endMs - startMs) / 86_400_000 : null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitLock.current) return;
    setError(null);
    if (!title.trim()) { setError('Mission title is required.'); return; }
    if (!startDate || !endDate) { setError('Start and end dates are required.'); return; }
    if (!validDates) { setError('End date must be after start date.'); return; }
    const missingMilestone = milestones.findIndex((milestone) => !milestone.title.trim());
    if (missingMilestone !== -1) { setError(`Artifact ${missingMilestone + 1} needs a title.`); return; }

    submitLock.current = true;
    setSubmitting(true);
    try {
      const mission = await createMission({
        title: title.trim(),
        description: description.trim() || undefined,
        startDate: `${startDate}T00:00:00.000Z`,
        endDate: `${endDate}T00:00:00.000Z`,
        milestones: milestones.map((milestone) => ({
          title: milestone.title.trim(),
          description: milestone.description.trim() || undefined,
        })),
      });
      onCreated(mission);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create mission.');
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  return <section className="forge-surface-card mb-8 overflow-hidden">
    <div className="flex items-start justify-between gap-4 border-b border-forge-void-700/70 px-6 py-5">
      <div><h2 className="text-lg font-bold text-forge-void-100">Forge a Mission</h2><p className="mt-1 text-xs text-forge-void-400">Define the six artifacts that mark your path.</p></div>
      <button type="button" onClick={onCancel} disabled={submitting} className="rounded-lg border border-forge-void-700 px-3 py-1.5 text-xs font-semibold text-forge-void-400 hover:text-forge-void-100 disabled:opacity-50">Cancel</button>
    </div>
    <form onSubmit={handleSubmit} className="space-y-6 px-6 py-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-bold uppercase tracking-wider text-forge-void-400 sm:col-span-2">Mission title *<input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} disabled={submitting} className="mt-1.5 w-full rounded-lg border border-forge-void-700 bg-forge-void-800 px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-forge-void-100 outline-none focus:border-forge-ember disabled:opacity-50" placeholder="e.g. Build a daily writing habit" /></label>
        <label className="text-xs font-bold uppercase tracking-wider text-forge-void-400 sm:col-span-2">Description <span className="font-normal normal-case tracking-normal text-forge-void-500">(optional)</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} disabled={submitting} rows={2} className="mt-1.5 w-full resize-y rounded-lg border border-forge-void-700 bg-forge-void-800 px-3.5 py-2.5 text-sm font-normal normal-case tracking-normal text-forge-void-100 outline-none focus:border-forge-ember disabled:opacity-50" placeholder="What are you working toward?" /></label>
        <label className="text-xs font-bold uppercase tracking-wider text-forge-void-400">Start date *<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={submitting} className="mt-1.5 block w-full rounded-lg border border-forge-void-700 bg-forge-void-800 px-3.5 py-2.5 text-sm font-normal text-forge-void-100 outline-none focus:border-forge-ember disabled:opacity-50" /></label>
        <label className="text-xs font-bold uppercase tracking-wider text-forge-void-400">End date *<input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} disabled={submitting} className="mt-1.5 block w-full rounded-lg border border-forge-void-700 bg-forge-void-800 px-3.5 py-2.5 text-sm font-normal text-forge-void-100 outline-none focus:border-forge-ember disabled:opacity-50" /></label>
      </div>

      {durationDays !== null && <div className="rounded-lg border border-forge-ember/25 bg-forge-ember/[0.04] p-4">
        <p className="text-sm font-bold text-forge-ember">Mission duration: {durationDays} {durationDays === 1 ? 'day' : 'days'}</p>
        <p className="mt-1 text-[11px] font-bold uppercase tracking-widest text-forge-void-400">Equal artifact time boundaries</p>
        <ol className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">{Array.from({ length: 6 }, (_, index) => {
          const boundary = new Date(startMs + ((index + 1) / 6) * (endMs - startMs));
          return <li key={index} className="text-xs text-forge-void-300"><span className="font-mono text-forge-ember">{index + 1}.</span> {formatBoundary(boundary)}</li>;
        })}</ol>
      </div>}

      <div>
        <div className="mb-3"><h3 className="text-xs font-bold uppercase tracking-widest text-forge-void-300">Six artifacts <span className="text-forge-ash">· all titles required</span></h3></div>
        <div className="grid gap-3 lg:grid-cols-2">{milestones.map((milestone, index) => <div key={index} className="rounded-lg border border-forge-void-700/80 bg-forge-void-900/70 p-3.5">
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-forge-void-400">Artifact {index + 1} title *<input value={milestone.title} onChange={(e) => setMilestones((items) => items.map((item, i) => i === index ? { ...item, title: e.target.value } : item))} disabled={submitting} className="mt-1 w-full rounded-md border border-forge-void-700 bg-forge-void-800 px-3 py-2 text-sm font-normal normal-case tracking-normal text-forge-void-100 outline-none focus:border-forge-ember disabled:opacity-50" placeholder={`Milestone ${index + 1}`} /></label>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-forge-void-500">Description <span className="font-normal normal-case">(optional)</span><input value={milestone.description} onChange={(e) => setMilestones((items) => items.map((item, i) => i === index ? { ...item, description: e.target.value } : item))} disabled={submitting} className="mt-1 w-full rounded-md border border-forge-void-700 bg-forge-void-800 px-3 py-2 text-xs font-normal normal-case tracking-normal text-forge-void-200 outline-none focus:border-forge-ember disabled:opacity-50" placeholder="Add context for this artifact" /></label>
        </div>)}</div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-forge-ash/40 bg-forge-ash/10 px-4 py-3 text-sm text-forge-ash">{error}</p>}
      <div className="flex flex-col-reverse gap-2 border-t border-forge-void-700/60 pt-4 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} disabled={submitting} className="rounded-lg border border-forge-void-700 px-4 py-2.5 text-sm font-semibold text-forge-void-400 hover:text-forge-void-100 disabled:opacity-50">Cancel</button>
        <button type="submit" disabled={submitting} className="rounded-lg bg-forge-ember px-5 py-2.5 text-sm font-bold text-forge-void-950 shadow-[0_0_12px_rgba(245,158,11,0.25)] hover:bg-forge-ember-flare disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Creating mission…' : 'Create Mission'}</button>
      </div>
    </form>
  </section>;
}
