import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Layers,
  RotateCcw,
  Box,
} from 'lucide-react';
import type {
  ComponentHotspots,
  ComponentInspectionInfo,
  EquipmentModelId,
  PredictionResult,
  SensorTelemetry,
} from '../types';
import {
  buildEquipmentModel,
  createContactShadowTexture,
  createFloorGridTexture,
  type BuiltEquipment,
} from './three/equipmentBuilders';

interface EquipmentViewport3DProps {
  equipmentId: EquipmentModelId;
  telemetry: SensorTelemetry;
  prediction: PredictionResult;
  onSelectEquipment?: (id: EquipmentModelId) => void;
}

type CameraPreset = 'iso' | 'front' | 'bearing' | 'top';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  iso: { label: 'Isometric', pos: [4.2, 3.0, 4.4], target: [0, 1.15, 0] },
  front: { label: 'Front', pos: [0.1, 1.45, 5.2], target: [0, 1.15, 0] },
  bearing: { label: 'Bearing', pos: [2.1, 1.45, 2.2], target: [0.15, 1.12, 0] },
  top: { label: 'Top', pos: [0.2, 5.8, 1.5], target: [0, 1.0, 0] },
};

const _colorTempA = new THREE.Color();
const _colorTempB = new THREE.Color();
const _colorHighlight = new THREE.Color(0x38bdf8);

function sampleThermalColor(t: number, out: THREE.Color) {
  const x = Math.max(0, Math.min(1, t));
  if (x < 0.35) {
    out.setHex(0x1d4ed8).lerp(_colorTempB.setHex(0x06b6d4), x / 0.35);
  } else if (x < 0.68) {
    out.setHex(0x06b6d4).lerp(_colorTempB.setHex(0xf59e0b), (x - 0.35) / 0.33);
  } else {
    out.setHex(0xf59e0b).lerp(_colorTempB.setHex(0xef4444), (x - 0.68) / 0.32);
  }
}

