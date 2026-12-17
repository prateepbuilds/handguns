import type {
  KillFeedItem,
  MapId,
  NetworkRoomState,
  TracerColorId,
  WeaponId,
} from './types';

export interface ShotBroadcast {
  shooterId: string;
  weaponId: WeaponId;
  tracerColor: TracerColorId;
  origin: [number, number, number];
  end: [number, number, number];
  hitPlayerId: string | null;
}

export interface PublicRoomSummary {
  roomId: string;
  mode: 'ffa' | 'tdm';
  mapId: MapId;
  phase: string;
  playerCount: number;
  maxPlayers: number;
}

export interface OnlineLeaderboardEntry {
  name: string;
  points: number;
  wave: number;
  xp: number;
  wins: number;
  mode: 'ffa' | 'tdm';
  mapId: MapId;
  date: number;
  source: 'online';
}

const TOKEN_STORAGE_KEY = 'shootar_player_token';

export class NetworkManager {
  private ws: WebSocket | null = null;
  private status: 'disconnected' | 'connecting' | 'connected' | 'offline' = 'disconnected';
  private playerId: string | null = null;
  private playerToken: string;
  private reconnectTimer: number | null = null;
  private intentionalClose = false;

  public onStatusChange?: (status: 'disconnected' | 'connecting' | 'connected' | 'offline') => void;
  public onRoomUpdate?: (room: NetworkRoomState | null) => void;
  public onShotEvent?: (shot: ShotBroadcast) => void;
  public onKillFeed?: (item: KillFeedItem) => void;
  public onError?: (message: string) => void;

  constructor() {
    let token = '';
    try {
      token = localStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
      if (!token) {
        token = crypto.randomUUID();
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
    } catch {
      token = Math.random().toString(36).slice(2);
    }
    this.playerToken = token;
  }

  public getStatus() {
    return this.status;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public connect(callsign?: string, weaponId?: WeaponId, tracerColor?: TracerColorId): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.intentionalClose = false;
    this.setStatus('connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.setStatus('connected');
        this.send({
          type: 'hello',
          playerToken: this.playerToken,
          callsign,
          weaponId,
          tracerColor,
        });
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = msg.type;
        if (type === 'welcome') {
          this.playerId = typeof msg.playerId === 'string' ? msg.playerId : null;
          if (typeof msg.playerToken === 'string') {
            this.playerToken = msg.playerToken;
            try {
              localStorage.setItem(TOKEN_STORAGE_KEY, msg.playerToken);
            } catch {
              // Ignore storage issues.
            }
          }
        } else if (type === 'room_state') {
          this.onRoomUpdate?.((msg.room as NetworkRoomState) ?? null);
        } else if (type === 'left_room') {
          this.onRoomUpdate?.(null);
        } else if (type === 'shot_event') {
          this.onShotEvent?.(msg as unknown as ShotBroadcast);
        } else if (type === 'kill_feed') {
          if (msg.item) {
            this.onKillFeed?.(msg.item as KillFeedItem);
          }
        } else if (type === 'error') {
          if (typeof msg.message === 'string') {
            this.onError?.(msg.message);
          }
        }
      };

      ws.onerror = () => {
        this.setStatus('offline');
      };

      ws.onclose = () => {
        this.ws = null;
        if (this.intentionalClose) {
          this.setStatus('disconnected');
          return;
        }
        this.setStatus('offline');
        if (this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connect(callsign, weaponId, tracerColor);
          }, 3000);
        }
      };
    } catch {
      this.setStatus('offline');
    }
  }

  private setStatus(next: 'disconnected' | 'connecting' | 'connected' | 'offline'): void {
    this.status = next;
    this.onStatusChange?.(next);
  }

  private send(payload: unknown): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(payload));
  }

  public joinMatchmaking(
    mode: 'ffa' | 'tdm',
    mapId: MapId,
    callsign: string,
    weaponId: WeaponId,
    tracerColor: TracerColorId,
  ): void {
    this.connect(callsign, weaponId, tracerColor);
    this.send({ type: 'join_matchmaking', mode, mapId, callsign, weaponId, tracerColor });
  }

  public createPrivateRoom(
    mode: 'ffa' | 'tdm',
    mapId: MapId,
    callsign: string,
    weaponId: WeaponId,
    tracerColor: TracerColorId,
  ): void {
    this.connect(callsign, weaponId, tracerColor);
    this.send({ type: 'create_private', mode, mapId, callsign, weaponId, tracerColor });
  }

  public joinByCode(
    code: string,
    callsign: string,
    weaponId: WeaponId,
    tracerColor: TracerColorId,
  ): void {
    this.connect(callsign, weaponId, tracerColor);
    this.send({ type: 'join_code', code, callsign, weaponId, tracerColor });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
    this.onRoomUpdate?.(null);
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'set_ready', ready });
  }

  public setTeam(team: 'red' | 'blue', targetPlayerId?: string): void {
    this.send({ type: 'set_team', team, targetPlayerId });
  }

  public updateRoomConfig(config: { mode?: 'ffa' | 'tdm'; mapId?: MapId }): void {
    this.send({ type: 'update_room_config', ...config });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    weaponId: WeaponId;
    tracerColor: TracerColorId;
  }): void {
    this.send({ type: 'player_state', ...state });
  }

  public sendShot(shot: {
    originX: number;
    originY: number;
    originZ: number;
    dirX: number;
    dirY: number;
    dirZ: number;
    weaponId: WeaponId;
    tracerColor: TracerColorId;
  }): void {
    this.send({ type: 'player_shot', ...shot });
  }

  public async fetchPublicRooms(): Promise<PublicRoomSummary[]> {
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) return [];
      const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
      return Array.isArray(data.rooms) ? data.rooms : [];
    } catch {
      return [];
    }
  }

  public async fetchOnlineLeaderboard(
    mode = 'all',
    sort = 'points',
  ): Promise<{ entries: OnlineLeaderboardEntry[]; offline: boolean }> {
    try {
      const res = await fetch(
        `/api/leaderboard?mode=${encodeURIComponent(mode)}&sort=${encodeURIComponent(sort)}`,
      );
      if (!res.ok) return { entries: [], offline: true };
      const data = (await res.json()) as { entries?: OnlineLeaderboardEntry[] };
      return {
        entries: Array.isArray(data.entries) ? data.entries : [],
        offline: false,
      };
    } catch {
      return { entries: [], offline: true };
    }
  }

  public dispose(): void {
    this.intentionalClose = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
