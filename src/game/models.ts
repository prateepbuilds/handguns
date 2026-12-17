import * as THREE from 'three';
import { MAPS } from './maps';
import type {
  BossClass,
  EnemyClass,
  GraphicsQuality,
  MapId,
  PickupKind,
  TeamId,
  WeaponCustomization,
  WeaponId,
} from './types';
import { TRACER_COLORS, WEAPON_SKINS } from './weapons';

export interface ObstacleBounds {
  minX: number;
  maxX: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

function createMapFloorTexture(
  primaryHex: number,
  gridHex: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(primaryHex);
  const lineColor = new THREE.Color(gridHex);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);

  const r = Math.round(lineColor.r * 255);
  const g = Math.round(lineColor.g * 255);
  const b = Math.round(lineColor.b * 255);

  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.16)`;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.42)`;
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 512, 512);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(34, 34);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function buildMapEnvironment(
  scene: THREE.Scene,
  mapId: MapId,
  maxAnisotropy: number,
  quality: GraphicsQuality,
): {
  group: THREE.Group;
  horizonRing: THREE.Mesh;
  stars: THREE.Points;
  obstacles: ObstacleBounds[];
} {
  const def = MAPS[mapId];
  const group = new THREE.Group();

  const floorTex = createMapFloorTexture(
    def.floorPrimaryHex,
    def.floorGridHex,
    maxAnisotropy,
  );
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.85,
    metalness: 0.18,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(140, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = quality !== 'low';
  group.add(floor);

  const centerRing = new THREE.Mesh(
    new THREE.RingGeometry(8.8, 9.1, 64),
    new THREE.MeshBasicMaterial({
      color: def.accentHex,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    }),
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.02;
  group.add(centerRing);

  const horizonRing = new THREE.Mesh(
    new THREE.TorusGeometry(30, 0.12, 8, 96),
    new THREE.MeshStandardMaterial({
      color: def.coverHex,
      emissive: def.accentHex,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.8,
    }),
  );
  horizonRing.rotation.x = Math.PI / 2;
  horizonRing.position.y = 0.15;
  group.add(horizonRing);

  // Perimeter beacons
  const pylonCount = quality === 'low' ? 18 : 32;
  const pylons = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.36, 4.0, 6),
    new THREE.MeshStandardMaterial({
      color: def.coverHex,
      emissive: def.accentHex,
      emissiveIntensity: 0.42,
      roughness: 0.45,
      metalness: 0.75,
    }),
    pylonCount,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pylonCount; i++) {
    const angle = (i / pylonCount) * Math.PI * 2;
    const hScale = 0.8 + (i % 3) * 0.22;
    dummy.position.set(
      Math.cos(angle) * 30.2,
      2.0 * hScale,
      Math.sin(angle) * 30.2,
    );
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    pylons.setMatrixAt(i, dummy.matrix);
  }
  pylons.instanceMatrix.needsUpdate = true;
  group.add(pylons);

  // Tactical Cover Obstacles
  const coverMat = new THREE.MeshStandardMaterial({
    color: def.coverHex,
    roughness: 0.58,
    metalness: 0.62,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    emissive: def.accentHex,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.75,
  });

  const obstacles: ObstacleBounds[] = [];
  for (const obs of def.obstacles) {
    const obsGroup = new THREE.Group();
    obsGroup.position.set(obs.x, 0, obs.z);

    if (obs.kind === 'tank') {
      const r = Math.min(obs.w, obs.d) * 0.48;
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 1.06, obs.h, 14),
        coverMat,
      );
      cyl.position.y = obs.h / 2;
      cyl.castShadow = quality !== 'low';
      cyl.receiveShadow = quality !== 'low';
      obsGroup.add(cyl);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.22, 14),
        trimMat,
      );
      band.position.y = Math.min(obs.h - 0.5, 2.2);
      obsGroup.add(band);
    } else if (obs.kind === 'rock') {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(Math.max(obs.w, obs.d) * 0.5, 0),
        coverMat,
      );
      rock.scale.set(
        obs.w / Math.max(obs.w, obs.d),
        obs.h / Math.max(obs.w, obs.d),
        obs.d / Math.max(obs.w, obs.d),
      );
      rock.position.y = obs.h * 0.45;
      rock.castShadow = quality !== 'low';
      rock.receiveShadow = quality !== 'low';
      obsGroup.add(rock);
    } else {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(obs.w, obs.h, obs.d),
        coverMat,
      );
      body.position.y = obs.h / 2;
      body.castShadow = quality !== 'low';
      body.receiveShadow = quality !== 'low';
      obsGroup.add(body);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(obs.w + 0.08, 0.14, obs.d + 0.08),
        trimMat,
      );
      strip.position.y = Math.min(obs.h - 0.35, 2.1);
      obsGroup.add(strip);
    }

    group.add(obsGroup);
    obstacles.push({
      minX: obs.x - obs.w / 2,
      maxX: obs.x + obs.w / 2,
      maxY: obs.h,
      minZ: obs.z - obs.d / 2,
      maxZ: obs.z + obs.d / 2,
    });
  }

  // Atmospheric starfield
  const starCount = quality === 'low' ? 180 : quality === 'medium' ? 320 : 480;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 55 + Math.random() * 45;
    const theta = Math.random() * Math.PI * 0.46;
    const phi = Math.random() * Math.PI * 2;
    starPositions[i * 3] = r * Math.sin(theta) * Math.cos(phi);
    starPositions[i * 3 + 1] = r * Math.cos(theta) + 4;
    starPositions[i * 3 + 2] = r * Math.sin(theta) * Math.sin(phi);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: def.accentHex,
      size: 0.34,
      transparent: true,
      opacity: 0.65,
      sizeAttenuation: true,
    }),
  );
  group.add(stars);

  scene.add(group);
  return { group, horizonRing, stars, obstacles };
}

