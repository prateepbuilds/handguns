import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

type MapId =
  | 'training'
  | 'neon_city'
  | 'desert_outpost'
  | 'industrial'
  | 'laboratory'
  | 'outdoor_arena';

type WeaponId =
  | 'viper'
  | 'onyx'
  | 'arx_mk2'
  | 'piranha'
  | 'scatterjaw'
  | 'condor'
  | 'warthog'
  | 'rpg90';

type TracerColorId = 'cyan' | 'crimson' | 'amber' | 'emerald' | 'violet' | 'white';
type TeamId = 'none' | 'red' | 'blue';

interface ServerWeaponSpec {
  name: string;
  damage: number;
  fireRate: number;
  pellets: number;
  spread: number;
  range: number;
  splashRadius: number;
}

const SERVER_WEAPONS: Record<WeaponId, ServerWeaponSpec> = {
  viper: { name: 'Viper', damage: 30, fireRate: 5.5, pellets: 1, spread: 0.008, range: 75, splashRadius: 0 },
  onyx: { name: 'Onyx', damage: 68, fireRate: 2.5, pellets: 1, spread: 0.004, range: 95, splashRadius: 0 },
  arx_mk2: { name: 'ARX Mk2', damage: 25, fireRate: 10.6, pellets: 1, spread: 0.015, range: 90, splashRadius: 0 },
  piranha: { name: 'Piranha', damage: 17, fireRate: 15.5, pellets: 1, spread: 0.028, range: 60, splashRadius: 0 },
  scatterjaw: { name: 'Scatterjaw', damage: 18, fireRate: 1.85, pellets: 6, spread: 0.075, range: 42, splashRadius: 0 },
  condor: { name: 'Condor', damage: 115, fireRate: 1.3, pellets: 1, spread: 0.001, range: 150, splashRadius: 0 },
  warthog: { name: 'Warthog', damage: 23, fireRate: 13.0, pellets: 1, spread: 0.032, range: 85, splashRadius: 0 },
  rpg90: { name: 'RPG90', damage: 135, fireRate: 1.0, pellets: 1, spread: 0.006, range: 110, splashRadius: 6.5 },
};

const VALID_MAPS: MapId[] = [
  'training',
  'neon_city',
  'desert_outpost',
  'industrial',
  'laboratory',
  'outdoor_arena',
];

const VALID_TRACERS: TracerColorId[] = [
  'cyan',
  'crimson',
  'amber',
  'emerald',
  'violet',
  'white',
];

