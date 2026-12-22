import * as THREE from 'three';
import type { ComponentHotspots, EquipmentModelId } from '../../types';

export interface PartEntry {
  key: keyof ComponentHotspots;
  label: string;
  subsystem: string;
  meshes: THREE.Mesh[];
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  baseRoughness: number[];
  baseMetalness: number[];
}

export interface ExplodeTarget {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
}

export interface BuiltEquipment {
  root: THREE.Group;
  vibratingGroup: THREE.Group;
  spinners: { object: THREE.Object3D; axis: 'x' | 'y' | 'z'; ratio: number }[];
  explodeTargets: ExplodeTarget[];
  parts: PartEntry[];
  sensorRingMaterials: THREE.MeshStandardMaterial[];
  raycastTargets: THREE.Object3D[];
  dispose: () => void;
}

// Create procedural brushed metal CanvasTexture
function createBrushedTexture(baseHex: string, streakAlpha = 0.08): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const y = Math.random() * 256;
    const len = 40 + Math.random() * 190;
    const x = Math.random() * (256 - len);
    const bright = Math.random() > 0.5 ? 255 : 0;
    ctx.strokeStyle = `rgba(${bright},${bright},${bright},${(Math.random() * streakAlpha).toFixed(3)})`;
    ctx.lineWidth = Math.random() > 0.8 ? 1.5 : 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Create procedural industrial pressure gauge dial texture
function createGaugeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Arc zones
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(128, 128, 86, Math.PI * 0.75, Math.PI * 1.55);
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(128, 128, 86, Math.PI * 1.55, Math.PI * 1.9);
  ctx.stroke();

  ctx.strokeStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(128, 128, 86, Math.PI * 1.9, Math.PI * 2.25);
  ctx.stroke();

  // Tick marks
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * 0.75 + (i / 12) * Math.PI * 1.5;
    const x1 = 128 + Math.cos(a) * 72;
    const y1 = 128 + Math.sin(a) * 72;
    const x2 = 128 + Math.cos(a) * 98;
    const y2 = 128 + Math.sin(a) * 98;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BAR', 128, 178);

  // Needle
  const needleA = Math.PI * 1.38;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.cos(needleA) * 74, 128 + Math.sin(needleA) * 74);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Create procedural contact shadow radial texture
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  grad.addColorStop(0, 'rgba(3, 7, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 7, 18, 0.28)');
  grad.addColorStop(1, 'rgba(3, 7, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Create crisp technical calibration grid floor texture
export function createFloorGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111824';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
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

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 256) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