export interface EnemyModelRig {
  group: THREE.Group;
  muzzle?: THREE.Object3D;
  rotorRing?: THREE.Object3D;
  shieldMesh?: THREE.Object3D;
}

export function createEnemyModel(enemyClass: EnemyClass): EnemyModelRig {
  const group = new THREE.Group();
  const darkHull = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.46,
    metalness: 0.84,
  });

  if (enemyClass === 'crasher') {
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.5,
      roughness: 0.2,
      metalness: 0.86,
    });
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      darkHull,
    );
    core.scale.set(1.1, 0.75, 1.35);
    group.add(core);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xef4444,
        emissiveIntensity: 2.2,
      }),
    );
    eye.position.set(0, 0, 0.88);
    group.add(eye);
    const bladeGeo = new THREE.BoxGeometry(0.22, 0.14, 1.4);
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.set(side * 0.92, 0, 0.3);
      blade.rotation.y = side * -0.28;
      group.add(blade);
    }
    return { group };
  }

  if (enemyClass === 'barrage') {
    const amber = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.8,
    });
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.8, 0.65, 8),
      darkHull,
    );
    group.add(body);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      amber,
    );
    dome.position.y = 0.3;
    group.add(dome);
    const rotorRing = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const pod = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.06, 8, 14),
        amber,
      );
      pod.rotation.x = Math.PI / 2;
      pod.position.set(Math.cos(ang) * 1.25, 0.08, Math.sin(ang) * 1.25);
      rotorRing.add(pod);
    }
    group.add(rotorRing);
    for (const side of [-0.45, 0.45]) {
      const gun = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.85, 8),
        darkHull,
      );
      gun.rotation.x = Math.PI / 2;
      gun.position.set(side, -0.35, 0.42);
      group.add(gun);
    }
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, -0.35, 0.9);
    group.add(muzzle);
    return { group, muzzle, rotorRing };
  }

  if (enemyClass === 'warden') {
    const steel = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.88,
    });
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.55,
      roughness: 0.15,
      metalness: 0.2,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 1.4), steel);
    group.add(chassis);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 2.0,
      }),
    );
    core.position.set(0, 0.1, 0.7);
    group.add(core);
    const shieldMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 1.9, 6, 1, true, -0.8, 1.6),
      shieldMat,
    );
    shieldMesh.position.z = 0.35;
    group.add(shieldMesh);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, -0.2, 1.0);
    group.add(muzzle);
    return { group, muzzle, shieldMesh };
  }

  if (enemyClass === 'halo') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.9,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), goldMat);
    group.add(core);
    const rotorRing = new THREE.Group();
    const r1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.08, 8, 24),
      darkHull,
    );
    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.06, 8, 20),
      goldMat,
    );
    r2.rotation.x = Math.PI / 2;
    rotorRing.add(r1, r2);
    group.add(rotorRing);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, 0.8);
    group.add(muzzle);
    return { group, muzzle, rotorRing };
  }

  if (enemyClass === 'shade') {
    const cloakMat = new THREE.MeshStandardMaterial({
      color: 0x3b0764,
      emissive: 0x9333ea,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.72,
      roughness: 0.25,
      metalness: 0.6,
    });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.9, 5), cloakMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.14, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xe879f9 }),
    );
    visor.position.set(0, 0.12, 0.6);
    group.add(visor);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, 1.0);
    group.add(muzzle);
    return { group, muzzle };
  }

  if (enemyClass === 'hoarder') {
    const teal = new THREE.MeshStandardMaterial({
      color: 0x0d9488,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.7,
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.3), darkHull);
    group.add(hull);
    for (const side of [-0.9, 0.9]) {
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.9, 10),
        teal,
      );
      pod.position.set(side, 0, 0);
      group.add(pod);
    }
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.35, 0),
      new THREE.MeshBasicMaterial({ color: 0x5eead4 }),
    );
    beacon.position.y = 0.72;
    group.add(beacon);
    return { group };
  }

  if (enemyClass === 'vulture') {
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.3,
      roughness: 0.35,
      metalness: 0.85,
    });
    const fuselage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.42, 1.6, 8),
      darkHull,
    );
    fuselage.rotation.x = Math.PI / 2;
    group.add(fuselage);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 0.75), wingMat);
    wings.position.y = 0.1;
    group.add(wings);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, -0.2, 0.9);
    group.add(muzzle);
    return { group, muzzle };
  }

  if (enemyClass === 'camper') {
    const turretMat = new THREE.MeshStandardMaterial({
      color: 0xbe123c,
      emissive: 0x9f1239,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.85,
    });
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 1.05, 0.8, 6),
      darkHull,
    );
    group.add(base);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.6, 1.1), turretMat);
    head.position.y = 0.55;
    group.add(head);
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 1.6, 8),
      darkHull,
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.set(0, 0.55, 0.9);
    group.add(rail);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.55, 1.7);
    group.add(muzzle);
    return { group, muzzle };
  }

  if (enemyClass === 'cutlass') {
    const rose = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.8,
      roughness: 0.18,
      metalness: 0.88,
    });
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.0, 4), rose);
    dart.rotation.x = Math.PI / 2;
    group.add(dart);
    const fins = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.5), darkHull);
    fins.position.z = -0.3;
    group.add(fins);
    return { group };
  }

  if (enemyClass === 'boomer') {
    const bombMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.4,
    });
    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.82, 1), bombMat);
    group.add(sphere);
    const rotorRing = new THREE.Group();
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.07, 8, 20),
      darkHull,
    );
    const arc2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.07, 8, 20),
      darkHull,
    );
    arc2.rotation.y = Math.PI / 2;
    rotorRing.add(arc, arc2);
    group.add(rotorRing);
    return { group, rotorRing };
  }

  // Default: scout
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.8,
    roughness: 0.25,
    metalness: 0.8,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), darkHull);
  body.scale.set(1.2, 0.72, 1.2);
  group.add(body);
  const rotorRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.06, 8, 24),
    cyanMat,
  );
  rotorRing.rotation.x = Math.PI / 2;
  group.add(rotorRing);
  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
  );
  eye.position.set(0, 0, 0.65);
  group.add(eye);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.2, 0.75);
  group.add(muzzle);
  return { group, muzzle, rotorRing };
}