interface ObstacleBox {
  minX: number;
  maxX: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

const MAP_OBSTACLES: Record<MapId, ObstacleBox[]> = {
  training: [
    box(9, 0, 2.4, 3.2, 5.5),
    box(-9, 0, 2.4, 3.2, 5.5),
    box(0, 10, 5.5, 3.2, 2.4),
    box(0, -10, 5.5, 3.2, 2.4),
    box(14, 14, 2.8, 6.0, 2.8),
    box(-14, 14, 2.8, 6.0, 2.8),
    box(14, -14, 2.8, 6.0, 2.8),
    box(-14, -14, 2.8, 6.0, 2.8),
  ],
  neon_city: [
    box(10, 6, 3.4, 7.5, 3.4),
    box(-10, -6, 3.4, 7.5, 3.4),
    box(-8, 11, 5.0, 2.6, 2.2),
    box(8, -11, 5.0, 2.6, 2.2),
    box(17, -9, 4.0, 9.0, 4.0),
    box(-17, 9, 4.0, 9.0, 4.0),
    box(0, 16, 6.5, 2.8, 2.4),
    box(0, -16, 6.5, 2.8, 2.4),
  ],
  desert_outpost: [
    box(9, -8, 4.2, 3.6, 3.8),
    box(-9, 8, 4.2, 3.6, 3.8),
    box(12, 9, 4.6, 2.6, 2.2),
    box(-12, -9, 4.6, 2.6, 2.2),
    box(0, 13, 5.0, 4.4, 4.2),
    box(0, -13, 5.0, 4.4, 4.2),
    box(18, 0, 3.6, 6.5, 4.5),
    box(-18, 0, 3.6, 6.5, 4.5),
  ],
  industrial: [
    box(10, 0, 3.0, 3.2, 6.5),
    box(-10, 0, 3.0, 3.2, 6.5),
    box(0, 11, 6.5, 3.2, 3.0),
    box(0, -11, 6.5, 3.2, 3.0),
    box(14, 13, 3.6, 7.0, 3.6),
    box(-14, -13, 3.6, 7.0, 3.6),
    box(-14, 13, 3.0, 3.2, 5.5),
    box(14, -13, 3.0, 3.2, 5.5),
  ],
  laboratory: [
    box(8, 8, 2.6, 5.8, 2.6),
    box(-8, 8, 2.6, 5.8, 2.6),
    box(8, -8, 2.6, 5.8, 2.6),
    box(-8, -8, 2.6, 5.8, 2.6),
    box(0, 15, 6.0, 2.6, 2.0),
    box(0, -15, 6.0, 2.6, 2.0),
    box(15, 0, 2.0, 2.6, 6.0),
    box(-15, 0, 2.0, 2.6, 6.0),
  ],
  outdoor_arena: [
    box(12, 5, 3.8, 3.4, 3.8),
    box(-12, -5, 3.8, 3.4, 3.8),
    box(-6, 14, 4.5, 4.0, 3.5),
    box(6, -14, 4.5, 4.0, 3.5),
    box(16, -12, 4.0, 5.5, 4.0),
    box(-16, 12, 4.0, 5.5, 4.0),
  ],
};

function box(x: number, z: number, w: number, h: number, d: number): ObstacleBox {
  return {
    minX: x - w / 2,
    maxX: x + w / 2,
    maxY: h,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  };
}

interface RoomPlayer {
  id: string;
  token: string;
  callsign: string;
  team: TeamId;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  disconnectedAt: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  health: number;
  maxHealth: number;
  armor: number;
  kills: number;
  deaths: number;
  score: number;
  weaponId: WeaponId;
  tracerColor: TracerColorId;
  alive: boolean;
  respawnIn: number;
  lastShotAt: number;
  ws: WebSocket | null;
}

interface Room {
  roomId: string;
  code: string | null;
  mode: 'ffa' | 'tdm';
  isPrivate: boolean;
  mapId: MapId;
  phase: 'lobby' | 'countdown' | 'playing' | 'ended';
  countdownRemaining: number;
  matchRemaining: number;
  maxPlayers: number;
  redScore: number;
  blueScore: number;
  winnerText: string | null;
  players: Map<string, RoomPlayer>;
  killFeedSeq: number;
  endedAt: number;
}

interface LeaderboardRecord {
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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEADERBOARD_FILE = path.resolve(DATA_DIR, 'leaderboard.json');

function ensureLeaderboardFile(): LeaderboardRecord[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(LEADERBOARD_FILE)) {
      fs.writeFileSync(LEADERBOARD_FILE, '[]', 'utf8');
      return [];
    }
    const raw = fs.readFileSync(LEADERBOARD_FILE, 'utf8');
    const parsed = JSON.parse(raw) as LeaderboardRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let leaderboard: LeaderboardRecord[] = ensureLeaderboardFile();

function saveLeaderboard(): void {
  try {
    if (!LEADERBOARD_FILE.startsWith(DATA_DIR + path.sep)) return;
    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboard.slice(0, 100), null, 2), 'utf8');
  } catch {
    // Ignore write failure in read-only runtimes
  }
}

function recordOnlineMatchResults(room: Room): void {
  const redWon = room.redScore > room.blueScore;
  const blueWon = room.blueScore > room.redScore;
  const topFfa = [...room.players.values()].sort((a, b) => b.score - a.score)[0];

  for (const p of room.players.values()) {
    if (p.score <= 0 && p.kills === 0) continue;
    const isWin =
      room.mode === 'ffa'
        ? topFfa?.id === p.id && p.score > 0
        : (p.team === 'red' && redWon) || (p.team === 'blue' && blueWon);

    const xpEarned = p.kills * 45 + (isWin ? 150 : 40);
    const existing = leaderboard.find(
      (entry) => entry.name.toLowerCase() === p.callsign.toLowerCase() && entry.mode === room.mode,
    );
    if (existing) {
      existing.points = Math.max(existing.points, p.score);
      existing.xp += xpEarned;
      existing.wins += isWin ? 1 : 0;
      existing.mapId = room.mapId;
      existing.date = Date.now();
    } else {
      leaderboard.push({
        name: p.callsign,
        points: p.score,
        wave: 0,
        xp: xpEarned,
        wins: isWin ? 1 : 0,
        mode: room.mode,
        mapId: room.mapId,
        date: Date.now(),
        source: 'online',
      });
    }
  }
  leaderboard.sort((a, b) => b.points - a.points);
  leaderboard = leaderboard.slice(0, 100);
  saveLeaderboard();
}