// Extrude a precision involute-style gear wheel
function createGearGeometry(teeth: number, outerR: number, innerR: number, holeR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.56;
    const a4 = a0 + step * 0.68;

    const p0x = Math.cos(a0) * innerR;
    const p0y = Math.sin(a0) * innerR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  shape.closePath();

  if (holeR > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.08,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

// Helper to add instanced hex bolts in a ring
function createBoltRing(
  count: number,
  radius: number,
  boltRadius: number,
  boltHeight: number,
  material: THREE.Material,
  axis: 'y' | 'x' | 'z' = 'y'
): THREE.InstancedMesh {
  const geo = new THREE.CylinderGeometry(boltRadius, boltRadius, boltHeight, 6);
  const mesh = new THREE.InstancedMesh(geo, material, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    if (axis === 'y') {
      dummy.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      dummy.rotation.set(0, a, 0);
    } else if (axis === 'x') {
      dummy.position.set(0, Math.cos(a) * radius, Math.sin(a) * radius);
      dummy.rotation.set(0, 0, Math.PI / 2);
    } else {
      dummy.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      dummy.rotation.set(Math.PI / 2, 0, 0);
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

function makePartTracker() {
  const map = new Map<keyof ComponentHotspots, PartEntry>();
  const raycastTargets: THREE.Object3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  function trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    geometries.push(g);
    return g;
  }

  function trackMat<T extends THREE.Material>(m: T): T {
    materials.push(m);
    return m;
  }

  function trackTex<T extends THREE.Texture>(t: T): T {
    textures.push(t);
    return t;
  }

  function register(
    mesh: THREE.Mesh,
    key: keyof ComponentHotspots,
    label: string,
    subsystem: string,
    castShadow = true,
    receiveShadow = true
  ) {
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.layers.enable(1);
    mesh.userData.partKey = key;
    mesh.userData.partLabel = label;
    raycastTargets.push(mesh);

    const mat = mesh.material as THREE.MeshStandardMaterial;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        key,
        label,
        subsystem,
        meshes: [],
        materials: [],
        baseColors: [],
        baseRoughness: [],
        baseMetalness: [],
      };
      map.set(key, entry);
    }
    entry.meshes.push(mesh);
    if (!entry.materials.includes(mat)) {
      entry.materials.push(mat);
      entry.baseColors.push(mat.color.clone());
      entry.baseRoughness.push(mat.roughness);
      entry.baseMetalness.push(mat.metalness);
    }
  }

  return { map, raycastTargets, trackGeo, trackMat, trackTex, register, geometries, materials, textures };
}

export function buildEquipmentModel(id: EquipmentModelId, maxAnisotropy: number): BuiltEquipment {
  if (id === 'centrifugal_pump') return buildCentrifugalPump(maxAnisotropy);
  if (id === 'helical_gearbox') return buildHelicalGearbox(maxAnisotropy);
  return buildCncSpindle(maxAnisotropy);
}

// ---------------------------------------------------------------------------
// 1. CNC MILLING SPINDLE (Vertical high-speed precision assembly)
// ---------------------------------------------------------------------------
function buildCncSpindle(maxAnisotropy: number): BuiltEquipment {
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const tracker = makePartTracker();
  const spinners: BuiltEquipment['spinners'] = [];
  const explodeTargets: ExplodeTarget[] = [];
  const sensorRingMaterials: THREE.MeshStandardMaterial[] = [];

  const brushedSteel = tracker.trackTex(createBrushedTexture('#b8c2cf', 0.1));
  brushedSteel.anisotropy = maxAnisotropy;
  const darkAnodized = tracker.trackTex(createBrushedTexture('#283444', 0.06));
  darkAnodized.anisotropy = maxAnisotropy;

  const matBase = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.35 }));
  const matFlange = tracker.trackMat(new THREE.MeshStandardMaterial({ map: brushedSteel, color: 0xd0d8e3, roughness: 0.24, metalness: 0.92 }));
  const matHousing = tracker.trackMat(new THREE.MeshStandardMaterial({ map: darkAnodized, color: 0x334155, roughness: 0.48, metalness: 0.65 }));
  const matFins = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.72 }));
  const matBearing = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.95 }));
  const matCopper = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.28, metalness: 0.88 }));
  const matTool = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.96 }));
  const matBolt = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.9 }));
  const matSensorBody = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 }));
  const matSensorRing = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.15, roughness: 0.25, metalness: 0.2 }));
  sensorRingMaterials.push(matSensorRing);
  const matAccentCobalt = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.55 }));

  const addExplode = (obj: THREE.Object3D, offset: THREE.Vector3) => {
    explodeTargets.push({ object: obj, basePos: obj.position.clone(), offset });
  };

  // Base plinth (grounded at y = 0)
  const baseGroup = new THREE.Group();
  const basePlate = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.18, 1.28, 0.22, 32)), matBase);
  basePlate.position.y = 0.11;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  baseGroup.add(basePlate);

  const fixtureCollar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.55, 0.12, 1.55)), matHousing);
  fixtureCollar.position.y = 0.24;
  tracker.register(fixtureCollar, 'housing', 'Stator Housing', 'Structural Mount');
  baseGroup.add(fixtureCollar);

  const baseBolts = createBoltRing(8, 1.04, 0.055, 0.09, matBolt, 'y');
  baseBolts.position.y = 0.24;
  baseGroup.add(baseBolts);

  // Corner mounting gussets
  const pillarGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.65, 16));
  const cornerOffsets = [
    [-0.62, -0.62],
    [0.62, -0.62],
    [-0.62, 0.62],
    [0.62, 0.62],
  ];
  cornerOffsets.forEach(([cx, cz]) => {
    const p = new THREE.Mesh(pillarGeo, matFlange);
    p.position.set(cx, 1.08, cz);
    p.castShadow = true;
    p.receiveShadow = true;
    baseGroup.add(p);
  });
  vibratingGroup.add(baseGroup);

  // Workpiece block on base to frame milling tool
  const workpiece = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.84, 0.24, 0.84)), matFlange);
  workpiece.position.y = 0.42;
  workpiece.castShadow = true;
  workpiece.receiveShadow = true;
  vibratingGroup.add(workpiece);

  // Lower rotating tool & collet assembly
  const toolGroup = new THREE.Group();
  toolGroup.position.set(0, 1.05, 0);
  const colletNut = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.24, 0.19, 0.22, 6)), matBearing);
  colletNut.position.y = 0.14;
  tracker.register(colletNut, 'coupling', 'Tool Collet & Chuck', 'Torque Coupling');
  toolGroup.add(colletNut);

  const shank = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 24)), matTool);
  shank.position.y = -0.08;
  tracker.register(shank, 'tool', 'Carbide End Mill', 'Cutting Tool Interface');
  toolGroup.add(shank);

  // Helical flutes (3 twisted tubes around shank)
  for (let i = 0; i < 3; i++) {
    const pts: THREE.Vector3[] = [];
    const baseAngle = (i / 3) * Math.PI * 2;
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const a = baseAngle + t * Math.PI * 1.4;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.09, -0.14 - t * 0.34, Math.sin(a) * 0.09));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const flute = new THREE.Mesh(tracker.trackGeo(new THREE.TubeGeometry(curve, 16, 0.028, 8, false)), matTool);
    tracker.register(flute, 'tool', 'Carbide End Mill', 'Cutting Tool Interface');
    toolGroup.add(flute);
  }
  const coreTip = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.068, 0.062, 0.36, 16)), matTool);
  coreTip.position.y = -0.32;
  tracker.register(coreTip, 'tool', 'Carbide End Mill', 'Cutting Tool Interface');
  toolGroup.add(coreTip);

  vibratingGroup.add(toolGroup);
  spinners.push({ object: toolGroup, axis: 'y', ratio: 1 });
  addExplode(toolGroup, new THREE.Vector3(0, -0.36, 0));

  // Main spindle bearing cartridge (front)
  const bearingGroup = new THREE.Group();
  bearingGroup.position.set(0, 1.42, 0);
  const lowerFlange = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.76, 0.76, 0.14, 32)), matFlange);
  tracker.register(lowerFlange, 'bearing', 'Angular-Contact Bearings', 'Front Spindle Bearing');
  bearingGroup.add(lowerFlange);

  const bearingRace = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.46, 0.5, 0.28, 32)), matBearing);
  bearingRace.position.y = -0.18;
  tracker.register(bearingRace, 'bearing', 'Angular-Contact Bearings', 'Front Spindle Bearing');
  bearingGroup.add(bearingRace);

  const bearingBalls = new THREE.InstancedMesh(tracker.trackGeo(new THREE.SphereGeometry(0.045, 12, 12)), matTool, 12);
  const bd = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bd.position.set(Math.cos(a) * 0.34, -0.14, Math.sin(a) * 0.34);
    bd.updateMatrix();
    bearingBalls.setMatrixAt(i, bd.matrix);
  }
  bearingBalls.computeBoundingSphere();
  bearingGroup.add(bearingBalls);

  const flangeBolts = createBoltRing(12, 0.64, 0.032, 0.06, matBolt, 'y');
  flangeBolts.position.y = -0.09;
  bearingGroup.add(flangeBolts);
  vibratingGroup.add(bearingGroup);
  addExplode(bearingGroup, new THREE.Vector3(0, -0.12, 0));

  // Inner copper stator rotor (revealed in exploded view!)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 2.02, 0);
  const rotorShaft = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 1.38, 24)), matFlange);
  tracker.register(rotorShaft, 'rotor', 'Synchronous Drive Rotor', 'Primary Shaft');
  rotorGroup.add(rotorShaft);

  const copperCore = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.72, 24)), matCopper);
  tracker.register(copperCore, 'rotor', 'Synchronous Drive Rotor', 'Copper Winding Stack');
  rotorGroup.add(copperCore);

  for (let i = 0; i < 6; i++) {
    const coil = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.33, 0.032, 8, 24)), matCopper);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = -0.25 + i * 0.1;
    rotorGroup.add(coil);
  }
  vibratingGroup.add(rotorGroup);
  spinners.push({ object: rotorGroup, axis: 'y', ratio: 1 });
  addExplode(rotorGroup, new THREE.Vector3(0.95, 0.25, 0));

  // Finned main stator jacket
  const statorGroup = new THREE.Group();
  statorGroup.position.set(0, 2.02, 0);
  const statorBody = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 1.05, 32)), matHousing);
  tracker.register(statorBody, 'housing', 'Stator Housing', 'Finned Thermal Jacket');
  statorGroup.add(statorBody);

  // Horizontal cooling fins
  for (let i = 0; i < 10; i++) {
    const fin = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.66, 0.66, 0.038, 32)), matFins);
    fin.position.y = -0.42 + i * 0.092;
    tracker.register(fin, 'housing', 'Stator Housing', 'Finned Thermal Jacket');
    statorGroup.add(fin);
  }

  // Cobalt brand band
  const accentBand = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.575, 0.575, 0.08, 32)), matAccentCobalt);
  accentBand.position.y = 0.44;
  statorGroup.add(accentBand);

  // Triaxial accelerometer sensor pods
  [0, Math.PI * 0.5].forEach((angle, idx) => {
    const pod = new THREE.Group();
    pod.position.set(Math.cos(angle) * 0.68, -0.32 + idx * 0.45, Math.sin(angle) * 0.68);
    pod.rotation.y = -angle;
    const body = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.16, 16)), matSensorBody);
    body.rotation.z = Math.PI / 2;
    tracker.register(body, 'sensor', 'Triaxial Accelerometer', 'Vibration Telemetry Pod');
    pod.add(body);
    const ring = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.075, 0.014, 10, 20)), matSensorRing);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = 0.078;
    pod.add(ring);
    statorGroup.add(pod);
  });

  // Coolant manifold tube
  const pipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.52, -0.58, 0.35),
    new THREE.Vector3(-0.74, -0.25, 0.32),
    new THREE.Vector3(-0.74, 0.4, 0.25),
    new THREE.Vector3(-0.48, 0.55, 0.2),
  ]);
  const coolantTube = new THREE.Mesh(tracker.trackGeo(new THREE.TubeGeometry(pipeCurve, 24, 0.036, 10, false)), matBearing);
  statorGroup.add(coolantTube);

  vibratingGroup.add(statorGroup);
  addExplode(statorGroup, new THREE.Vector3(0, 0.42, 0));

  // Top servo cap & cooling fan shroud
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 2.74, 0);
  const fanShroud = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.5, 0.58, 0.34, 32)), matBase);
  tracker.register(fanShroud, 'housing', 'Stator Housing', 'Servo Cooling Shroud');
  capGroup.add(fanShroud);

  const fanRotor = new THREE.Group();
  fanRotor.position.y = 0.16;
  const hub = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16)), matFlange);
  fanRotor.add(hub);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const blade = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.025, 0.09)), matAccentCobalt);
    blade.position.set(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24);
    blade.rotation.y = -a;
    blade.rotation.x = 0.32;
    fanRotor.add(blade);
  }
  capGroup.add(fanRotor);
  spinners.push({ object: fanRotor, axis: 'y', ratio: 0.7 });

  const liftEye = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.11, 0.025, 10, 20)), matBolt);
  liftEye.position.set(0.28, 0.25, 0);
  capGroup.add(liftEye);

  const terminalBox = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.38, 0.26)), matHousing);
  terminalBox.position.set(0, -0.02, -0.6);
  capGroup.add(terminalBox);

  vibratingGroup.add(capGroup);
  addExplode(capGroup, new THREE.Vector3(0, 1.05, 0));

  return {
    root,
    vibratingGroup,
    spinners,
    explodeTargets,
    parts: Array.from(tracker.map.values()),
    sensorRingMaterials,
    raycastTargets: tracker.raycastTargets,
    dispose: () => {
      tracker.geometries.forEach((g) => g.dispose());
      tracker.materials.forEach((m) => m.dispose());
      tracker.textures.forEach((t) => t.dispose());
    },
  };
}