export function createBossModel(
  bossClass: BossClass,
  twinSide: 'alpha' | 'omega' = 'alpha',
): {
  group: THREE.Group;
  rotorRing: THREE.Object3D;
  muzzles: THREE.Object3D[];
} {
  const group = new THREE.Group();
  const muzzles: THREE.Object3D[] = [];
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.38,
    metalness: 0.88,
  });

  if (bossClass === 'hydra') {
    const crimsonCore = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    });
    const goldTrim = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.6,
      roughness: 0.25,
      metalness: 0.85,
    });

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 1.5, 1.6, 8),
      darkMetal,
    );
    group.add(core);

    const reactor = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.05, 1),
      crimsonCore,
    );
    reactor.position.set(0, 0.3, 1.2);
    group.add(reactor);

    const rotorRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.14, 10, 32),
      goldTrim,
    );
    rotorRing.rotation.x = Math.PI / 2;
    group.add(rotorRing);

    // 3 articulated Hydra heads
    const headOffsets = [
      { x: -2.2, y: 0.6, z: 0.8 },
      { x: 0, y: 1.45, z: 1.1 },
      { x: 2.2, y: 0.6, z: 0.8 },
    ];
    for (const off of headOffsets) {
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.85, 1.4),
        darkMetal,
      );
      head.position.set(off.x, off.y, off.z);
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 8),
        crimsonCore,
      );
      eye.position.set(0, 0, 0.72);
      head.add(eye);
      group.add(head);

      const m = new THREE.Object3D();
      m.position.set(off.x, off.y - 0.1, off.z + 0.9);
      group.add(m);
      muzzles.push(m);
    }

    return { group, rotorRing, muzzles };
  }

  // Twins boss
  const accentColor = twinSide === 'alpha' ? 0xf97316 : 0x38bdf8;
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.65,
  });

  const hull = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.45, 0),
    darkMetal,
  );
  hull.scale.set(1.25, 0.95, 1.3);
  group.add(hull);

  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 14, 12),
    accentMat,
  );
  eye.position.z = 1.2;
  group.add(eye);

  const rotorRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.1, 8, 28),
    accentMat,
  );
  rotorRing.rotation.x = Math.PI / 3;
  group.add(rotorRing);

  for (const side of [-1.45, 1.45]) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 1.4, 1.1),
      darkMetal,
    );
    wing.position.set(side, 0, 0.2);
    group.add(wing);
    const m = new THREE.Object3D();
    m.position.set(side, -0.1, 0.9);
    group.add(m);
    muzzles.push(m);
  }

  return { group, rotorRing, muzzles };
}

