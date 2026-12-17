import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  RefreshCw,
  Shield,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { MAP_LIST, MAPS } from '../game/maps';
import type { NetworkManager, PublicRoomSummary } from '../game/network';
import type {
  MapId,
  NetworkRoomState,
  PlayerProfile,
} from '../game/types';

interface LobbyModalProps {
  initialTab: 'ffa' | 'tdm' | 'private';
  profile: PlayerProfile;
  network: NetworkManager;
  networkStatus: 'disconnected' | 'connecting' | 'connected' | 'offline';
  roomState: NetworkRoomState | null;
  localPlayerId: string | null;
  networkError: string | null;
  onPlayClick: () => void;
  onClose: () => void;
}

export function LobbyModal({
  initialTab,
  profile,
  network,
  networkStatus,
  roomState,
  localPlayerId,
  networkError,
  onPlayClick,
  onClose,
}: LobbyModalProps) {
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [privateMode, setPrivateMode] = useState<'ffa' | 'tdm'>('tdm');
  const [selectedMap, setSelectedMap] = useState<MapId>('training');
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [copied, setCopied] = useState(false);

  const tracerColor = profile.customizations[profile.primaryWeapon].tracerColor;

  const refreshRooms = async () => {
    const rooms = await network.fetchPublicRooms();
    setPublicRooms(rooms);
  };

  useEffect(() => {
    network.connect(profile.callsign, profile.primaryWeapon, tracerColor);
    void refreshRooms();
    const timer = window.setInterval(() => void refreshRooms(), 4000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !roomState) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, roomState]);

  const me = roomState?.players.find((p) => p.id === localPlayerId);
  const isHost = Boolean(me?.isHost);

  const copyCode = async () => {
    if (!roomState?.code) return;
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in sandbox.
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {roomState
                  ? roomState.isPrivate
                    ? `Private Room · ${roomState.code}`
                    : roomState.mode === 'tdm'
                      ? 'Team Deathmatch (3v3) Lobby'
                      : 'Free For All (4P) Lobby'
                  : 'Multiplayer Operations'}
              </h2>
              <div className="mt-0.5 flex items-center gap-2 text-xs">
                {networkStatus === 'connected' ? (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <Wifi className="h-3.5 w-3.5" /> WebSocket Relay Online
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-amber-400">
                    <WifiOff className="h-3.5 w-3.5" />
                    {networkStatus === 'connecting'
                      ? 'Connecting to Relay...'
                      : 'Server Offline — Solo vs Drones remains playable offline'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (roomState) network.leaveRoom();
              onClose();
            }}
            aria-label="Close Lobby"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {networkError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
              {networkError}
            </div>
          )}

          {!roomState ? (
            <>
              {/* Quick Join / Create */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                    Public Matchmaking
                  </div>
                  <label className="mt-3 block text-xs text-slate-400">
                    Preferred Map
                    <select
                      value={selectedMap}
                      onChange={(e) => setSelectedMap(e.target.value as MapId)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                    >
                      {MAP_LIST.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={networkStatus !== 'connected'}
                      onClick={() => {
                        onPlayClick();
                        network.joinMatchmaking(
                          'ffa',
                          selectedMap,
                          profile.callsign,
                          profile.primaryWeapon,
                          tracerColor,
                        );
                      }}
                      className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                        initialTab === 'ffa'
                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                          : 'border border-slate-700 bg-slate-800 text-white hover:border-cyan-400'
                      } disabled:opacity-45`}
                    >
                      Join FFA (4P)
                    </button>
                    <button
                      type="button"
                      disabled={networkStatus !== 'connected'}
                      onClick={() => {
                        onPlayClick();
                        network.joinMatchmaking(
                          'tdm',
                          selectedMap,
                          profile.callsign,
                          profile.primaryWeapon,
                          tracerColor,
                        );
                      }}
                      className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                        initialTab === 'tdm'
                          ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                          : 'border border-slate-700 bg-slate-800 text-white hover:border-cyan-400'
                      } disabled:opacity-45`}
                    >
                      Join 3v3 TDM
                    </button>
                  </div>
                </div>

                {/* Private Room Create / Code Join */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Private Room (4-Letter Code)
                  </div>

                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="CODE"
                      value={joinCodeInput}
                      onChange={(e) =>
                        setJoinCodeInput(e.target.value.toUpperCase())
                      }
                      className="font-mono-tabular w-28 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-center text-sm font-bold tracking-widest text-white uppercase focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={networkStatus !== 'connected' || joinCodeInput.length < 4}
                      onClick={() => {
                        onPlayClick();
                        network.joinByCode(
                          joinCodeInput,
                          profile.callsign,
                          profile.primaryWeapon,
                          tracerColor,
                        );
                      }}
                      className="flex-1 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-45"
                    >
                      Join by Code
                    </button>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <select
                      value={privateMode}
                      onChange={(e) =>
                        setPrivateMode(e.target.value as 'ffa' | 'tdm')
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="tdm">Team Deathmatch (3v3)</option>
                      <option value="ffa">Free For All (4P)</option>
                    </select>
                    <button
                      type="button"
                      disabled={networkStatus !== 'connected'}
                      onClick={() => {
                        onPlayClick();
                        network.createPrivateRoom(
                          privateMode,
                          selectedMap,
                          profile.callsign,
                          profile.primaryWeapon,
                          tracerColor,
                        );
                      }}
                      className="flex-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-45"
                    >
                      Create Private Room
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Public Lobbies */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Open Public Lobbies
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshRooms()}
                    className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No active public lobbies right now — click Join FFA or Join 3v3 TDM above to open a room.
                  </p>
                ) : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {publicRooms.map((r) => (
                      <div
                        key={r.roomId}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {r.mode === 'tdm' ? '3v3 TDM' : 'FFA'} ·{' '}
                            {MAPS[r.mapId]?.name ?? r.mapId}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {r.playerCount}/{r.maxPlayers} Players · {r.phase}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            network.joinMatchmaking(
                              r.mode,
                              r.mapId,
                              profile.callsign,
                              profile.primaryWeapon,
                              tracerColor,
                            )
                          }
                          className="rounded-lg bg-cyan-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
                        >
                          Join
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Active Room View */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                <div>
                  <div className="text-xs text-slate-400">
                    {roomState.mode === 'tdm'
                      ? 'Team Deathmatch (3v3)'
                      : 'Free For All (4 Players)'}{' '}
                    · {MAPS[roomState.mapId]?.name}
                  </div>
                  {roomState.code && (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-xs text-slate-400">Room Code:</span>
                      <span className="font-mono-tabular rounded bg-slate-950 px-2.5 py-0.5 text-lg font-bold tracking-widest text-amber-300">
                        {roomState.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyCode()}
                        className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                      >
                        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {isHost && roomState.phase === 'lobby' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={roomState.mode}
                      onChange={(e) =>
                        network.updateRoomConfig({
                          mode: e.target.value as 'ffa' | 'tdm',
                        })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="ffa">Free For All</option>
                      <option value="tdm">Team Deathmatch</option>
                    </select>
                    <select
                      value={roomState.mapId}
                      onChange={(e) =>
                        network.updateRoomConfig({
                          mapId: e.target.value as MapId,
                        })
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      {MAP_LIST.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Player Roster */}
              <div className="space-y-2">
                {roomState.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      {p.team === 'red' && (
                        <span className="rounded bg-red-500/20 px-2 py-0.5 text-[11px] font-bold text-red-300">
                          RED
                        </span>
                      )}
                      {p.team === 'blue' && (
                        <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[11px] font-bold text-blue-300">
                          BLUE
                        </span>
                      )}
                      {p.team === 'none' && (
                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                          SOLO
                        </span>
                      )}
                      <span className="font-medium text-white">
                        {p.callsign}
                        {p.id === localPlayerId && ' (You)'}
                      </span>
                      {p.isHost && (
                        <Crown className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      {!p.connected && (
                        <span className="text-[11px] text-amber-400">
                          Reconnecting...
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {roomState.mode === 'tdm' &&
                        roomState.phase === 'lobby' &&
                        (p.id === localPlayerId || isHost) && (
                          <button
                            type="button"
                            onClick={() =>
                              network.setTeam(
                                p.team === 'red' ? 'blue' : 'red',
                                p.id,
                              )
                            }
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:border-slate-500"
                          >
                            Switch Team
                          </button>
                        )}
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                          p.ready
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {p.ready ? 'READY' : 'WAITING'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Room Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    onPlayClick();
                    network.leaveRoom();
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  <LogOut className="h-4 w-4" /> Leave Room
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      network.setReady(!me?.ready);
                    }}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold ${
                      me?.ready
                        ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border border-slate-700 bg-slate-800 text-white hover:border-cyan-400'
                    }`}
                  >
                    <Shield className="h-4 w-4" />
                    <span>{me?.ready ? 'Ready' : 'Mark Ready'}</span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      disabled={roomState.players.length < 2}
                      onClick={() => {
                        onPlayClick();
                        network.startMatch();
                      }}
                      className="flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-45"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>
                        {roomState.players.length < 2
                          ? 'Need 2+ Players'
                          : 'Start Match'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