// ---------------------------------------------------------------------------
// 2. CENTRIFUGAL PUMP UNIT (Horizontal motor + coupling + cutaway volute)
// ---------------------------------------------------------------------------
function buildCentrifugalPump(maxAnisotropy: number): BuiltEquipment {
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const tracker = makePartTracker();
  const spinners: BuiltEquipment['spinners'] = [];
  const explodeTargets: ExplodeTarget[] = [];
  const sensorRingMaterials: THREE.MeshStandardMaterial[] = [];

  const steelTex = tracker.trackTex(createBrushedTexture('#b8c4d1', 0.1));
  steelTex.anisotropy = maxAnisotropy;
  const gaugeTex = tracker.trackTex(createGaugeTexture());
  gaugeTex.anisotropy = maxAnisotropy;

  const matBed = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.32 }));
  const matMotor = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2a3f54, roughness: 0.44, metalness: 0.6 }));
  const matVolute = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.38, metalness: 0.58 }));
  const matSteel = tracker.trackMat(new THREE.MeshStandardMaterial({ map: steelTex, color: 0xcbd5e1, roughness: 0.24, metalness: 0.92 }));
  const matBrass = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xc49543, roughness: 0.28, metalness: 0.88 }));
  const matBearing = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.82 }));
  const matGlass = tracker.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false,
    })
  );
  const matSensorBody = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 }));
  const matSensorRing = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.15, roughness: 0.25, metalness: 0.2 }));
  sensorRingMaterials.push(matSensorRing);
  const matGaugeFace = tracker.trackMat(new THREE.MeshStandardMaterial({ map: gaugeTex, roughness: 0.35, metalness: 0.05 }));

  const addExplode = (obj: THREE.Object3D, offset: THREE.Vector3) => {
    explodeTargets.push({ object: obj, basePos: obj.position.clone(), offset });
  };

  // Heavy cast bedplate grounded at y = 0
  const bed = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.4, 0.22, 1.5)), matBed);
  bed.position.y = 0.11;
  bed.castShadow = true;
  bed.receiveShadow = true;
  vibratingGroup.add(bed);

  // Motor pedestal
  const motorPed = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.3, 0.34, 0.92)), matBed);
  motorPed.position.set(-0.88, 0.39, 0);
  motorPed.castShadow = true;
  vibratingGroup.add(motorPed);

  // Drive motor assembly
  const motorGroup = new THREE.Group();
  motorGroup.position.set(-0.88, 0.98, 0);
  const motorCore = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 1.24, 32)), matMotor);
  motorCore.rotation.z = Math.PI / 2;
  tracker.register(motorCore, 'housing', 'Drive Motor Housing', 'Induction Stator');
  motorGroup.add(motorCore);

  // Axial cooling fins
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.1, 0.032, 0.14)), matMotor);
    fin.position.set(0, Math.cos(a) * 0.49, Math.sin(a) * 0.49);
    fin.rotation.x = -a;
    motorGroup.add(fin);
  }
  const jBox = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.38, 0.2, 0.34)), matBed);
  jBox.position.set(-0.1, 0.56, 0);
  motorGroup.add(jBox);

  const rearBell = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.44, 0.48, 0.22, 24)), matSteel);
  rearBell.rotation.z = Math.PI / 2;
  rearBell.position.x = -0.7;
  motorGroup.add(rearBell);

  vibratingGroup.add(motorGroup);
  addExplode(motorGroup, new THREE.Vector3(-0.62, 0.18, 0));

  // Rotating drive shaft + flexible jaw coupling
  const shaftGroup = new THREE.Group();
  shaftGroup.position.set(0.1, 0.98, 0);
  const shaft = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 1.45, 24)), matSteel);
  shaft.rotation.z = Math.PI / 2;
  tracker.register(shaft, 'coupling', 'Drive Shaft & Coupling', 'Torsional Transfer');
  shaftGroup.add(shaft);

  const coupL = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 24)), matSteel);
  coupL.rotation.z = Math.PI / 2;
  coupL.position.x = -0.16;
  tracker.register(coupL, 'coupling', 'Drive Shaft & Coupling', 'Flexible Coupling');
  shaftGroup.add(coupL);

  const spider = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 12)), matBrass);
  spider.rotation.z = Math.PI / 2;
  spider.position.x = -0.05;
  tracker.register(spider, 'coupling', 'Drive Shaft & Coupling', 'Elastomer Spider');
  shaftGroup.add(spider);

  const coupR = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 24)), matSteel);
  coupR.rotation.z = Math.PI / 2;
  coupR.position.x = 0.06;
  shaftGroup.add(coupR);

  vibratingGroup.add(shaftGroup);
  spinners.push({ object: shaftGroup, axis: 'x', ratio: 1 });
  addExplode(shaftGroup, new THREE.Vector3(0, 0.42, 0));

  // Bearing pillow block
  const bearingGroup = new THREE.Group();
  bearingGroup.position.set(0.45, 0.98, 0);
  const pillow = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.26, 0.3, 0.34, 24)), matBearing);
  pillow.rotation.z = Math.PI / 2;
  tracker.register(pillow, 'bearing', 'Pump Thrust Bearing', 'Pillow Block Unit');
  bearingGroup.add(pillow);
  const pillowFoot = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.56, 0.56)), matBed);
  pillowFoot.position.y = -0.49;
  bearingGroup.add(pillowFoot);

  // Vibration pod on bearing housing
  const vibPod = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 16)), matSensorBody);
  vibPod.position.set(0, 0.32, 0);
  tracker.register(vibPod, 'sensor', 'Bearing Accelerometer', 'RMS Vibration Pod');
  bearingGroup.add(vibPod);
  const vibRing = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.072, 0.014, 10, 20)), matSensorRing);
  vibRing.rotation.x = Math.PI / 2;
  vibRing.position.set(0, 0.39, 0);
  bearingGroup.add(vibRing);

  vibratingGroup.add(bearingGroup);
  addExplode(bearingGroup, new THREE.Vector3(0.2, 0.2, 0));

  // Volute pump casing with cutaway inspection face
  const voluteGroup = new THREE.Group();
  voluteGroup.position.set(0.95, 0.98, 0);
  const voluteBack = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.36, 32)), matVolute);
  voluteBack.rotation.z = Math.PI / 2;
  voluteBack.position.x = -0.08;
  tracker.register(voluteBack, 'housing', 'Volute Casing', 'Fluid Containment');
  voluteGroup.add(voluteBack);

  const voluteStand = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.36, 0.64, 0.64)), matBed);
  voluteStand.position.set(-0.08, -0.52, 0);
  voluteGroup.add(voluteStand);

  // Discharge vertical riser pipe & top flange
  const riser = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.88, 24)), matVolute);
  riser.position.set(-0.02, 0.66, -0.22);
  tracker.register(riser, 'housing', 'Volute Casing', 'Discharge Riser');
  voluteGroup.add(riser);

  const topFlange = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.31, 0.31, 0.08, 24)), matSteel);
  topFlange.position.set(-0.02, 1.12, -0.22);
  voluteGroup.add(topFlange);
  const topBolts = createBoltRing(8, 0.24, 0.024, 0.05, matSteel, 'y');
  topBolts.position.set(-0.02, 1.16, -0.22);
  voluteGroup.add(topBolts);

  // Analog pressure gauge mounted to riser
  const gaugeStem = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 12)), matBrass);
  gaugeStem.position.set(0.18, 0.86, -0.14);
  gaugeStem.rotation.z = -Math.PI / 2;
  voluteGroup.add(gaugeStem);

  const gaugeBody = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 24)), matSteel);
  gaugeBody.position.set(0.28, 0.86, -0.14);
  gaugeBody.rotation.x = Math.PI / 2;
  voluteGroup.add(gaugeBody);

  const gaugeDial = new THREE.Mesh(tracker.trackGeo(new THREE.CircleGeometry(0.132, 24)), matGaugeFace);
  gaugeDial.position.set(0.28, 0.86, -0.102);
  voluteGroup.add(gaugeDial);

  vibratingGroup.add(voluteGroup);
  addExplode(voluteGroup, new THREE.Vector3(0.45, 0, 0));

  // Rotating brass impeller inside cutaway
  const impellerGroup = new THREE.Group();
  impellerGroup.position.set(1.06, 0.98, 0);
  const impHub = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 20)), matBrass);
  impHub.rotation.z = Math.PI / 2;
  tracker.register(impHub, 'rotor', 'Curved Impeller', 'Fluid Rotor Stage');
  impellerGroup.add(impHub);

  const impBackplate = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 28)), matBrass);
  impBackplate.rotation.z = Math.PI / 2;
  impBackplate.position.x = -0.06;
  tracker.register(impBackplate, 'rotor', 'Curved Impeller', 'Impeller Shroud');
  impellerGroup.add(impBackplate);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const vane = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.14, 0.036, 0.34)), matBrass);
    vane.position.set(0.02, Math.cos(a) * 0.26, Math.sin(a) * 0.26);
    vane.rotation.x = -(a + 0.55);
    tracker.register(vane, 'tool', 'Impeller Wear Vanes', 'Cavitation / Wear Surface');
    impellerGroup.add(vane);
  }
  vibratingGroup.add(impellerGroup);
  spinners.push({ object: impellerGroup, axis: 'x', ratio: 1 });
  addExplode(impellerGroup, new THREE.Vector3(0.98, 0, 0));

  // Front glass inspection cover + suction flange
  const frontCoverGroup = new THREE.Group();
  frontCoverGroup.position.set(1.22, 0.98, 0);
  const coverRing = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.54, 0.08, 16, 36)), matSteel);
  coverRing.rotation.y = Math.PI / 2;
  frontCoverGroup.add(coverRing);

  const glassWindow = new THREE.Mesh(tracker.trackGeo(new THREE.CircleGeometry(0.49, 32)), matGlass);
  glassWindow.rotation.y = Math.PI / 2;
  glassWindow.position.x = 0.02;
  glassWindow.renderOrder = 3;
  frontCoverGroup.add(glassWindow);

  const suctionPipe = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.36, 24)), matSteel);
  suctionPipe.rotation.z = Math.PI / 2;
  suctionPipe.position.x = 0.18;
  frontCoverGroup.add(suctionPipe);

  const suctionFlange = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 24)), matSteel);
  suctionFlange.rotation.z = Math.PI / 2;
  suctionFlange.position.x = 0.34;
  frontCoverGroup.add(suctionFlange);

  const coverBolts = createBoltRing(12, 0.54, 0.026, 0.06, matSteel, 'x');
  coverBolts.position.x = 0.06;
  frontCoverGroup.add(coverBolts);

  vibratingGroup.add(frontCoverGroup);
  addExplode(frontCoverGroup, new THREE.Vector3(1.55, 0, 0));

  return {
    root,
    vibratingGroup,
    spinners,
    explodeTargets,
    parts: Array.from(tracker.map.values()),
    sensorRingMaterials,
    raycastTargets: tracker.raycastTargets,
    dispose: () => {
      tracker.geometries.forEach((g) => g.dispose());
      tracker.materials.forEach((m) => m.dispose());
      tracker.textures.forEach((t) => t.dispose());
    },
  };
}