function sanitizeCallsign(input: unknown): string {
  if (typeof input !== 'string') return 'Operative';
  const cleaned = input.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned || 'Operative';
}

function sanitizeMapId(input: unknown): MapId {
  if (typeof input === 'string' && VALID_MAPS.includes(input as MapId)) {
    return input as MapId;
  }
  return 'training';
}

function sanitizeWeaponId(input: unknown): WeaponId {
  if (typeof input === 'string' && input in SERVER_WEAPONS) {
    return input as WeaponId;
  }
  return 'arx_mk2';
}

function sanitizeTracer(input: unknown): TracerColorId {
  if (typeof input === 'string' && VALID_TRACERS.includes(input as TracerColorId)) {
    return input as TracerColorId;
  }
  return 'cyan';
}

const rooms = new Map<string, Room>();
const socketToIdentity = new Map<WebSocket, { playerId: string; roomId: string | null }>();
const tokenToPlayer = new Map<string, { playerId: string; roomId: string | null }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    const taken = [...rooms.values()].some((r) => r.code === code);
    if (!taken) return code;
  }
  return 'AR' + crypto.randomInt(10, 99);
}

function getSpawnPoint(mode: 'ffa' | 'tdm', team: TeamId, index: number): { x: number; y: number; z: number; yaw: number } {
  if (mode === 'tdm') {
    const zSign = team === 'red' ? 1 : -1;
    const laneX = [-9, 0, 9][index % 3];
    return {
      x: laneX,
      y: 1.7,
      z: zSign * 21,
      yaw: team === 'red' ? 0 : Math.PI,
    };
  }
  const spots = [
    { x: -19, z: -19, yaw: -Math.PI * 0.75 },
    { x: 19, z: 19, yaw: Math.PI * 0.25 },
    { x: -19, z: 19, yaw: -Math.PI * 0.25 },
    { x: 19, z: -19, yaw: Math.PI * 0.75 },
    { x: 0, z: 22, yaw: 0 },
    { x: 0, z: -22, yaw: Math.PI },
  ];
  const s = spots[index % spots.length];
  return { x: s.x, y: 1.7, z: s.z, yaw: s.yaw };
}

function serializeRoom(room: Room) {
  return {
    roomId: room.roomId,
    code: room.code,
    mode: room.mode,
    isPrivate: room.isPrivate,
    mapId: room.mapId,
    phase: room.phase,
    countdownRemaining: Math.max(0, Number(room.countdownRemaining.toFixed(1))),
    matchRemaining: Math.max(0, Number(room.matchRemaining.toFixed(1))),
    maxPlayers: room.maxPlayers,
    redScore: room.redScore,
    blueScore: room.blueScore,
    winnerText: room.winnerText,
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      callsign: p.callsign,
      team: p.team,
      ready: p.ready,
      isHost: p.isHost,
      connected: p.connected,
      x: Number(p.x.toFixed(3)),
      y: Number(p.y.toFixed(3)),
      z: Number(p.z.toFixed(3)),
      yaw: Number(p.yaw.toFixed(4)),
      pitch: Number(p.pitch.toFixed(4)),
      health: Math.round(p.health),
      maxHealth: p.maxHealth,
      armor: Math.round(p.armor),
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
      weaponId: p.weaponId,
      tracerColor: p.tracerColor,
      alive: p.alive,
      respawnIn: Math.max(0, Number(p.respawnIn.toFixed(1))),
    })),
  };
}

function sendJson(ws: WebSocket | null, payload: unknown): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function broadcastRoom(room: Room, payload: unknown): void {
  const encoded = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (p.ws && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(encoded);
    }
  }
}

function assignTeamForJoin(room: Room): TeamId {
  if (room.mode === 'ffa') return 'none';
  let redCount = 0;
  let blueCount = 0;
  for (const p of room.players.values()) {
    if (p.team === 'red') redCount++;
    else if (p.team === 'blue') blueCount++;
  }
  return redCount <= blueCount ? 'red' : 'blue';
}

function leaveCurrentRoom(playerId: string): void {
  for (const [roomId, room] of rooms.entries()) {
    const player = room.players.get(playerId);
    if (!player) continue;

    room.players.delete(playerId);
    const tok = tokenToPlayer.get(player.token);
    if (tok) tok.roomId = null;

    if (room.players.size === 0) {
      rooms.delete(roomId);
      return;
    }

    if (player.isHost) {
      const nextHost = room.players.values().next().value as RoomPlayer | undefined;
      if (nextHost) nextHost.isHost = true;
    }
    broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
    return;
  }
}