export function createPickupModel(kind: PickupKind): {
  group: THREE.Group;
  ring: THREE.Object3D;
} {
  const group = new THREE.Group();

  const palette: Record<PickupKind, { core: number; emissive: number }> = {
    health: { core: 0x10b981, emissive: 0x059669 },
    armor: { core: 0x06b6d4, emissive: 0x0284c7 },
    ammo: { core: 0xf59e0b, emissive: 0xd97706 },
    rapid_fire: { core: 0xc084fc, emissive: 0x9333ea },
    temp_shield: { core: 0x38bdf8, emissive: 0x0284c7 },
    smoke: { core: 0x94a3b8, emissive: 0x64748b },
    flash: { core: 0xfde047, emissive: 0xeab308 },
    cooldown: { core: 0x84cc16, emissive: 0x65a30d },
  };
  const colors = palette[kind];

  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.88,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: colors.core,
    emissive: colors.emissive,
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.2,
  });

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.4, 1),
    coreMat,
  );
  core.scale.set(0.85, 1.3, 0.85);
  group.add(core);

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 1.1, 14),
    glassMat,
  );
  glass.renderOrder = 2;
  group.add(glass);

  const capGeo = new THREE.CylinderGeometry(0.4, 0.55, 0.26, 12);
  const topCap = new THREE.Mesh(capGeo, capMat);
  topCap.position.y = 0.68;
  const botCap = new THREE.Mesh(capGeo, capMat);
  botCap.rotation.x = Math.PI;
  botCap.position.y = -0.68;
  group.add(topCap, botCap);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.055, 8, 24),
    coreMat,
  );
  ring.rotation.x = Math.PI / 3;
  group.add(ring);

  return { group, ring };
}

export function createPlayerAvatarModel(team: TeamId): {
  group: THREE.Group;
  head: THREE.Object3D;
  beacon: THREE.Mesh;
} {
  const group = new THREE.Group();
  const teamColor =
    team === 'red' ? 0xef4444 : team === 'blue' ? 0x3b82f6 : 0xf59e0b;

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.8,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    emissive: teamColor,
    emissiveIntensity: 1.25,
    roughness: 0.25,
    metalness: 0.6,
  });

  // Legs/lower rig
  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.85, 8),
    armorMat,
  );
  legs.position.y = 0.42;
  group.add(legs);

  // Armored chest
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.72, 0.44),
    armorMat,
  );
  torso.position.y = 1.18;
  group.add(torso);

  // Team chest strip
  const chestCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.26, 0.48),
    accentMat,
  );
  chestCore.position.y = 1.22;
  group.add(chestCore);

  // Head + visor
  const head = new THREE.Group();
  head.position.y = 1.72;
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 12, 10),
    armorMat,
  );
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.12, 0.22),
    accentMat,
  );
  visor.position.set(0, 0.02, -0.18);
  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.12, 0.72),
    armorMat,
  );
  gun.position.set(0.34, -0.35, -0.38);
  head.add(helmet, visor, gun);
  group.add(head);

  // Overhead team indicator diamond
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    accentMat,
  );
  beacon.position.y = 2.25;
  group.add(beacon);

  return { group, head, beacon };
}