// ---------------------------------------------------------------------------
// 3. INDUSTRIAL HELICAL GEARBOX (Twin meshing gears + cutaway oil sump)
// ---------------------------------------------------------------------------
function buildHelicalGearbox(maxAnisotropy: number): BuiltEquipment {
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const tracker = makePartTracker();
  const spinners: BuiltEquipment['spinners'] = [];
  const explodeTargets: ExplodeTarget[] = [];
  const sensorRingMaterials: THREE.MeshStandardMaterial[] = [];

  const steelTex = tracker.trackTex(createBrushedTexture('#bfc9d4', 0.1));
  steelTex.anisotropy = maxAnisotropy;

  const matBase = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.35 }));
  const matCase = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 }));
  const matGearA = tracker.trackMat(new THREE.MeshStandardMaterial({ map: steelTex, color: 0xd9e1ea, roughness: 0.24, metalness: 0.92 }));
  const matGearB = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xb88446, roughness: 0.28, metalness: 0.88 }));
  const matShaft = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.95 }));
  const matBearing = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.84 }));
  const matOil = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: 0.62,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  const matGlass = tracker.trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false,
    })
  );
  const matSensorBody = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 }));
  const matSensorRing = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.15, roughness: 0.25, metalness: 0.2 }));
  sensorRingMaterials.push(matSensorRing);

  const addExplode = (obj: THREE.Object3D, offset: THREE.Vector3) => {
    explodeTargets.push({ object: obj, basePos: obj.position.clone(), offset });
  };

  // Ribbed base plate grounded at y = 0
  const basePlate = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.8, 0.22, 1.5)), matBase);
  basePlate.position.y = 0.11;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  vibratingGroup.add(basePlate);

  // Rear cast housing shell
  const backHousing = new THREE.Group();
  const rearWall = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.35, 1.55, 0.22)), matCase);
  rearWall.position.set(0, 1.0, -0.44);
  tracker.register(rearWall, 'housing', 'Gearbox Sump Housing', 'Cast Ribbed Enclosure');
  backHousing.add(rearWall);

  const bottomSump = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.35, 0.22, 0.96)), matCase);
  bottomSump.position.set(0, 0.33, 0);
  tracker.register(bottomSump, 'housing', 'Gearbox Sump Housing', 'Lubricant Oil Pan');
  backHousing.add(bottomSump);

  // Oil bath visual inside lower sump
  const oilPool = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.12, 0.24, 0.68)), matOil);
  oilPool.position.set(0, 0.56, 0);
  backHousing.add(oilPool);

  // Side structural flanges
  [-1.08, 1.08].forEach((sx) => {
    const wall = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.18, 1.45, 0.96)), matCase);
    wall.position.set(sx, 0.98, 0);
    tracker.register(wall, 'housing', 'Gearbox Sump Housing', 'Side Bearing Web');
    backHousing.add(wall);
  });

  vibratingGroup.add(backHousing);
  addExplode(backHousing, new THREE.Vector3(0, 0, -0.58));

  // Driven large bull gear (20 teeth)
  const bullGroup = new THREE.Group();
  bullGroup.position.set(0.38, 1.02, 0);
  const bullGeo = tracker.trackGeo(createGearGeometry(20, 0.68, 0.57, 0.14, 0.28));
  const bullGear = new THREE.Mesh(bullGeo, matGearA);
  tracker.register(bullGear, 'rotor', 'Helical Bull Gear', 'Driven Output Stage');
  bullGroup.add(bullGear);

  const outShaft = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 1.55, 24)), matShaft);
  outShaft.rotation.x = Math.PI / 2;
  outShaft.position.z = -0.18;
  tracker.register(outShaft, 'coupling', 'Output Torque Shaft', 'Coupling Interface');
  bullGroup.add(outShaft);

  vibratingGroup.add(bullGroup);
  spinners.push({ object: bullGroup, axis: 'z', ratio: 0.6 });
  addExplode(bullGroup, new THREE.Vector3(0.28, 0.1, 0.42));

  // Drive pinion gear (12 teeth, meshing cleanly with bull gear!)
  const pinionGroup = new THREE.Group();
  pinionGroup.position.set(-0.56, 1.02, 0);
  const pinionGeo = tracker.trackGeo(createGearGeometry(12, 0.42, 0.31, 0.1, 0.3));
  const pinionGear = new THREE.Mesh(pinionGeo, matGearB);
  pinionGear.rotation.z = Math.PI / 12; // align teeth between bull gear teeth
  tracker.register(pinionGear, 'tool', 'Input Pinion Gear', 'High-Wear Tooth Flank');
  pinionGroup.add(pinionGear);

  const inShaft = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 24)), matShaft);
  inShaft.rotation.x = Math.PI / 2;
  inShaft.position.z = 0.16;
  tracker.register(inShaft, 'coupling', 'Input Drive Shaft', 'Primary Coupling');
  pinionGroup.add(inShaft);

  vibratingGroup.add(pinionGroup);
  spinners.push({ object: pinionGroup, axis: 'z', ratio: -1.0 });
  addExplode(pinionGroup, new THREE.Vector3(-0.34, 0.15, 0.62));

  // Top ribbed inspection cap + sensor pods
  const topCap = new THREE.Group();
  topCap.position.set(0, 1.84, 0);
  const capSlab = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.42, 0.16, 1.02)), matBase);
  tracker.register(capSlab, 'bearing', 'Upper Bearing Cap', 'Alignment Retainer');
  topCap.add(capSlab);

  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.9)), matCase);
    rib.position.set(i * 0.28, 0.12, 0);
    topCap.add(rib);
  }

  // Dual transducer pods
  [-0.56, 0.38].forEach((px) => {
    const pod = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.2, 16)), matSensorBody);
    pod.position.set(px, 0.2, 0.18);
    tracker.register(pod, 'sensor', 'Gear Mesh Sensor Pod', 'Triaxial & Thermal Probe');
    topCap.add(pod);
    const ring = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.075, 0.015, 10, 20)), matSensorRing);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, 0.285, 0.18);
    topCap.add(ring);
  });

  vibratingGroup.add(topCap);
  addExplode(topCap, new THREE.Vector3(0, 0.72, 0));

  // Transparent front inspection cover with perimeter bolts
  const frontGlassGroup = new THREE.Group();
  frontGlassGroup.position.set(0, 1.0, 0.46);
  const frameTop = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.34, 0.12, 0.08)), matBearing);
  frameTop.position.y = 0.7;
  frontGlassGroup.add(frameTop);
  const frameBot = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.34, 0.12, 0.08)), matBearing);
  frameBot.position.y = -0.68;
  frontGlassGroup.add(frameBot);
  const pane = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(2.14, 1.28)), matGlass);
  pane.renderOrder = 3;
  frontGlassGroup.add(pane);

  // Bearing collar rings visible through glass
  [-0.56, 0.38].forEach((bx) => {
    const collar = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.18, 0.04, 12, 24)), matBearing);
    collar.position.set(bx, 0.02, 0.03);
    tracker.register(collar, 'bearing', 'Roller Bearing Collar', 'Radial Load Journal');
    frontGlassGroup.add(collar);
  });

  vibratingGroup.add(frontGlassGroup);
  addExplode(frontGlassGroup, new THREE.Vector3(0, 0, 1.15));

  return {
    root,
    vibratingGroup,
    spinners,
    explodeTargets,
    parts: Array.from(tracker.map.values()),
    sensorRingMaterials,
    raycastTargets: tracker.raycastTargets,
    dispose: () => {
      tracker.geometries.forEach((g) => g.dispose());
      tracker.materials.forEach((m) => m.dispose());
      tracker.textures.forEach((t) => t.dispose());
    },
  };
}