function beginMatchCountdown(room: Room): void {
  room.phase = 'countdown';
  room.countdownRemaining = 4;
  room.winnerText = null;
  room.redScore = 0;
  room.blueScore = 0;
  let idx = 0;
  for (const p of room.players.values()) {
    if (room.mode === 'tdm' && p.team === 'none') {
      p.team = assignTeamForJoin(room);
    } else if (room.mode === 'ffa') {
      p.team = 'none';
    }
    const spawn = getSpawnPoint(room.mode, p.team, idx++);
    p.x = spawn.x;
    p.y = spawn.y;
    p.z = spawn.z;
    p.yaw = spawn.yaw;
    p.pitch = 0;
    p.health = 100;
    p.maxHealth = 100;
    p.armor = 50;
    p.kills = 0;
    p.deaths = 0;
    p.score = 0;
    p.alive = true;
    p.respawnIn = 0;
  }
  broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
}

function rayHitsObstacleDistance(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  obstacles: ObstacleBox[],
): number {
  let closest = maxDist;
  for (const b of obstacles) {
    // Slab intersection for AABB (minY = 0)
    let tmin = 0;
    let tmax = closest;

    const axes: Array<[number, number, number, number]> = [
      [ox, dx, b.minX, b.maxX],
      [oy, dy, 0, b.maxY],
      [oz, dz, b.minZ, b.maxZ],
    ];
    let hit = true;
    for (const [o, d, minB, maxB] of axes) {
      if (Math.abs(d) < 1e-6) {
        if (o < minB || o > maxB) {
          hit = false;
          break;
        }
      } else {
        let t1 = (minB - o) / d;
        let t2 = (maxB - o) / d;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) {
          hit = false;
          break;
        }
      }
    }
    if (hit && tmin >= 0 && tmin < closest) {
      closest = tmin;
    }
  }
  return closest;
}

function raySphereDistance(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const fz = oz - cz;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  const c = fx * fx + fy * fy + fz * fz - radius * radius;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t1 = (-b - sqrtD) / 2;
  const t2 = (-b + sqrtD) / 2;
  if (t1 >= 0) return t1;
  if (t2 >= 0) return t2;
  return null;
}

function applyDamageToPlayer(
  room: Room,
  attacker: RoomPlayer,
  victim: RoomPlayer,
  damage: number,
  weaponName: string,
): void {
  if (!victim.alive || room.phase !== 'playing') return;

  let rem = damage;
  if (victim.armor > 0) {
    const absorbed = Math.min(victim.armor, rem * 0.6);
    victim.armor -= absorbed;
    rem -= absorbed;
  }
  victim.health -= rem;

  if (victim.health <= 0) {
    victim.health = 0;
    victim.alive = false;
    victim.respawnIn = 3.0;
    victim.deaths += 1;

    if (attacker.id !== victim.id) {
      attacker.kills += 1;
      attacker.score += 100;
      if (room.mode === 'tdm') {
        if (attacker.team === 'red') room.redScore += 1;
        else if (attacker.team === 'blue') room.blueScore += 1;
      }
    }

    room.killFeedSeq += 1;
    broadcastRoom(room, {
      type: 'kill_feed',
      item: {
        id: room.killFeedSeq,
        killer: attacker.callsign,
        victim: victim.callsign,
        weaponName,
        team: attacker.team,
        timestamp: Date.now(),
      },
    });

    // Check score win thresholds
    if (room.mode === 'ffa' && attacker.kills >= 20) {
      finishMatch(room, `${attacker.callsign} Wins (${attacker.kills} Eliminations)`);
    } else if (room.mode === 'tdm' && (room.redScore >= 30 || room.blueScore >= 30)) {
      finishMatch(
        room,
        room.redScore >= 30 ? 'Red Squad Wins' : 'Blue Squad Wins',
      );
    }
  }
}