export function createWeaponMesh(
  weaponId: WeaponId,
  custom: WeaponCustomization,
): THREE.Group {
  const group = new THREE.Group();
  const skin = WEAPON_SKINS[custom.skin];
  const tracer = TRACER_COLORS[custom.tracerColor];

  const primaryMat = new THREE.MeshStandardMaterial({
    color: skin.primaryHex,
    roughness: 0.42,
    metalness: 0.78,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentHex,
    emissive: skin.accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.85,
  });
  const tracerMat = new THREE.MeshStandardMaterial({
    color: tracer.hex,
    emissive: tracer.hex,
    emissiveIntensity: 2.0,
    roughness: 0.15,
    metalness: 0.1,
  });

  const isPistol = weaponId === 'viper' || weaponId === 'onyx';
  const isSniper = weaponId === 'condor';
  const isHeavy = weaponId === 'warthog' || weaponId === 'rpg90';
  const isShotgun = weaponId === 'scatterjaw';

  const bodyLen = isPistol ? 0.52 : isSniper ? 1.15 : isHeavy ? 1.05 : 0.85;
  const bodyH = isPistol ? 0.16 : isHeavy ? 0.26 : 0.2;
  const bodyW = isHeavy ? 0.18 : 0.12;

  const receiver = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW, bodyH, bodyLen),
    primaryMat,
  );
  group.add(receiver);

  // Barrel
  const barrelLen = isSniper ? 0.85 : isPistol ? 0.26 : isShotgun ? 0.55 : 0.48;
  const barrelR = weaponId === 'rpg90' ? 0.08 : isShotgun ? 0.045 : 0.028;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelR, barrelR * 1.15, barrelLen, 10),
    accentMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, bodyH * 0.18, -(bodyLen / 2 + barrelLen / 2 - 0.05));
  group.add(barrel);

  // Glowing muzzle ring / laser core
  const muzzleGlow = new THREE.Mesh(
    new THREE.TorusGeometry(barrelR * 1.35, 0.012, 8, 16),
    tracerMat,
  );
  muzzleGlow.position.set(0, bodyH * 0.18, -(bodyLen / 2 + barrelLen - 0.06));
  group.add(muzzleGlow);

  // Energy strip along side
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW + 0.012, 0.03, bodyLen * 0.72),
    tracerMat,
  );
  strip.position.y = bodyH * 0.1;
  group.add(strip);

  // Grip
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.8, 0.24, 0.11),
    primaryMat,
  );
  grip.position.set(0, -bodyH * 0.9, bodyLen * 0.22);
  grip.rotation.x = 0.24;
  group.add(grip);

  // Magazine / Extended Mag attachment
  const magH = custom.attachment === 'extended_mag' ? 0.3 : 0.19;
  const mag = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.72, magH, 0.1),
    accentMat,
  );
  mag.position.set(0, -bodyH * 0.75 - magH * 0.2, -0.05);
  mag.rotation.x = -0.15;
  group.add(mag);

  // Stabilizer or Overclock attachments
  if (custom.attachment === 'stabilizer') {
    const comp = new THREE.Mesh(
      new THREE.BoxGeometry(barrelR * 3.2, barrelR * 2.8, 0.14),
      primaryMat,
    );
    comp.position.set(0, bodyH * 0.18, -(bodyLen / 2 + barrelLen));
    group.add(comp);
  } else if (custom.attachment === 'overclock') {
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(bodyW * 0.85, 0.018, 8, 16),
      tracerMat,
    );
    coil.position.set(0, bodyH * 0.1, -bodyLen * 0.25);
    group.add(coil);
  }

  // Optic on top rail
  if (custom.optic === 'holo') {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.07, 0.12),
      accentMat,
    );
    frame.position.set(0, bodyH * 0.5 + 0.04, 0.02);
    group.add(frame);
  } else if (custom.optic === 'acog' || custom.optic === 'rail_scope') {
    const scopeLen = custom.optic === 'rail_scope' ? 0.34 : 0.2;
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, scopeLen, 12),
      primaryMat,
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, bodyH * 0.5 + 0.055, -0.02);
    group.add(scope);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.032, 12),
      tracerMat,
    );
    lens.position.set(0, bodyH * 0.5 + 0.055, -0.02 - scopeLen / 2 - 0.002);
    lens.rotation.y = Math.PI;
    group.add(lens);
  }

  return group;
}

export function createPortalModel(): {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
} {
  const group = new THREE.Group();
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.08, 8, 28),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.06, 8, 22),
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 20),
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  group.add(outerRing, innerRing, disc);
  return { group, outerRing, innerRing };
}
