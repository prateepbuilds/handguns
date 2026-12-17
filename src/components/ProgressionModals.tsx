import { useEffect, useState } from 'react';
import { Award, Check, Gift, Lock, PackageOpen, Shield, X } from 'lucide-react';
import {
  ACHIEVEMENTS,
  CALLING_CARDS,
  canClaimDailyReward,
  claimDailyReward,
  getLevelFromXp,
  openSupplyDrop,
} from '../game/progression';
import type { PlayerProfile } from '../game/types';

interface ProgressionModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onPlayClick: () => void;
  onClose: () => void;
}

export function ProgressionModal({
  profile,
  onUpdateProfile,
  onPlayClick,
  onClose,
}: ProgressionModalProps) {
  const [tab, setTab] = useState<'stats' | 'cards' | 'achievements' | 'rewards'>('stats');
  const [rewardToast, setRewardToast] = useState<string | null>(null);

  const lvl = getLevelFromXp(profile.stats.totalXp);
  const accuracy =
    profile.stats.shotsFired > 0
      ? Math.round((profile.stats.shotsHit / profile.stats.shotsFired) * 100)
      : 0;
  const winRate =
    profile.stats.totalMatches > 0
      ? Math.round((profile.stats.matchWins / profile.stats.totalMatches) * 100)
      : 0;
  const dailyReady = canClaimDailyReward(profile);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleClaimDaily = () => {
    onPlayClick();
    const res = claimDailyReward(profile);
    onUpdateProfile(res.profile);
    setRewardToast(
      `Daily Reward Claimed: +${res.xpGranted} XP and +${res.dropsGranted} Supply Drop(s)`,
    );
  };

  const handleOpenDrop = () => {
    onPlayClick();
    const res = openSupplyDrop(profile);
    onUpdateProfile(res.profile);
    setRewardToast(res.rewardLabel);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <Award className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Operative Career &amp; Progression
              </h2>
              <p className="text-xs text-slate-400">
                Level {lvl.level} · {lvl.rank} ·{' '}
                <span className="font-mono-tabular text-cyan-300">
                  {profile.stats.totalXp} XP
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Progression"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-nav */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 px-6 py-3">
          {(
            [
              ['stats', 'Career Stats'],
              ['cards', 'Calling Cards'],
              ['achievements', 'Achievements'],
              ['rewards', `Supply Drops (${profile.supplyDropsAvailable})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onPlayClick();
                setTab(id);
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {rewardToast && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
              {rewardToast}
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Level {lvl.level} Progress</span>
                  <span className="font-mono-tabular text-cyan-300">
                    {lvl.currentLevelXp} / {lvl.nextLevelXp} XP
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-400"
                    style={{ width: `${Math.round(lvl.progress * 100)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatCard label="Total Matches" value={profile.stats.totalMatches} />
                <StatCard label="Eliminations" value={profile.stats.totalEliminations} />
                <StatCard label="Match Wins" value={profile.stats.matchWins} />
                <StatCard label="Win Rate" value={`${winRate}%`} />
                <StatCard label="Highest Wave" value={profile.stats.highestWave} />
                <StatCard label="Bosses Defeated" value={profile.stats.bossesCompleted} />
                <StatCard label="Accuracy" value={`${accuracy}%`} />
                <StatCard label="Shots Fired" value={profile.stats.shotsFired} />
                <StatCard label="Unlocked Skins" value={profile.unlockedSkins.length} />
              </div>
            </div>
          )}

          {tab === 'cards' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {CALLING_CARDS.map((card) => {
                const unlocked = profile.unlockedCallingCards.includes(card.id);
                const selected = profile.selectedCallingCard === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      onPlayClick();
                      onUpdateProfile({
                        ...profile,
                        selectedCallingCard: card.id,
                      });
                    }}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-cyan-400 bg-cyan-500/12'
                        : unlocked
                          ? 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                          : 'cursor-not-allowed border-slate-800/70 bg-slate-900/30 opacity-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-10 w-2 rounded-full"
                        style={{ backgroundColor: card.accent }}
                      />
                      <div>
                        <div className="font-display text-sm font-bold text-white">
                          {card.title}
                        </div>
                        <div className="text-xs text-slate-400">
                          {card.subtitle}
                        </div>
                      </div>
                    </div>
                    {selected ? (
                      <Check className="h-4 w-4 text-cyan-400" />
                    ) : !unlocked ? (
                      <Lock className="h-4 w-4 text-amber-400" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {ACHIEVEMENTS.map((ach) => {
                const unlockedAt = profile.unlockedAchievements[ach.id];
                const unlocked = Boolean(unlockedAt);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border p-4 ${
                      unlocked
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-white">
                        {ach.title}
                      </span>
                      <span className="font-mono-tabular rounded bg-slate-950 px-2 py-0.5 text-[11px] font-semibold text-cyan-300">
                        +{ach.xpReward} XP
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{ach.description}</p>
                    <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                      {unlocked ? (
                        <span className="flex items-center gap-1 text-emerald-300">
                          <Shield className="h-3.5 w-3.5" /> Unlocked
                        </span>
                      ) : (
                        <span className="text-slate-500">In Progress</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'rewards' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-5">
                <div>
                  <div className="flex items-center gap-2 text-amber-400">
                    <Gift className="h-5 w-5" />
                    <span className="font-display text-base font-bold text-white">
                      Daily Operative Check-In
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    Current Streak:{' '}
                    <span className="font-mono-tabular font-semibold text-white">
                      {profile.dailyStreak} Day(s)
                    </span>
                    . Grants bonus XP and tactical Supply Drops.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!dailyReady}
                  onClick={handleClaimDaily}
                  className="mt-4 w-full rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  {dailyReady ? 'Claim Daily Reward' : 'Already Claimed Today'}
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-5">
                <div>
                  <div className="flex items-center gap-2 text-cyan-400">
                    <PackageOpen className="h-5 w-5" />
                    <span className="font-display text-base font-bold text-white">
                      Tactical Supply Drops
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    Available Crates:{' '}
                    <span className="font-mono-tabular font-semibold text-cyan-300">
                      {profile.supplyDropsAvailable}
                    </span>
                    . Unlocks weapon skins, calling cards, or bonus XP.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={profile.supplyDropsAvailable <= 0}
                  onClick={handleOpenDrop}
                  className="mt-4 w-full rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  {profile.supplyDropsAvailable > 0
                    ? 'Open Supply Drop'
                    : 'No Drops Available'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="font-mono-tabular mt-1 text-xl font-bold text-white">
        {value}
      </div>
    </div>
  );
}