function finishMatch(room: Room, winnerText: string): void {
  if (room.phase === 'ended') return;
  room.phase = 'ended';
  room.winnerText = winnerText;
  room.endedAt = Date.now();
  recordOnlineMatchResults(room);
  broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    let playersOnline = 0;
    for (const r of rooms.values()) {
      for (const p of r.players.values()) {
        if (p.connected) playersOnline++;
      }
    }
    res.json({ ok: true, rooms: rooms.size, playersOnline });
  });

  app.get('/api/rooms', (_req, res) => {
    const publicRooms = [...rooms.values()]
      .filter((r) => !r.isPrivate && r.phase !== 'ended')
      .map((r) => ({
        roomId: r.roomId,
        mode: r.mode,
        mapId: r.mapId,
        phase: r.phase,
        playerCount: r.players.size,
        maxPlayers: r.maxPlayers,
      }));
    res.json({ rooms: publicRooms });
  });

  app.get('/api/leaderboard', (req, res) => {
    const modeFilter = typeof req.query.mode === 'string' ? req.query.mode : 'all';
    const sortBy = typeof req.query.sort === 'string' ? req.query.sort : 'points';
    let list = leaderboard.slice();
    if (modeFilter === 'ffa' || modeFilter === 'tdm') {
      list = list.filter((e) => e.mode === modeFilter);
    }
    list.sort((a, b) => {
      if (sortBy === 'wins') return b.wins - a.wins || b.points - a.points;
      if (sortBy === 'xp') return b.xp - a.xp || b.points - a.points;
      return b.points - a.points;
    });
    res.json({ entries: list.slice(0, 25) });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let playerId: string = crypto.randomUUID();
    let playerToken: string = crypto.randomUUID();
    socketToIdentity.set(ws, { playerId, roomId: null });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'hello') {
        const requestedToken = typeof msg.playerToken === 'string' ? msg.playerToken : '';
        const existing = requestedToken ? tokenToPlayer.get(requestedToken) : undefined;
        if (existing) {
          playerId = existing.playerId;
          playerToken = requestedToken;
          socketToIdentity.set(ws, { playerId, roomId: existing.roomId });
          if (existing.roomId) {
            const room = rooms.get(existing.roomId);
            const rp = room?.players.get(playerId);
            if (room && rp) {
              rp.ws = ws;
              rp.connected = true;
              rp.disconnectedAt = 0;
              sendJson(ws, { type: 'welcome', playerId, playerToken });
              broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
              return;
            }
          }
        }
        tokenToPlayer.set(playerToken, { playerId, roomId: null });
        sendJson(ws, { type: 'welcome', playerId, playerToken });
        return;
      }

      if (type === 'join_matchmaking') {
        leaveCurrentRoom(playerId);
        const mode = msg.mode === 'tdm' ? 'tdm' : 'ffa';
        const maxPlayers = mode === 'tdm' ? 6 : 4;
        const callsign = sanitizeCallsign(msg.callsign);
        const weaponId = sanitizeWeaponId(msg.weaponId);
        const tracerColor = sanitizeTracer(msg.tracerColor);

        let targetRoom = [...rooms.values()].find(
          (r) =>
            !r.isPrivate &&
            r.mode === mode &&
            r.phase !== 'ended' &&
            r.players.size < r.maxPlayers,
        );

        if (!targetRoom) {
          const roomId = crypto.randomUUID().slice(0, 8);
          targetRoom = {
            roomId,
            code: null,
            mode,
            isPrivate: false,
            mapId: sanitizeMapId(msg.mapId),
            phase: 'lobby',
            countdownRemaining: 0,
            matchRemaining: mode === 'tdm' ? 240 : 180,
            maxPlayers,
            redScore: 0,
            blueScore: 0,
            winnerText: null,
            players: new Map(),
            killFeedSeq: 0,
            endedAt: 0,
          };
          rooms.set(roomId, targetRoom);
        }

        const team = assignTeamForJoin(targetRoom);
        const spawn = getSpawnPoint(mode, team, targetRoom.players.size);
        const player: RoomPlayer = {
          id: playerId,
          token: playerToken,
          callsign,
          team,
          ready: false,
          isHost: targetRoom.players.size === 0,
          connected: true,
          disconnectedAt: 0,
          x: spawn.x,
          y: spawn.y,
          z: spawn.z,
          yaw: spawn.yaw,
          pitch: 0,
          health: 100,
          maxHealth: 100,
          armor: 50,
          kills: 0,
          deaths: 0,
          score: 0,
          weaponId,
          tracerColor,
          alive: true,
          respawnIn: 0,
          lastShotAt: 0,
          ws,
        };
        targetRoom.players.set(playerId, player);
        socketToIdentity.set(ws, { playerId, roomId: targetRoom.roomId });
        tokenToPlayer.set(playerToken, { playerId, roomId: targetRoom.roomId });
        broadcastRoom(targetRoom, { type: 'room_state', room: serializeRoom(targetRoom) });
        return;
      }

      if (type === 'create_private') {
        leaveCurrentRoom(playerId);
        const mode = msg.mode === 'tdm' ? 'tdm' : 'ffa';
        const roomId = crypto.randomUUID().slice(0, 8);
        const code = generateRoomCode();
        const mapId = sanitizeMapId(msg.mapId);
        const room: Room = {
          roomId,
          code,
          mode,
          isPrivate: true,
          mapId,
          phase: 'lobby',
          countdownRemaining: 0,
          matchRemaining: mode === 'tdm' ? 240 : 180,
          maxPlayers: mode === 'tdm' ? 6 : 4,
          redScore: 0,
          blueScore: 0,
          winnerText: null,
          players: new Map(),
          killFeedSeq: 0,
          endedAt: 0,
        };
        const team: TeamId = mode === 'tdm' ? 'red' : 'none';
        const spawn = getSpawnPoint(mode, team, 0);
        room.players.set(playerId, {
          id: playerId,
          token: playerToken,
          callsign: sanitizeCallsign(msg.callsign),
          team,
          ready: true,
          isHost: true,
          connected: true,
          disconnectedAt: 0,
          x: spawn.x,
          y: spawn.y,
          z: spawn.z,
          yaw: spawn.yaw,
          pitch: 0,
          health: 100,
          maxHealth: 100,
          armor: 50,
          kills: 0,
          deaths: 0,
          score: 0,
          weaponId: sanitizeWeaponId(msg.weaponId),
          tracerColor: sanitizeTracer(msg.tracerColor),
          alive: true,
          respawnIn: 0,
          lastShotAt: 0,
          ws,
        });
        rooms.set(roomId, room);
        socketToIdentity.set(ws, { playerId, roomId });
        tokenToPlayer.set(playerToken, { playerId, roomId });
        sendJson(ws, { type: 'room_state', room: serializeRoom(room) });
        return;
      }

      if (type === 'join_code') {
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!/^[A-Z0-9]{4}$/.test(code)) {
          sendJson(ws, { type: 'error', message: 'Enter a valid 4-character room code.' });
          return;
        }
        const targetRoom = [...rooms.values()].find((r) => r.code === code);
        if (!targetRoom) {
          sendJson(ws, { type: 'error', message: `Room "${code}" not found.` });
          return;
        }
        if (targetRoom.players.size >= targetRoom.maxPlayers && !targetRoom.players.has(playerId)) {
          sendJson(ws, { type: 'error', message: 'Room is currently full.' });
          return;
        }
        leaveCurrentRoom(playerId);
        const team = assignTeamForJoin(targetRoom);
        const spawn = getSpawnPoint(targetRoom.mode, team, targetRoom.players.size);
        targetRoom.players.set(playerId, {
          id: playerId,
          token: playerToken,
          callsign: sanitizeCallsign(msg.callsign),
          team,
          ready: false,
          isHost: targetRoom.players.size === 0,
          connected: true,
          disconnectedAt: 0,
          x: spawn.x,
          y: spawn.y,
          z: spawn.z,
          yaw: spawn.yaw,
          pitch: 0,
          health: 100,
          maxHealth: 100,
          armor: 50,
          kills: 0,
          deaths: 0,
          score: 0,
          weaponId: sanitizeWeaponId(msg.weaponId),
          tracerColor: sanitizeTracer(msg.tracerColor),
          alive: true,
          respawnIn: 0,
          lastShotAt: 0,
          ws,
        });
        socketToIdentity.set(ws, { playerId, roomId: targetRoom.roomId });
        tokenToPlayer.set(playerToken, { playerId, roomId: targetRoom.roomId });
        broadcastRoom(targetRoom, { type: 'room_state', room: serializeRoom(targetRoom) });
        return;
      }

      if (type === 'leave_room') {
        leaveCurrentRoom(playerId);
        socketToIdentity.set(ws, { playerId, roomId: null });
        sendJson(ws, { type: 'left_room' });
        return;
      }

      const idInfo = socketToIdentity.get(ws);
      const room = idInfo?.roomId ? rooms.get(idInfo.roomId) : undefined;
      if (!room) return;
      const actor = room.players.get(playerId);
      if (!actor) return;

      if (type === 'set_ready') {
        actor.ready = Boolean(msg.ready);
        broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
        if (!room.isPrivate && room.phase === 'lobby' && room.players.size >= 2) {
          const allReady = [...room.players.values()].every((p) => p.ready);
          if (allReady) {
            beginMatchCountdown(room);
          }
        }
        return;
      }

      if (type === 'set_team') {
        if (room.mode !== 'tdm' || room.phase !== 'lobby') return;
        const targetId = typeof msg.targetPlayerId === 'string' && actor.isHost
          ? msg.targetPlayerId
          : playerId;
        const target = room.players.get(targetId);
        if (!target) return;
        const desired = msg.team === 'red' ? 'red' : msg.team === 'blue' ? 'blue' : null;
        if (!desired) return;
        const count = [...room.players.values()].filter((p) => p.team === desired).length;
        if (count >= 3 && target.team !== desired) {
          sendJson(ws, { type: 'error', message: `${desired.toUpperCase()} team is full (3/3).` });
          return;
        }
        target.team = desired;
        broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
        return;
      }

      if (type === 'update_room_config') {
        if (!actor.isHost || room.phase !== 'lobby') return;
        if (msg.mode === 'ffa' || msg.mode === 'tdm') {
          room.mode = msg.mode;
          room.maxPlayers = msg.mode === 'tdm' ? 6 : 4;
          room.matchRemaining = msg.mode === 'tdm' ? 240 : 180;
          for (const p of room.players.values()) {
            p.team = msg.mode === 'tdm' ? assignTeamForJoin(room) : 'none';
          }
        }
        if (typeof msg.mapId === 'string') {
          room.mapId = sanitizeMapId(msg.mapId);
        }
        broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
        return;
      }

      if (type === 'start_match') {
        if (!actor.isHost || (room.phase !== 'lobby' && room.phase !== 'ended')) return;
        if (room.players.size < 2) {
          sendJson(ws, { type: 'error', message: 'Need at least 2 connected players to start a match.' });
          return;
        }
        beginMatchCountdown(room);
        return;
      }

      if (type === 'player_state') {
        if (room.phase !== 'playing' && room.phase !== 'countdown') return;
        if (actor.alive && typeof msg.x === 'number' && typeof msg.z === 'number') {
          actor.x = Math.max(-27, Math.min(27, msg.x));
          actor.y = typeof msg.y === 'number' ? Math.max(0.8, Math.min(4.5, msg.y)) : 1.7;
          actor.z = Math.max(-27, Math.min(27, msg.z));
        }
        if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) actor.yaw = msg.yaw;
        if (typeof msg.pitch === 'number' && Number.isFinite(msg.pitch)) actor.pitch = msg.pitch;
        if (msg.weaponId) actor.weaponId = sanitizeWeaponId(msg.weaponId);
        if (msg.tracerColor) actor.tracerColor = sanitizeTracer(msg.tracerColor);
        return;
      }

      if (type === 'player_shot') {
        if (room.phase !== 'playing' || !actor.alive) return;
        const weaponId = sanitizeWeaponId(msg.weaponId);
        const spec = SERVER_WEAPONS[weaponId];
        const now = Date.now();
        const minIntervalMs = (1000 / spec.fireRate) * 0.72;
        if (now - actor.lastShotAt < minIntervalMs) return;
        actor.lastShotAt = now;

        const ox = typeof msg.originX === 'number' ? msg.originX : actor.x;
        const oy = typeof msg.originY === 'number' ? msg.originY : actor.y;
        const oz = typeof msg.originZ === 'number' ? msg.originZ : actor.z;
        let dx = typeof msg.dirX === 'number' ? msg.dirX : 0;
        let dy = typeof msg.dirY === 'number' ? msg.dirY : 0;
        let dz = typeof msg.dirZ === 'number' ? msg.dirZ : -1;
        const len = Math.hypot(dx, dy, dz) || 1;
        dx /= len;
        dy /= len;
        dz /= len;

        const obstacles = MAP_OBSTACLES[room.mapId];
        const tracerColor = sanitizeTracer(msg.tracerColor);
        let maxImpactDist = rayHitsObstacleDistance(ox, oy, oz, dx, dy, dz, spec.range, obstacles);
        let directHitId: string | null = null;

        for (let pIdx = 0; pIdx < spec.pellets; pIdx++) {
          const jx = spec.pellets > 1 ? (Math.random() - 0.5) * spec.spread : 0;
          const jy = spec.pellets > 1 ? (Math.random() - 0.5) * spec.spread : 0;
          const jz = spec.pellets > 1 ? (Math.random() - 0.5) * spec.spread : 0;
          const rdx = dx + jx;
          const rdy = dy + jy;
          const rdz = dz + jz;
          const rLen = Math.hypot(rdx, rdy, rdz) || 1;
          const ndx = rdx / rLen;
          const ndy = rdy / rLen;
          const ndz = rdz / rLen;

          const wallDist = rayHitsObstacleDistance(ox, oy, oz, ndx, ndy, ndz, spec.range, obstacles);
          let bestVictim: RoomPlayer | null = null;
          let bestT = wallDist;

          for (const target of room.players.values()) {
            if (target.id === actor.id || !target.alive) continue;
            if (room.mode === 'tdm' && target.team === actor.team) continue;

            const t = raySphereDistance(
              ox,
              oy,
              oz,
              ndx,
              ndy,
              ndz,
              target.x,
              target.y - 0.35,
              target.z,
              0.92,
            );
            if (t !== null && t < bestT) {
              bestT = t;
              bestVictim = target;
            }
          }

          if (bestVictim) {
            directHitId = bestVictim.id;
            maxImpactDist = Math.min(maxImpactDist, bestT);
            applyDamageToPlayer(room, actor, bestVictim, spec.damage, spec.name);
          }
        }

        if (spec.splashRadius > 0) {
          const ix = ox + dx * maxImpactDist;
          const iy = oy + dy * maxImpactDist;
          const iz = oz + dz * maxImpactDist;
          for (const target of room.players.values()) {
            if (!target.alive || target.id === directHitId) continue;
            if (room.mode === 'tdm' && target.team === actor.team && target.id !== actor.id) continue;
            const d = Math.hypot(target.x - ix, target.y - iy, target.z - iz);
            if (d <= spec.splashRadius) {
              const falloff = 1 - d / spec.splashRadius;
              applyDamageToPlayer(room, actor, target, spec.damage * 0.7 * falloff, spec.name);
            }
          }
        }

        broadcastRoom(room, {
          type: 'shot_event',
          shooterId: actor.id,
          weaponId,
          tracerColor,
          origin: [ox, oy, oz],
          end: [ox + dx * maxImpactDist, oy + dy * maxImpactDist, oz + dz * maxImpactDist],
          hitPlayerId: directHitId,
        });
      }
    });

    ws.on('close', () => {
      const idInfo = socketToIdentity.get(ws);
      socketToIdentity.delete(ws);
      if (!idInfo || !idInfo.roomId) return;
      const room = rooms.get(idInfo.roomId);
      if (!room) return;
      const rp = room.players.get(idInfo.playerId);
      if (!rp) return;

      if (room.phase === 'lobby' || room.phase === 'ended') {
        leaveCurrentRoom(idInfo.playerId);
      } else {
        rp.connected = false;
        rp.disconnectedAt = Date.now();
        rp.ws = null;
        broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      }
    });
  });

  // 20Hz authoritative match tick
  setInterval(() => {
    const dt = 0.05;
    const now = Date.now();

    for (const [roomId, room] of rooms.entries()) {
      // Purge disconnected players after 20s grace period
      for (const [pid, p] of room.players.entries()) {
        if (!p.connected && p.disconnectedAt > 0 && now - p.disconnectedAt > 20_000) {
          room.players.delete(pid);
          if (p.isHost && room.players.size > 0) {
            const nextHost = room.players.values().next().value as RoomPlayer | undefined;
            if (nextHost) nextHost.isHost = true;
          }
        }
      }

      if (room.players.size === 0) {
        rooms.delete(roomId);
        continue;
      }

      if (room.phase === 'countdown') {
        room.countdownRemaining -= dt;
        if (room.countdownRemaining <= 0) {
          room.phase = 'playing';
          room.matchRemaining = room.mode === 'tdm' ? 240 : 180;
        }
        broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
      } else if (room.phase === 'playing') {
        room.matchRemaining -= dt;
        let idx = 0;
        for (const p of room.players.values()) {
          if (!p.alive) {
            p.respawnIn -= dt;
            if (p.respawnIn <= 0) {
              const spawn = getSpawnPoint(room.mode, p.team, idx);
              p.x = spawn.x;
              p.y = spawn.y;
              p.z = spawn.z;
              p.yaw = spawn.yaw;
              p.pitch = 0;
              p.health = 100;
              p.armor = 50;
              p.alive = true;
              p.respawnIn = 0;
            }
          }
          idx++;
        }

        if (room.matchRemaining <= 0) {
          if (room.mode === 'tdm') {
            const winner =
              room.redScore > room.blueScore
                ? 'Red Squad Wins'
                : room.blueScore > room.redScore
                  ? 'Blue Squad Wins'
                  : 'Draw Match';
            finishMatch(room, winner);
          } else {
            const leader = [...room.players.values()].sort((a, b) => b.score - a.score)[0];
            finishMatch(
              room,
              leader ? `${leader.callsign} Wins` : 'Match Complete',
            );
          }
        } else {
          broadcastRoom(room, { type: 'room_state', room: serializeRoom(room) });
        }
      }
    }
  }, 50);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`ShootAR server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
