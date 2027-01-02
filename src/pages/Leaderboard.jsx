// pages/Leaderboard.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Engagement › Leaderboard: the top 100 Sunday School learners, ranked by quiz
// points (their best score on each lesson, added up). Read-only: points come
// from the app. Backend: GET /api/leaderboard?limit=100 (routes/lessons.js).
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { makeReq } from '../api.js';
import PageHeader, { Page } from '../components/ui/PageHeader.jsx';
import DataTable from '../components/ui/DataTable.jsx';
import { fmtDateTime, fmtNumber, timeAgo } from '../components/ui/format.js';

// The top three get a coloured rank, like a medal.
const MEDAL = {
  1: 'bg-amber-100 text-amber-800 border-amber-300',
  2: 'bg-zinc-100 text-zinc-700 border-zinc-300',
  3: 'bg-amber-50 text-amber-700 border-amber-200',
};

export default function Leaderboard() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);

  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await req('/api/leaderboard?limit=100');
      setRows((Array.isArray(data) ? data : []).map((r) => ({
        ...r, rank: Number(r.rank), total_points: Number(r.total_points) || 0, lessons_completed: Number(r.lessons_completed) || 0,
      })));
    } catch (e) {
      setError(e.message || 'Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [req]);
  useEffect(() => { load(); }, [load]);

  const name = (r) => r.display_name || r.email.split('@')[0];

  const columns = [
    { id: 'rank', header: 'Rank', hideable: false, sortValue: (r) => r.rank, cell: (r) => (
      <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1.5 text-[12px] font-semibold tabular ${MEDAL[r.rank] || 'border-transparent text-zinc-600'}`}>
        {r.rank}
      </span>
    ) },
    { id: 'learner', header: 'Learner', hideable: false, sortValue: (r) => name(r).toLowerCase(), cell: (r) => (
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="text-base" aria-hidden="true">{r.avatar_emoji || '👤'}</span>
        <div className="min-w-0 max-w-[240px]">
          <div className="truncate font-medium text-ink">{name(r)}</div>
          <div className="truncate text-[12px] text-zinc-500">{r.email}</div>
        </div>
      </div>
    ) },
    { id: 'church', header: 'Church', hideBelow: 'lg', sortValue: (r) => r.church || null, cell: (r) => (
      r.church ? <span className="block max-w-[200px] truncate text-zinc-700" title={r.church}>{r.church}</span> : <span className="text-zinc-400">—</span>
    ) },
    { id: 'points', header: 'Points', align: 'right', sortValue: (r) => r.total_points, cell: (r) => <span className="font-semibold tabular text-ink">{fmtNumber(r.total_points)}</span> },
    { id: 'lessons', header: 'Lessons', align: 'right', hideBelow: 'sm', sortValue: (r) => r.lessons_completed, cell: (r) => <span className="tabular text-zinc-700">{fmtNumber(r.lessons_completed)}</span> },
    { id: 'active', header: 'Last quiz', align: 'right', hideBelow: 'md', sortValue: (r) => r.last_activity, cell: (r) => (
      r.last_activity ? <time dateTime={r.last_activity} title={fmtDateTime(r.last_activity)} className="whitespace-nowrap text-zinc-600">{timeAgo(r.last_activity)}</time> : <span className="text-zinc-400">—</span>
    ) },
  ];

  return (
    <Page>
      <PageHeader title="Leaderboard"
        description="The top 100 Sunday School learners, ranked by quiz points: their best score on each lesson, added up. Points come from the app, so this page is read-only." />
      <DataTable label="Leaderboard" columns={columns} rows={rows} rowKey={(r) => r.email} loading={loading} error={error} onRetry={load}
        searchText={(r) => `${name(r)} ${r.email} ${r.church || ''}`} searchPlaceholder="Search name, email or church"
        initialSort={{ id: 'rank', dir: 'asc' }} storageKey="leaderboard"
        empty={rows.length === 0
          ? { icon: Trophy, title: 'No scores yet', description: 'Learners appear here once they finish a lesson quiz in the app.' }
          : { icon: Trophy, title: 'No learners match', description: 'Try another name, email or church.' }} />
    </Page>
  );
}
