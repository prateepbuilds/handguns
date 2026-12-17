import { useEffect, useState } from 'react';
import { Globe, HardDrive, RefreshCw, Trophy, WifiOff, X } from 'lucide-react';
import { MAPS } from '../game/maps';
import type { NetworkManager, OnlineLeaderboardEntry } from '../game/network';
import { loadLocalScores } from '../game/progression';
import type { HighScoreEntry } from '../game/types';

interface LeaderboardModalProps {
  network: NetworkManager;
  onPlayClick: () => void;
  onClose: () => void;
}

export function LeaderboardModal({
  network,
  onPlayClick,
  onClose,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<'online' | 'local'>('online');
  const [modeFilter, setModeFilter] = useState<'all' | 'ffa' | 'tdm'>('all');
  const [sortBy, setSortBy] = useState<'points' | 'wins' | 'xp'>('points');
  const [onlineEntries, setOnlineEntries] = useState<OnlineLeaderboardEntry[]>([]);
  const [isOffline, setIsOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [localEntries] = useState<HighScoreEntry[]>(() => loadLocalScores());

  const fetchOnline = async () => {
    setLoading(true);
    const res = await network.fetchOnlineLeaderboard(modeFilter, sortBy);
    setOnlineEntries(res.entries);
    setIsOffline(res.offline);
    setLoading(false);
  };

  useEffect(() => {
    void fetchOnline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeFilter, sortBy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Combat Leaderboards
              </h2>
              <p className="text-xs text-slate-400">
                Server-verified multiplayer rankings and local Solo vs Drones records
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setTab('online');
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                tab === 'online'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Online Multiplayer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onPlayClick();
                setTab('local');
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                tab === 'local'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" />
              <span>Local Solo Records</span>
            </button>
          </div>

          {tab === 'online' && (
            <div className="flex items-center gap-2">
              <select
                value={modeFilter}
                onChange={(e) =>
                  setModeFilter(e.target.value as 'all' | 'ffa' | 'tdm')
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="all">All PvP Modes</option>
                <option value="ffa">Free For All</option>
                <option value="tdm">Team Deathmatch</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'points' | 'wins' | 'xp')
                }
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="points">Sort: Top Score</option>
                <option value="wins">Sort: Wins</option>
                <option value="xp">Sort: XP</option>
              </select>
              <button
                type="button"
                onClick={() => void fetchOnline()}
                aria-label="Refresh Online Leaderboard"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'online' ? (
            isOffline ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 p-8 text-center">
                <WifiOff className="h-8 w-8 text-amber-400" />
                <div className="mt-3 font-display text-base font-bold text-white">
                  Leaderboard Server Unreachable
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Online rankings require an active connection to the multiplayer server. Check Local Solo Records for offline PvE scores.
                </p>
              </div>
            ) : loading ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Loading server rankings...
              </p>
            ) : onlineEntries.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No verified multiplayer matches completed on this server yet. Finish an FFA or 3v3 TDM match to claim #1.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Operative</th>
                    <th className="py-2 pr-3">Mode</th>
                    <th className="py-2 pr-3">Best Score</th>
                    <th className="py-2 pr-3">Wins</th>
                    <th className="py-2">XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {onlineEntries.map((row, idx) => (
                    <tr key={`${row.name}-${row.mode}-${idx}`} className="text-slate-200">
                      <td className="font-mono-tabular py-2.5 pr-3 text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-white">
                        {row.name}
                      </td>
                      <td className="py-2.5 pr-3 uppercase text-cyan-300">
                        {row.mode}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-3 font-semibold">
                        {row.points}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-3">{row.wins}</td>
                      <td className="font-mono-tabular py-2.5 text-emerald-300">
                        {row.xp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-[11px] text-slate-400">
                Stored locally on this browser for offline Solo vs Drones sessions (not shared online).
              </div>
              {localEntries.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No Solo vs Drones runs recorded yet.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Operative</th>
                      <th className="py-2 pr-3">Map</th>
                      <th className="py-2 pr-3">Wave</th>
                      <th className="py-2">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {localEntries.map((row, idx) => (
                      <tr key={`${row.date}-${idx}`} className="text-slate-200">
                        <td className="font-mono-tabular py-2.5 pr-3 text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-white">
                          {row.name}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-300">
                          {MAPS[row.mapId]?.name ?? row.mapId}
                        </td>
                        <td className="font-mono-tabular py-2.5 pr-3 text-cyan-300">
                          Wave {row.wave}
                        </td>
                        <td className="font-mono-tabular py-2.5 font-semibold text-amber-300">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