export function EquipmentViewport3D({
  equipmentId,
  telemetry,
  prediction,
}: EquipmentViewport3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [exploded, setExploded] = useState(0);
  const [thermalMode, setThermalMode] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const [dockOpen, setDockOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [selectedPartKey, setSelectedPartKey] = useState<keyof ComponentHotspots | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Mutable refs so React state updates never recreate the WebGL context
  const liveRef = useRef({
    telemetry,
    prediction,
    exploded,
    thermalMode,
    selectedPartKey,
  });
  liveRef.current = { telemetry, prediction, exploded, thermalMode, selectedPartKey };

  const sceneApiRef = useRef<{
    loadEquipment: (id: EquipmentModelId) => void;
    setCameraGoal: (preset: CameraPreset) => void;
    resetView: () => void;
  } | null>(null);

  // Build selected part inspection summary
  const selectedInspection: ComponentInspectionInfo | null = (() => {
    if (!selectedPartKey) return null;
    const stress = prediction.hotspots[selectedPartKey];
    const metaMap: Record<keyof ComponentHotspots, { label: string; subsystem: string; note: string }> = {
      housing: {
        label: 'Main Housing',
        subsystem: 'Thermal Envelope',
        note: thermalMode ? 'Heat dissipation tracked directly against ambient ΔT.' : 'Finned structural enclosure showing nominal conduction.',
      },
      bearing: {
        label: 'Bearing Assembly',
        subsystem: 'Radial Load Journal',
        note: telemetry.vibration > 4.5 ? 'Elevated RMS vibration detected in ISO Zone C/D.' : 'Smooth raceway contact profile with low harmonic noise.',
      },
      rotor: {
        label: 'Primary Rotor',
        subsystem: 'Power Stage',
        note: `Delivering ${prediction.powerKw.toFixed(2)} kW shaft output at ${Math.round(telemetry.rpm)} rpm.`,
      },
      coupling: {
        label: 'Torque Coupling',
        subsystem: 'Drive Interface',
        note: `Transmitting ${telemetry.torque.toFixed(1)} Nm continuous load.`,
      },
      tool: {
        label: equipmentId === 'cnc_spindle' ? 'Cutting Tool' : equipmentId === 'centrifugal_pump' ? 'Impeller Vanes' : 'Pinion Teeth',
        subsystem: 'Wear Interface',
        note: `Accumulated wear index at ${Math.round(telemetry.toolWear)} min service hours.`,
      },
      sensor: {
        label: 'Telemetry Pod',
        subsystem: 'Triaxial Accelerometer',
        note: `Streaming RMS ${telemetry.vibration.toFixed(2)} mm/s at ${(telemetry.rpm / 60).toFixed(1)} Hz fundamental.`,
      },
    };
    const m = metaMap[selectedPartKey];
    return {
      key: selectedPartKey,
      label: m.label,
      subsystem: m.subsystem,
      tempK: Number((telemetry.processTemp - 2 + stress * 8.5).toFixed(1)),
      vibrationMmS: Number((telemetry.vibration * (0.65 + stress * 0.65)).toFixed(2)),
      stressPct: Math.round(stress * 100),
      note: m.note,
    };
  })();

  // Initialize Three.js renderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    let isSoftwareGl = false;

    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) {
        isSoftwareGl = true;
      } else {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      }

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1723);
    scene.fog = new THREE.FogExp2(0x0f1723, 0.055);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(4.2, 3.0, 4.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.0;
    controls.maxDistance = 12.0;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(0, 1.15, 0);
    controls.update();

    // Studio 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0xbdd7ff, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.3);
    keyLight.position.set(5.5, 8.2, 4.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4.2;
      keyLight.shadow.camera.right = 4.2;
      keyLight.shadow.camera.top = 4.2;
      keyLight.shadow.camera.bottom = -4.2;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-5.0, 3.8, -5.0);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.55);
    fillLight.position.set(-3.2, 2.0, 4.2);
    scene.add(fillLight);

    // Ground calibration floor + soft contact shadow
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createFloorGridTexture();
    floorTex.anisotropy = maxAniso;
    const floorGeo = new THREE.CircleGeometry(18, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.18,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.005;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.003;
    scene.add(shadowPlane);

    // Subtle calibration ring beneath equipment
    const ringGeo = new THREE.RingGeometry(1.75, 1.78, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const calRing = new THREE.Mesh(ringGeo, ringMat);
    calRing.rotation.x = -Math.PI / 2;
    calRing.position.y = 0.005;
    scene.add(calRing);

    let currentModel: BuiltEquipment | null = null;
    let currentExplode = 0;

    // Camera transition goal (canceled when user drags)
    let camGoalPos: THREE.Vector3 | null = null;
    let camGoalTarget: THREE.Vector3 | null = null;
    const cancelCamGoal = () => {
      camGoalPos = null;
      camGoalTarget = null;
    };
    controls.addEventListener('start', cancelCamGoal);

    const loadEquipment = (id: EquipmentModelId) => {
      if (currentModel) {
        scene.remove(currentModel.root);
        currentModel.dispose();
        currentModel = null;
      }
      currentModel = buildEquipmentModel(id, maxAniso);
      scene.add(currentModel.root);
      currentExplode = liveRef.current.exploded;
      currentModel.explodeTargets.forEach((et) => {
        et.object.position.copy(et.basePos).addScaledVector(et.offset, currentExplode);
      });
    };

    const setCameraGoal = (preset: CameraPreset) => {
      const cfg = CAMERA_PRESETS[preset];
      camGoalPos = new THREE.Vector3(...cfg.pos);
      camGoalTarget = new THREE.Vector3(...cfg.target);
    };

    const resetView = () => {
      setCameraGoal('iso');
    };

    sceneApiRef.current = { loadEquipment, setCameraGoal, resetView };
    loadEquipment(equipmentId);

    // Raycasting for click-to-inspect subsystems
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!currentModel) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // drag, not click

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(currentModel.raycastTargets, false);
      if (hits.length > 0) {
        const key = hits[0].object.userData.partKey as keyof ComponentHotspots | undefined;
        if (key) {
          setSelectedPartKey((prev) => (prev === key ? null : key));
        }
      } else {
        setSelectedPartKey(null);
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (!currentModel) return;
      const now = performance.now();
      if (now - lastHoverCheck < 65) return;
      lastHoverCheck = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(currentModel.raycastTargets, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation loop (paced via afterDraw on software WebGL)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const { telemetry: t, prediction: p, exploded: targetExplode, thermalMode: isThermal, selectedPartKey: selKey } =
        liveRef.current;

      // Smooth camera preset interpolation
      if (camGoalPos && camGoalTarget) {
        const k = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(camGoalPos, k);
        controls.target.lerp(camGoalTarget, k);
        if (camera.position.distanceTo(camGoalPos) < 0.025) {
          camera.position.copy(camGoalPos);
          controls.target.copy(camGoalTarget);
          cancelCamGoal();
        }
      }

      controls.update();

      if (currentModel) {
        // 1. Spin shafts, rotors, gears, impellers proportional to real RPM
        const angularSpeed = (t.rpm / 1500) * 5.2;
        currentModel.spinners.forEach((sp) => {
          sp.object.rotation[sp.axis] += angularSpeed * sp.ratio * dt;
        });

        // 2. Smoothly damp exploded view separation
        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 6.5, dt);
        currentModel.explodeTargets.forEach((et) => {
          et.object.position.copy(et.basePos).addScaledVector(et.offset, currentExplode);
        });

        // 3. Physical vibration jitter driven directly by RMS vibration (mm/s)
        const vibAmp = Math.max(0, t.vibration - 1.2) * 0.0032;
        const vibFreq = 26 + t.rpm * 0.015;
        currentModel.vibratingGroup.position.set(
          Math.sin(elapsed * vibFreq) * vibAmp,
          Math.abs(Math.cos(elapsed * vibFreq * 1.17)) * vibAmp * 0.45,
          Math.sin(elapsed * vibFreq * 0.87 + 1.1) * vibAmp * 0.85
        );

        // 4. Sensor status ring color reflecting health state
        const statusHex =
          p.status === 'Critical' ? 0xef4444 : p.status === 'Warning' ? 0xf59e0b : 0x10b981;
        currentModel.sensorRingMaterials.forEach((m) => {
          m.color.setHex(statusHex);
          m.emissive.setHex(statusHex);
          m.emissiveIntensity = p.status === 'Critical' ? 1.55 : 1.05;
        });

        // 5. Thermal heatmap OR studio PBR materials + selection highlight
        currentModel.parts.forEach((part) => {
          const heat = p.hotspots[part.key];
          const isSelected = selKey === part.key;
          part.materials.forEach((mat, i) => {
            if (isThermal) {
              sampleThermalColor(heat, _colorTempA);
              mat.color.copy(_colorTempA);
              mat.emissive.copy(_colorTempA);
              mat.emissiveIntensity = 0.25 + heat * 0.65;
              mat.roughness = 0.42;
              mat.metalness = 0.25;
            } else {
              mat.color.copy(part.baseColors[i]);
              mat.roughness = part.baseRoughness[i];
              mat.metalness = part.baseMetalness[i];
              if (isSelected) {
                mat.emissive.copy(_colorHighlight);
                mat.emissiveIntensity = 0.35;
              } else if (part.key === 'tool' && t.toolWear > 185) {
                mat.emissive.setHex(0xd97706);
                mat.emissiveIntensity = ((t.toolWear - 185) / 75) * 0.55;
              } else if (part.key === 'bearing' && t.vibration > 5.0) {
                mat.emissive.setHex(0xef4444);
                mat.emissiveIntensity = Math.min(0.55, ((t.vibration - 5.0) / 5.0) * 0.55);
              } else {
                mat.emissive.setHex(0x000000);
                mat.emissiveIntensity = 0;
              }
            }
          });
        });

        // Subtle ring tone shift
        ringMat.color.setHex(statusHex);
        ringMat.opacity = p.status === 'Critical' ? 0.52 : p.status === 'Warning' ? 0.38 : 0.26;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelCamGoal);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (currentModel) {
        scene.remove(currentModel.root);
        currentModel.dispose();
      }
      floorGeo.dispose();
      floorMat.dispose();
      floorTex.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Swap 3D equipment model cleanly when equipmentId changes
  useEffect(() => {
    setSelectedPartKey(null);
    sceneApiRef.current?.loadEquipment(equipmentId);
  }, [equipmentId]);

  const handlePreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    sceneApiRef.current?.setCameraGoal(preset);
  };

  return (
    <div className="relative h-[290px] w-full overflow-hidden rounded-xl border border-slate-200 bg-[#0f1723] sm:h-[380px]">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="h-full w-full" aria-label="Interactive 3D equipment digital twin viewport" />

      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0f1723] p-6 text-center text-slate-200">
          <Box className="mb-3 h-8 w-8 text-sky-400" />
          <p className="text-sm font-medium">3D WebGL viewport unavailable in this browser context.</p>
          <p className="mt-1 text-xs text-slate-400">Live sensor charts and risk prediction remain fully active.</p>
        </div>
      )}

      {/* Minimal Top-Left Viewport Title */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 select-none">
        <div className="text-xs font-medium tracking-wide text-slate-300">
          {telemetry.assetCode}
          <span className="mx-1.5 text-slate-500">·</span>
          Grade {telemetry.grade}
          <span className="mx-1.5 text-slate-500">·</span>
          <span className="font-mono tabular-nums text-sky-300">{Math.round(telemetry.rpm)} rpm</span>
        </div>
        <div className="mt-0.5 text-[11px] text-slate-400">
          Drag to orbit · Click component to inspect
        </div>
      </div>

      {/* Thermal legend only visible when Thermal Heatmap is active */}
      {thermalMode && (
        <div className="pointer-events-none absolute top-4 right-4 z-10 rounded-lg border border-slate-700/80 bg-[#0f1723]/90 px-3 py-2 text-[11px] text-slate-200">
          <div className="mb-1 flex items-center justify-between gap-4 font-mono tabular-nums">
            <span>298 K</span>
            <span>Thermal Map</span>
            <span>320 K</span>
          </div>
          <div
            className="h-1.5 w-36 rounded-full"
            style={{
              background: 'linear-gradient(90deg, #1d4ed8 0%, #06b6d4 35%, #f59e0b 68%, #ef4444 100%)',
            }}
          />
        </div>
      )}

      {/* Compact Subsystem Inspection Readout (top-right, appears only when user clicks a 3D part) */}
      {selectedInspection && !thermalMode && (
        <div className="absolute top-4 right-4 z-10 w-60 rounded-lg border border-slate-700/80 bg-[#0f1723]/92 p-3 text-slate-100">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-white">{selectedInspection.label}</div>
              <div className="text-[11px] text-slate-400">{selectedInspection.subsystem}</div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPartKey(null)}
              className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              aria-label="Close component readout"
            >
              ×
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-800 pt-2 font-mono text-[11px] tabular-nums">
            <div>
              <div className="text-slate-400">Temp</div>
              <div className="font-medium text-white">{selectedInspection.tempK} K</div>
            </div>
            <div>
              <div className="text-slate-400">Vib</div>
              <div className="font-medium text-white">{selectedInspection.vibrationMmS}</div>
            </div>
            <div>
              <div className="text-slate-400">Stress</div>
              <div
                className={`font-medium ${
                  selectedInspection.stressPct >= 70
                    ? 'text-rose-400'
                    : selectedInspection.stressPct >= 45
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {selectedInspection.stressPct}%
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{selectedInspection.note}</p>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute right-0 bottom-3 left-0 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#111926]/95 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide Controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Show Controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex w-full max-w-[780px] flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700/80 bg-[#111926]/95 px-3.5 py-2.5 text-slate-200 sm:flex-nowrap">
            {/* Exploded View Scrubber */}
            <div className="flex min-w-[160px] flex-1 items-center gap-2.5">
              <Layers className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="text-[11px] text-slate-300 whitespace-nowrap shrink-0">Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={exploded}
                onChange={(e) => setExploded(parseFloat(e.target.value))}
                className="dock-slider"
                aria-label="Exploded view separation"
              />
              <span className="w-8 text-right font-mono text-[11px] tabular-nums text-slate-300">
                {Math.round(exploded * 100)}%
              </span>
            </div>

            <div className="hidden h-4 w-px bg-slate-700 sm:block" />

            {/* Thermal Toggle */}
            <button
              type="button"
              onClick={() => setThermalMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                thermalMode
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              {thermalMode ? 'Thermal On' : 'Thermal'}
            </button>

            <div className="hidden h-4 w-px bg-slate-700 sm:block" />

            {/* Camera View Presets */}
            <div className="flex items-center gap-1">
              {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handlePreset(key)}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activePreset === key
                      ? 'bg-sky-500/25 text-sky-300'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setExploded(0);
                  setThermalMode(false);
                  setSelectedPartKey(null);
                  handlePreset('iso');
                }}
                className="ml-1 rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
                aria-label="Reset 3D view"
                title="Reset view"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
