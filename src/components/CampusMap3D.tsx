import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CAMPUS_GROUND_ZONES,
  GRASS_PATCHES,
  LANDMARKS,
  MAP_LOCATIONS,
  ROOF_WINGS,
  TREE_SPOTS,
  WALKWAY_SEGMENTS,
} from '../data/campusData';
import { MapLocation, RoofMode, Vector3Tuple } from '../types/map';

function getRoomDisplayColor(loc: MapLocation): string {
  return loc.color;
}

export type TouchMode = 'pan' | 'rotate';

export interface CampusMap3DHandle {
  panBy: (rightAmount: number, forwardAmount: number) => void;
  zoomBy: (factor: number) => void;
  rotateBy: (deltaAzimuth: number) => void;
}

interface CampusMap3DProps {
  locations: MapLocation[];
  filteredIds: Set<string>;
  hasActiveFilterOrSearch: boolean;
  selectedLocationId: string | null;
  originLocationId: string;
  destinationLocationId: string | null;
  routePoints: Vector3Tuple[];
  roofMode: RoofMode;
  viewMode: '3d' | '2d';
  touchMode: TouchMode;
  cameraResetTrigger: number;
  onSelectLocation: (id: string | null) => void;
}

interface ProjectedLabel {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  visible: boolean;
  isSelected: boolean;
  isOrigin: boolean;
  isDestination: boolean;
  isDimmed: boolean;
}

// Cria geometria prismática de telhado de duas águas para combinar com os pavilhões da Unemat
function createGableRoofGeometry(
  width: number,
  depth: number,
  ridgeHeight: number,
  ridgeAxis: 'x' | 'z'
): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const geom = new THREE.BufferGeometry();

  let vertices: number[];
  if (ridgeAxis === 'z') {
    // Cumeeira correndo ao longo do eixo Z
    vertices = [
      // Rampa esquerda
      -hw, 0, -hd,
      -hw, 0, hd,
      0, ridgeHeight, hd,
      -hw, 0, -hd,
      0, ridgeHeight, hd,
      0, ridgeHeight, -hd,
      // Rampa direita
      hw, 0, hd,
      hw, 0, -hd,
      0, ridgeHeight, -hd,
      hw, 0, hd,
      0, ridgeHeight, -hd,
      0, ridgeHeight, hd,
      // Oitão frontal (+Z)
      -hw, 0, hd,
      hw, 0, hd,
      0, ridgeHeight, hd,
      // Oitão traseiro (-Z)
      hw, 0, -hd,
      -hw, 0, -hd,
      0, ridgeHeight, -hd,
    ];
  } else {
    // Cumeeira correndo ao longo do eixo X (duas águas simétricas)
    vertices = [
      // Rampa norte (-Z)
      hw, 0, -hd,
      -hw, 0, -hd,
      -hw, ridgeHeight, 0,
      hw, 0, -hd,
      -hw, ridgeHeight, 0,
      hw, ridgeHeight, 0,
      // Rampa sul (+Z)
      -hw, 0, hd,
      hw, 0, hd,
      hw, ridgeHeight, 0,
      -hw, 0, hd,
      hw, ridgeHeight, 0,
      -hw, ridgeHeight, 0,
      // Oitão esquerdo (-X)
      -hw, 0, -hd,
      -hw, 0, hd,
      -hw, ridgeHeight, 0,
      // Oitão direito (+X)
      hw, 0, hd,
      hw, 0, -hd,
      hw, ridgeHeight, 0,
    ];
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.computeVertexNormals();
  return geom;
}

// Adiciona mobília estilizada interna em cada sala para enriquecer a maquete 3D
function populateRoomInterior(group: THREE.Group, loc: MapLocation): void {
  const propMatDark = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
  });
  const propMatLight = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.5,
  });
  const propMatAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(getRoomDisplayColor(loc)).lerp(new THREE.Color(0xffffff), 0.35),
    roughness: 0.4,
  });

  if (loc.id === 'refeitorio') {
    // Apenas algumas mesas posicionadas na frente da Cantina (lado +X do salão do refeitório)
    const tableWood = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    const tablePositionsZ = [-3.4, -1.1, 1.2, 3.5];
    for (const tz of tablePositionsZ) {
      const tx = loc.size.width / 2 - 1.55;
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.8), tableWood);
      tableTop.position.set(tx, 0.62, tz);
      tableTop.castShadow = true;
      const bench1 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 0.25), benchMat);
      bench1.position.set(tx, 0.36, tz - 0.58);
      const bench2 = bench1.clone();
      bench2.position.z = tz + 0.58;
      group.add(tableTop, bench1, bench2);
    }
    return;
  }

  if (loc.propType === 'canteen') {
    // Balcões de atendimento voltados para o Refeitório (-X) e para o corredor lateral (+Z)
    const frontCounter = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.05, loc.size.depth * 0.76),
      propMatLight
    );
    frontCounter.position.set(-loc.size.width / 2 + 0.85, 0.55, -0.3);
    frontCounter.castShadow = true;

    const sideCounter = new THREE.Mesh(
      new THREE.BoxGeometry(loc.size.width * 0.55, 1.05, 0.9),
      propMatLight
    );
    sideCounter.position.set(0.4, 0.55, loc.size.depth / 2 - 0.85);
    sideCounter.castShadow = true;
    group.add(frontCounter, sideCounter);
    return;
  }

  if (loc.propType === 'chill') {
    // Pufes/sofás na Chilling Room
    const sofa1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.85), propMatAccent);
    sofa1.position.set(0, 0.35, -1.2);
    const sofa2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 2.2), propMatAccent);
    sofa2.position.set(-1.5, 0.35, 0.2);
    const coffeeTable = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.35, 16), propMatLight);
    coffeeTable.position.set(0.2, 0.25, 0.2);
    group.add(sofa1, sofa2, coffeeTable);
    return;
  }

  if (loc.propType === 'support') {
    // Mesa central de apoio
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 1.4), propMatAccent);
    table.position.set(0, 0.4, 0);
    group.add(table);
    return;
  }

  if (loc.propType === 'field') {
    // Marcações brancas e traves do campo de futebol (orientado horizontalmente, gols à esquerda e direita)
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const w = loc.size.width - 2.4;
    const d = loc.size.depth - 2.4;
    const hLineGeo = new THREE.BoxGeometry(w, 0.04, 0.28);
    const vLineGeo = new THREE.BoxGeometry(0.28, 0.04, d);

    const topLine = new THREE.Mesh(hLineGeo, lineMat);
    topLine.position.set(0, 0.18, -d / 2);
    const bottomLine = new THREE.Mesh(hLineGeo, lineMat);
    bottomLine.position.set(0, 0.18, d / 2);
    const midLine = new THREE.Mesh(vLineGeo, lineMat);
    midLine.position.set(0, 0.18, 0);
    const leftLine = new THREE.Mesh(vLineGeo, lineMat);
    leftLine.position.set(-w / 2, 0.18, 0);
    const rightLine = new THREE.Mesh(vLineGeo, lineMat);
    rightLine.position.set(w / 2, 0.18, 0);

    const centerCircle = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.5, 32), lineMat);
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.y = 0.19;

    const goalGeo = new THREE.BoxGeometry(1.2, 1.5, 5.5);
    const goalLeft = new THREE.Mesh(goalGeo, propMatLight);
    goalLeft.position.set(-w / 2 - 0.5, 0.8, 0);
    const goalRight = goalLeft.clone();
    goalRight.position.x = w / 2 + 0.5;

    group.add(topLine, bottomLine, midLine, leftLine, rightLine, centerCircle, goalLeft, goalRight);
    return;
  }

  if (loc.propType === 'court') {
    // Duas quadras de areia / vôlei com linhas e redes
    const courtFloorMat = new THREE.MeshStandardMaterial({
      color: 0xd6b88d,
      roughness: 0.9,
    });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const netMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

    for (const offsetZ of [-4.8, 4.8]) {
      const sand = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.08, 8.2), courtFloorMat);
      sand.position.set(0, 0.19, offsetZ);
      const net = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 8.2), netMat);
      net.position.set(0, 0.95, offsetZ);
      const border = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.09, 0.18), lineMat);
      border.position.set(0, 0.2, offsetZ - 4.0);
      group.add(sand, net, border);
    }
    return;
  }

  if (loc.propType === 'stairs') {
    // Degraus trapezoidais da escadaria principal voltada à Av. dos Ingás
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    const totalSteps = 5;
    for (let i = 0; i < totalSteps; i++) {
      const t = i / (totalSteps - 1);
      const stepW = THREE.MathUtils.lerp(14.8, loc.size.width - 0.8, t);
      const stepZ = THREE.MathUtils.lerp(-3.8, 3.8, t);
      const step = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.14, 1.65), stepMat);
      step.position.set(0, 0.1 + (totalSteps - i) * 0.08, stepZ);
      group.add(step);
    }
    return;
  }

  if (loc.id === 'salao-entrada') {
    // Balcão em V da recepção + pilaretes da portaria
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 0.55), propMatDark);
    counterBase.position.set(0, 0.5, -0.7);
    const wingLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.45), propMatDark);
    wingLeft.position.set(-2.6, 0.5, -1.05);
    wingLeft.rotation.y = -0.55;
    const wingRight = wingLeft.clone();
    wingRight.position.x = 2.6;
    wingRight.rotation.y = 0.55;
    group.add(counterBase, wingLeft, wingRight);
    return;
  }

  if (loc.id === 'auditorio-principal') {
    // Palco no pescoço norte + divisórias laterais + fileiras escalonadas da plateia
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });
    const stage = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.55, 2.5), stageMat);
    stage.position.set(0, 0.34, -4.4);
    const wingWallL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 0.3), propMatLight);
    wingWallL.position.set(-4.1, 0.75, -3.5);
    const wingWallR = wingWallL.clone();
    wingWallR.position.x = 4.1;
    group.add(stage, wingWallL, wingWallR);

    for (let row = 0; row < 4; row++) {
      const rw = 8.4 + row * 1.9;
      const rz = -1.6 + row * 1.75;
      const seatRow = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.45, 0.72), seatMat);
      seatRow.position.set(0, 0.28 + row * 0.06, rz);
      group.add(seatRow);
    }
    return;
  }

  if (loc.propType === 'library') {
    // Estantes de acervo e mesas de estudo dentro dos salões da Biblioteca
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const cols = loc.id === 'biblioteca-leste' ? [-4.0, 0, 4.0] : [-2.6, 2.2];
    for (const cx of cols) {
      for (const cz of [-2.0, 1.6]) {
        const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.75, 1.3), shelfMat);
        table.position.set(cx, 0.42, cz);
        group.add(table);
      }
    }
    return;
  }

  if (loc.id === 'guarita-estacionamento') {
    // Marquise sul e faixa envidraçada da guarita na portaria do estacionamento
    const visor = new THREE.Mesh(new THREE.BoxGeometry(loc.size.width + 0.5, 0.2, 0.9), propMatLight);
    visor.position.set(0, 1.85, loc.size.depth / 2 + 0.2);
    const windowBand = new THREE.Mesh(
      new THREE.BoxGeometry(loc.size.width + 0.08, 0.5, loc.size.depth - 0.8),
      propMatDark
    );
    windowBand.position.set(0, 1.35, 0.15);
    group.add(visor, windowBand);
    return;
  }

  if (loc.propType === 'parking' && loc.id === 'estacionamento-moto') {
    // Coberturas do estacionamento de moto
    const shelterMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
    const shelter1 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.2, 4.8), shelterMat);
    shelter1.position.set(-2.5, 2.1, 0.8);
    const shelter2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 9.2), shelterMat);
    shelter2.position.set(8.2, 2.1, 0);
    group.add(shelter1, shelter2);
    return;
  }

  if (loc.id === 'mini-auditorio') {
    // Palco interno no braço vertical + marquise na entrada em L voltada ao corredor E/F
    const entranceMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 0.2,
      roughness: 0.5,
    });
    const stageBlock = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 2.2), propMatDark);
    stageBlock.position.set(0, 0.28, -4.2);
    const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.38, 1.4), entranceMat);
    entranceCanopy.position.set(5.2, 1.85, loc.size.depth / 2 + 0.35);
    group.add(stageBlock, entranceCanopy);
    return;
  }

  if (loc.id === 'hall-norte-ef') {
    // Divisórias angulares internas do pórtico central do Bloco Norte
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.3, 3.0), propMatDark);
    wallL.position.set(-1.15, 0.7, 0.2);
    wallL.rotation.y = 0.25;
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.24), propMatDark);
    wallR.position.set(1.25, 0.7, -0.4);
    wallR.rotation.y = -0.55;
    group.add(wallL, wallR);
    return;
  }

  if (loc.propType === 'lab') {
    // Bancadas de laboratório dentro do bloco marrom
    const bench = new THREE.Mesh(new THREE.BoxGeometry(loc.size.width * 0.55, 0.8, 1.2), propMatLight);
    bench.position.set(0, 0.45, 0);
    group.add(bench);
  }
}

// Limites de movimentação do alvo da câmera dentro de todo o Campus Imperial
const CAMPUS_PAN_BOUNDS = {
  minX: -48,
  maxX: 156,
  minZ: -50,
  maxZ: 74,
};

function clampTargetToBounds(v: THREE.Vector3): void {
  v.x = THREE.MathUtils.clamp(v.x, CAMPUS_PAN_BOUNDS.minX, CAMPUS_PAN_BOUNDS.maxX);
  v.z = THREE.MathUtils.clamp(v.z, CAMPUS_PAN_BOUNDS.minZ, CAMPUS_PAN_BOUNDS.maxZ);
}

export const CampusMap3D = forwardRef<CampusMap3DHandle, CampusMap3DProps>(({
  locations,
  filteredIds,
  hasActiveFilterOrSearch,
  selectedLocationId,
  originLocationId,
  destinationLocationId,
  routePoints,
  roofMode,
  viewMode,
  touchMode,
  cameraResetTrigger,
  onSelectLocation,
}, ref) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [originBadgePos, setOriginBadgePos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Referências para comunicação entre props React e loop WebGL sem recriar o renderer
  const roomMeshesRef = useRef<Map<string, { group: THREE.Group; boxMat: THREE.MeshStandardMaterial; ring: THREE.Mesh }>>(new Map());
  const roofGroupRef = useRef<THREE.Group | null>(null);
  const roofMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const routeGroupRef = useRef<THREE.Group | null>(null);
  const routeCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const routeTravelersRef = useRef<THREE.Mesh[]>([]);
  const destBeaconRef = useRef<THREE.Mesh | null>(null);
  const originMarkerRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const animGoalRef = useRef<{
    active: boolean;
    camPos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    camPos: new THREE.Vector3(42, 88, 96),
    target: new THREE.Vector3(42, 0.5, 10),
  });

  // Mantém callbacks e estado atualizados dentro do loop de animação
  const stateRef = useRef({
    locations,
    filteredIds,
    hasActiveFilterOrSearch,
    selectedLocationId,
    originLocationId,
    destinationLocationId,
    hoveredId,
    onSelectLocation,
  });
  stateRef.current = {
    locations,
    filteredIds,
    hasActiveFilterOrSearch,
    selectedLocationId,
    originLocationId,
    destinationLocationId,
    hoveredId,
    onSelectLocation,
  };

  // Expõe controles suaves de câmera para os botões na tela (setas, zoom e rotação)
  useImperativeHandle(ref, () => ({
    panBy: (rightAmount: number, forwardAmount: number) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const baseTarget = (animGoalRef.current.active ? animGoalRef.current.target : controls.target).clone();
      const baseCam = (animGoalRef.current.active ? animGoalRef.current.camPos : camera.position).clone();

      // Calcula direção "frente" e "direita" no chão de acordo com a orientação atual da câmera
      const forward = baseTarget.clone().sub(baseCam);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) {
        forward.set(0, 0, -1);
      } else {
        forward.normalize();
      }
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      const distScale = THREE.MathUtils.clamp(baseCam.distanceTo(baseTarget) / 45, 0.8, 3.5);
      const delta = new THREE.Vector3()
        .addScaledVector(right, rightAmount * distScale)
        .addScaledVector(forward, forwardAmount * distScale);

      const nextTarget = baseTarget.clone().add(delta);
      clampTargetToBounds(nextTarget);
      const actualDelta = nextTarget.clone().sub(baseTarget);

      animGoalRef.current = {
        active: true,
        target: nextTarget,
        camPos: baseCam.add(actualDelta),
      };
    },
    zoomBy: (factor: number) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const baseTarget = (animGoalRef.current.active ? animGoalRef.current.target : controls.target).clone();
      const baseCam = (animGoalRef.current.active ? animGoalRef.current.camPos : camera.position).clone();

      const offset = baseCam.sub(baseTarget);
      const currentDist = offset.length();
      const nextDist = THREE.MathUtils.clamp(
        currentDist * factor,
        controls.minDistance,
        controls.maxDistance
      );
      offset.setLength(nextDist);

      animGoalRef.current = {
        active: true,
        target: baseTarget,
        camPos: baseTarget.clone().add(offset),
      };
    },
    rotateBy: (deltaAzimuth: number) => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const baseTarget = (animGoalRef.current.active ? animGoalRef.current.target : controls.target).clone();
      const baseCam = (animGoalRef.current.active ? animGoalRef.current.camPos : camera.position).clone();

      const offset = baseCam.sub(baseTarget);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaAzimuth);

      animGoalRef.current = {
        active: true,
        target: baseTarget,
        camPos: baseTarget.clone().add(offset),
      };
    },
  }), []);

  // Inicializa cena Three.js uma única vez
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.0011);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(44, width / height, 1.0, 500);
    camera.position.set(42, 88, 96);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.screenSpacePanning = false; // Garante que arrastar mova paralelamente ao chão
    controls.panSpeed = 1.25;
    controls.rotateSpeed = 0.75;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 10;
    controls.maxDistance = 300;
    controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.target.set(42, 0.5, 10);
    controlsRef.current = controls;

    // Cancela voo automático caso o usuário interaja manualmente com toque ou mouse
    const cancelAutoFlight = () => {
      animGoalRef.current.active = false;
    };
    controls.addEventListener('start', cancelAutoFlight);

    // Iluminação equilibrada para realçar cores e sombras suaves em todo o campus
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.3);
    dirLight.position.set(60, 110, 60);
    dirLight.target.position.set(45, 0, 10);
    scene.add(dirLight.target);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 260;
    dirLight.shadow.camera.left = -105;
    dirLight.shadow.camera.right = 115;
    dirLight.shadow.camera.top = 85;
    dirLight.shadow.camera.bottom = -85;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Piso base de todo o Campus Imperial
    const baseGround = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 240),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 })
    );
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.set(48, -0.06, 12);
    baseGround.receiveShadow = true;
    scene.add(baseGround);

    // Gramado base cobrindo todos os espaços abertos internos dentro da cerca do campus
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 });
    const campusLawnPoints: [number, number][] = [
      [-42.5, 65.5],
      [-42.5, -41.0],
      [-34.5, -49.0],
      [141.5, -49.0],
      [141.5, 65.5],
    ];
    const campusLawnShape = new THREE.Shape();
    campusLawnShape.moveTo(campusLawnPoints[0][0], -campusLawnPoints[0][1]);
    for (let i = 1; i < campusLawnPoints.length; i++) {
      campusLawnShape.lineTo(campusLawnPoints[i][0], -campusLawnPoints[i][1]);
    }
    campusLawnShape.closePath();
    const campusLawnGeo = new THREE.ExtrudeGeometry(campusLawnShape, {
      depth: 0.05,
      bevelEnabled: false,
    });
    campusLawnGeo.rotateX(-Math.PI / 2);
    const campusLawnMesh = new THREE.Mesh(campusLawnGeo, grassMat);
    campusLawnMesh.position.y = -0.04; // topo em +0.01
    campusLawnMesh.receiveShadow = true;
    scene.add(campusLawnMesh);

    // Piso pavimentado do pátio interno central (Cantina, Refeitório e Área de Convivência)
    const courtyardSlab = new THREE.Mesh(
      new THREE.BoxGeometry(31, 0.06, 42),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
    );
    courtyardSlab.position.set(0, -0.01, 0.5); // topo em +0.02
    courtyardSlab.receiveShadow = true;
    scene.add(courtyardSlab);

    // Estacionamento principal unificado (cinza escuro, sem sobreposições) + canteiro divisor
    const parkingFloorMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.92 });
    const parkingLineMat = new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.75 });
    const medianMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85 });

    // Polígono único alinhado unindo via principal + bolsão norte + extensão sobre Bloco L + braço ao lado de N6
    const parkingPoints: [number, number][] = [
      [19.5, -47.0],
      [125.5, -47.0],
      [125.5, -24.0],
      [113.5, -24.0],
      [113.5, -35.0],
      [58.5, -35.0],
      [58.5, 65.5],
      [41.5, 65.5],
      [41.5, -39.0],
      [19.5, -39.0],
    ];
    const parkingShape = new THREE.Shape();
    parkingShape.moveTo(parkingPoints[0][0], -parkingPoints[0][1]);
    for (let i = 1; i < parkingPoints.length; i++) {
      parkingShape.lineTo(parkingPoints[i][0], -parkingPoints[i][1]);
    }
    parkingShape.closePath();

    const parkingGeo = new THREE.ExtrudeGeometry(parkingShape, { depth: 0.06, bevelEnabled: false });
    parkingGeo.rotateX(-Math.PI / 2);
    const parkingMesh = new THREE.Mesh(parkingGeo, parkingFloorMat);
    parkingMesh.position.y = -0.02;
    parkingMesh.receiveShadow = true;
    scene.add(parkingMesh);

    const parkingOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(parkingGeo),
      parkingLineMat
    );
    parkingOutline.position.copy(parkingMesh.position);
    scene.add(parkingOutline);

    // Cerca perimetral envolvendo todo o campus (aberta apenas na Escadaria e no Estacionamento)
    const fenceGroup = new THREE.Group();
    const fencePlinthMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    const fencePostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55 });
    const fenceRailMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 });
    const gatePillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });

    const sharedPostGeo = new THREE.BoxGeometry(0.26, 1.9, 0.26);
    const sharedGateGeo = new THREE.BoxGeometry(0.55, 2.35, 0.55);

    const addFenceSegment = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      gateStart = false,
      gateEnd = false
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angleY = -Math.atan2(dz, dx);
      const midX = (x1 + x2) / 2;
      const midZ = (z1 + z2) / 2;

      // Mureta baixa contínua de base
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(len, 0.36, 0.36), fencePlinthMat);
      plinth.position.set(midX, 0.14, midZ);
      plinth.rotation.y = angleY;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      fenceGroup.add(plinth);

      // Barras metálicas horizontais (superior e intermediária)
      for (const railY of [0.95, 1.65]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.12), fenceRailMat);
        rail.position.set(midX, railY, midZ);
        rail.rotation.y = angleY;
        fenceGroup.add(rail);
      }

      // Mourões / hastes verticais ao longo do segmento
      const steps = Math.max(2, Math.round(len / 4.5));
      for (let i = 0; i <= steps; i++) {
        const isStart = i === 0;
        const isEnd = i === steps;
        const t = i / steps;
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const isGate = (isStart && gateStart) || (isEnd && gateEnd);
        const post = new THREE.Mesh(
          isGate ? sharedGateGeo : sharedPostGeo,
          isGate ? gatePillarMat : fencePostMat
        );
        post.position.set(px, isGate ? 1.15 : 0.92, pz);
        post.castShadow = true;
        fenceGroup.add(post);
      }
    };

    // Contorno completo: Oeste -> Chanfro Noroeste -> Norte -> Leste -> Sul (com 2 aberturas)
    addFenceSegment(-42.5, 65.5, -42.5, -41.0);
    addFenceSegment(-42.5, -41.0, -34.5, -49.0);
    addFenceSegment(-34.5, -49.0, 141.5, -49.0);
    addFenceSegment(141.5, -49.0, 141.5, 65.5);
    // Trecho Sul-Leste (borda leste até entrada leste do estacionamento em x = 58.5)
    addFenceSegment(141.5, 65.5, 58.5, 65.5, false, true);
    // Trecho Sul-Central (borda oeste do estacionamento x = 41.5 até lado direito da Escadaria x = 13.5)
    addFenceSegment(41.5, 65.5, 13.5, 65.5, true, true);
    // Trecho Sul-Oeste (lado esquerdo da Escadaria x = -11.5 até canto oeste x = -42.5)
    addFenceSegment(-11.5, 65.5, -42.5, 65.5, true, false);

    scene.add(fenceGroup);

    for (const zone of CAMPUS_GROUND_ZONES) {
      const mat = zone.kind === 'road-median' ? medianMat : parkingFloorMat;
      const height = zone.kind === 'road-median' ? 0.22 : 0.06;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(zone.size.width, height, zone.size.depth),
        mat
      );
      mesh.position.set(zone.position.x, height / 2 - 0.02, zone.position.z);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }

    // Canteiros de grama internos do pátio central (sobre o piso central)
    for (const patch of GRASS_PATCHES) {
      const grass = new THREE.Mesh(
        new THREE.BoxGeometry(patch.size.width, 0.08, patch.size.depth),
        grassMat
      );
      grass.position.set(patch.position.x, 0.01, patch.position.z);
      grass.receiveShadow = true;
      scene.add(grass);
    }

    // Pracinha circular de concreto visível na foto de satélite (referência do pátio)
    const plazaGroup = new THREE.Group();
    const plazaDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(LANDMARKS.circularPlaza.radius, LANDMARKS.circularPlaza.radius, 0.1, 32),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    plazaDisc.receiveShadow = true;
    const plazaRing = new THREE.Mesh(
      new THREE.TorusGeometry(LANDMARKS.circularPlaza.radius - 0.18, 0.14, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 })
    );
    plazaRing.rotation.x = Math.PI / 2;
    plazaRing.position.y = 0.07;
    plazaGroup.add(plazaDisc, plazaRing);
    plazaGroup.position.set(
      LANDMARKS.circularPlaza.x,
      LANDMARKS.circularPlaza.y,
      LANDMARKS.circularPlaza.z
    );
    scene.add(plazaGroup);

    // Todas as passarelas e corredores com altura acima dos pisos base e leve escalonamento para evitar Z-fighting
    const walkwayMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.85,
    });

    WALKWAY_SEGMENTS.forEach((seg, idx) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(seg.size.width, 0.09, seg.size.depth),
        walkwayMat
      );
      mesh.position.set(seg.position.x, 0.058 + idx * 0.0004, seg.position.z);
      if (seg.rotationY) {
        mesh.rotation.y = seg.rotationY;
      }
      mesh.receiveShadow = true;
      scene.add(mesh);
    });

    // Sala fechada logo atrás/abaixo do Palco (conforme anotação do usuário)
    const closedRoomGeo = new THREE.BoxGeometry(
      LANDMARKS.closedRoomBehindStage.width,
      LANDMARKS.closedRoomBehindStage.height,
      LANDMARKS.closedRoomBehindStage.depth
    );
    const closedRoomMesh = new THREE.Mesh(
      closedRoomGeo,
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 })
    );
    closedRoomMesh.position.set(
      LANDMARKS.closedRoomBehindStage.x,
      LANDMARKS.closedRoomBehindStage.y,
      LANDMARKS.closedRoomBehindStage.z
    );
    closedRoomMesh.castShadow = true;
    closedRoomMesh.receiveShadow = true;
    scene.add(closedRoomMesh);

    const closedRoomEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(closedRoomGeo),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.65 })
    );
    closedRoomEdges.position.copy(closedRoomMesh.position);
    scene.add(closedRoomEdges);

    // Árvores estilizadas do pátio
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }),
    ];

    TREE_SPOTS.forEach((tree, idx) => {
      const treeGroup = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 1.9, 8), trunkMat);
      trunk.position.y = 0.95;
      trunk.castShadow = true;
      treeGroup.add(trunk);

      const mainCrown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.45, 1),
        leafMats[idx % leafMats.length]
      );
      mainCrown.position.y = 2.65;
      mainCrown.castShadow = true;
      treeGroup.add(mainCrown);

      const subCrown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.0, 1),
        leafMats[(idx + 1) % leafMats.length]
      );
      subCrown.position.set(0.65, 2.25, 0.45);
      subCrown.castShadow = true;
      treeGroup.add(subCrown);

      treeGroup.position.set(tree.position.x, 0, tree.position.z);
      treeGroup.scale.setScalar(tree.scale);
      scene.add(treeGroup);
    });

    // Salas e áreas interativas
    const interactiveMeshes: THREE.Object3D[] = [];
    const roomEntries = new Map<
      string,
      { group: THREE.Group; boxMat: THREE.MeshStandardMaterial; ring: THREE.Mesh }
    >();

    for (const loc of MAP_LOCATIONS) {
      const roomGroup = new THREE.Group();
      roomGroup.position.set(loc.position.x, loc.position.y, loc.position.z);

      // Bloco principal colorido (áreas planas no chão ou edifícios)
      const isHallFloor = loc.id === 'refeitorio';
      const isFlatZone =
        isHallFloor ||
        loc.propType === 'field' ||
        loc.propType === 'court' ||
        loc.propType === 'parking' ||
        loc.propType === 'stairs';
      const boxHeight = isFlatZone ? loc.size.height : loc.size.height * 0.72;

      let boxGeo: THREE.BufferGeometry;
      let yOffset = boxHeight / 2 + 0.04;
      if (loc.id === 'auditorio-principal') {
        // Auditório com pescoço traseiro retangular (palco encostado na Biblioteca) e plateia trapezoidal
        const hwBot = loc.size.width / 2;
        const hwNeck = 5.3;
        const hd = loc.size.depth / 2;
        const shoulderY = hd - 2.9;
        const shape = new THREE.Shape();
        shape.moveTo(-hwBot, -hd);
        shape.lineTo(hwBot, -hd);
        shape.lineTo(hwNeck, shoulderY);
        shape.lineTo(hwNeck, hd);
        shape.lineTo(-hwNeck, hd);
        shape.lineTo(-hwNeck, shoulderY);
        shape.closePath();
        boxGeo = new THREE.ExtrudeGeometry(shape, { depth: boxHeight, bevelEnabled: false });
        boxGeo.rotateX(-Math.PI / 2);
        yOffset = 0.04;
      } else if (loc.id === 'biblioteca') {
        // Salão Oeste da Biblioteca + corredor inferior interligando à Ala Leste sob as salas centrais
        const hw = loc.size.width / 2;
        const hd = loc.size.depth / 2;
        const shape = new THREE.Shape();
        shape.moveTo(-hw, -hd);
        shape.lineTo(9.9, -hd);
        shape.lineTo(9.9, 1.1);
        shape.lineTo(7.55, 1.1);
        shape.lineTo(7.55, -0.1);
        shape.lineTo(hw, -0.1);
        shape.lineTo(hw, hd);
        shape.lineTo(-hw, hd);
        shape.closePath();
        boxGeo = new THREE.ExtrudeGeometry(shape, { depth: boxHeight, bevelEnabled: false });
        boxGeo.rotateX(-Math.PI / 2);
        yOffset = 0.04;
      } else if (loc.id === 'salao-entrada') {
        // Salão de Entrada com recuo inferior esquerdo (recepção voltada à escadaria)
        const hw = loc.size.width / 2;
        const hd = loc.size.depth / 2;
        const shape = new THREE.Shape();
        shape.moveTo(-hw, -hd - 1.7);
        shape.lineTo(-2.6, -hd - 1.7);
        shape.lineTo(-2.6, -hd);
        shape.lineTo(hw, -hd);
        shape.lineTo(hw, hd);
        shape.lineTo(-hw, hd);
        shape.closePath();
        boxGeo = new THREE.ExtrudeGeometry(shape, { depth: boxHeight, bevelEnabled: false });
        boxGeo.rotateX(-Math.PI / 2);
        yOffset = 0.04;
      } else if (loc.id === 'escadaria-principal') {
        // Base trapezoidal da Escadaria (abre em leque em direção à Av. dos Ingás)
        const hwBot = loc.size.width / 2;
        const hwTop = 7.6;
        const hd = loc.size.depth / 2;
        const shape = new THREE.Shape();
        shape.moveTo(-hwBot, -hd);
        shape.lineTo(hwBot, -hd);
        shape.lineTo(hwTop, hd);
        shape.lineTo(-hwTop, hd);
        shape.closePath();
        boxGeo = new THREE.ExtrudeGeometry(shape, { depth: boxHeight, bevelEnabled: false });
        boxGeo.rotateX(-Math.PI / 2);
        yOffset = 0.04;
      } else if (loc.id === 'sala-n-s2') {
        // Sala do Bloco N com canto superior direito chanfrado junto à saída sul
        const hw = loc.size.width / 2;
        const hd = loc.size.depth / 2;
        const cut = 1.25;
        const shape = new THREE.Shape();
        shape.moveTo(-hw, -hd);
        shape.lineTo(hw, -hd);
        shape.lineTo(hw, hd - cut);
        shape.lineTo(hw - cut, hd);
        shape.lineTo(-hw, hd);
        shape.closePath();
        boxGeo = new THREE.ExtrudeGeometry(shape, { depth: boxHeight, bevelEnabled: false });
        boxGeo.rotateX(-Math.PI / 2);
        yOffset = 0.04;
      } else if (loc.id === 'mini-auditorio') {
        // Mini Auditório em L na extremidade noroeste com entrada voltada ao corredor E/F
        const hw = loc.size.width / 2;
        const hd = loc.size.depth / 2;
        const shape = new THREE.Shape();
        shape.moveTo(-hw, -hd);
        shape.lineTo(hw + 5.2, -hd);
        shape.lineTo(hw + 5.2, -hd + 2.5);
        shape.lineTo(hw, -hd + 2.5);
        shape.lineTo(hw, hd);
        shape.lineTo(-hw, hd);
        shape.closePath();
        boxGeo = new THREE.ExtrudeGeometry(shape, { depth: boxHeight, bevelEnabled: false });
        boxGeo.rotateX(-Math.PI / 2);
        yOffset = 0.04;
      } else if (loc.id === 'sala-n-l1') {
        // Sala leste do Bloco N com canto superior esquerdo chanfrado voltado para o hall
        const hw = loc.size.width / 2;
        const hd = loc.size.depth / 2;
        const cut = 1.25;
        const shape = new THREE.Shape();
        shape.moveTo(-hw, -hd);
        shape.lineTo(hw, -hd);
        shape.lineTo(hw, hd);
        shape.lineTo(-hw + cut, hd);
        shape.lineTo(-hw, hd - cut);
        shape.closePath();
        boxGeo = new THREE.ExtrudeGeometry(shape, { depth: boxHeight, bevelEnabled: false });
        boxGeo.rotateX(-Math.PI / 2);
        yOffset = 0.04;
      } else {
        boxGeo = new THREE.BoxGeometry(loc.size.width, boxHeight, loc.size.depth);
      }

      const isInvisibleParkingOverlay =
        loc.id === 'estacionamento-sul' || loc.id === 'estacionamento-norte';
      const isMotoParking = loc.id === 'estacionamento-moto';

      const boxMat = new THREE.MeshStandardMaterial({
        color: isMotoParking
          ? new THREE.Color(0x3b4252)
          : new THREE.Color(getRoomDisplayColor(loc)),
        roughness: 0.48,
        metalness: 0.08,
        transparent: true,
        opacity: isInvisibleParkingOverlay
          ? 0
          : isHallFloor
          ? 0.36
          : isMotoParking
          ? 0.96
          : isFlatZone
          ? 0.96
          : 0.9,
        depthWrite: !isHallFloor && !isInvisibleParkingOverlay,
      });

      const boxMesh = new THREE.Mesh(boxGeo, boxMat);
      boxMesh.position.y = yOffset;
      boxMesh.castShadow = !isFlatZone;
      boxMesh.receiveShadow = true;
      boxMesh.userData = { locationId: loc.id };
      roomGroup.add(boxMesh);
      interactiveMeshes.push(boxMesh);

      if (isMotoParking) {
        const motoOutline = new THREE.LineSegments(
          new THREE.EdgesGeometry(boxGeo),
          parkingLineMat
        );
        motoOutline.position.copy(boxMesh.position);
        roomGroup.add(motoOutline);
      }

      // Moldura branca de borda superior (estilo planta baixa arquitetônica)
      if (!isFlatZone) {
        const edges = new THREE.EdgesGeometry(boxGeo);
        const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
        const wireframe = new THREE.LineSegments(edges, lineMat);
        wireframe.position.copy(boxMesh.position);
        roomGroup.add(wireframe);
      }

      // Mobília interna estilizada
      populateRoomInterior(roomGroup, loc);

      // Anel de destaque no chão ao selecionar a sala
      const ringGeo = new THREE.RingGeometry(
        Math.max(loc.size.width, loc.size.depth) * 0.52,
        Math.max(loc.size.width, loc.size.depth) * 0.6,
        32
      );
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.13;
      roomGroup.add(ring);

      scene.add(roomGroup);
      roomEntries.set(loc.id, { group: roomGroup, boxMat, ring });
    }
    roomMeshesRef.current = roomEntries;

    // Coberturas / Telhados dos pavilhões (alternáveis pelo usuário)
    const roofGroup = new THREE.Group();
    const roofMaterials: THREE.MeshStandardMaterial[] = [];
    for (const wing of ROOF_WINGS) {
      const ridgeHeight = Math.min(1.55, Math.max(0.45, Math.min(wing.size.width, wing.size.depth) * 0.25));
      const roofGeom = createGableRoofGeometry(
        wing.size.width,
        wing.size.depth,
        ridgeHeight,
        wing.ridgeAxis
      );
      const roofMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.6,
        metalness: 0.05,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      });
      const roofMesh = new THREE.Mesh(roofGeom, roofMat);
      roofMesh.position.set(wing.position.x, wing.size.elevation, wing.position.z);
      if (wing.rotationY) {
        roofMesh.rotation.y = wing.rotationY;
      }
      roofGroup.add(roofMesh);
      roofMaterials.push(roofMat);
    }
    scene.add(roofGroup);
    roofGroupRef.current = roofGroup;
    roofMaterialsRef.current = roofMaterials;

    // Grupo dinâmico para rota ativa e marcador de origem ("Você está aqui")
    const routeGroup = new THREE.Group();
    scene.add(routeGroup);
    routeGroupRef.current = routeGroup;

    const originGroup = new THREE.Group();
    const originPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.22, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 })
    );
    originPin.position.y = 0.16;
    const originPulse = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 1.05, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    originPulse.rotation.x = -Math.PI / 2;
    originPulse.position.y = 0.18;
    const originStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.35, 10),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.7 })
    );
    originStem.position.y = 0.85;
    const originHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.0 })
    );
    originHead.position.y = 1.6;
    originGroup.add(originPin, originPulse, originStem, originHead);
    originGroup.position.set(0, 0, 2.65);
    scene.add(originGroup);
    originMarkerRef.current = originGroup;

    // Raycaster para clique e hover nas salas 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const getHitLocationId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.locationId as string) ?? null;
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const hitId = getHitLocationId(e.clientX, e.clientY);
      setHoveredId((prev) => (prev === hitId ? prev : hitId));
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (moved > 6) return; // Usuário arrastou a câmera, não foi clique
      const hitId = getHitLocationId(e.clientX, e.clientY);
      stateRef.current.onSelectLocation(hitId);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Responsividade ao redimensionar tela
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Loop de renderização e projeção dos rótulos HTML
    let frameId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    const prevTarget = new THREE.Vector3();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Voo suave da câmera até o alvo selecionado ou enquadramento da rota
      if (animGoalRef.current.active) {
        camera.position.lerp(animGoalRef.current.camPos, 0.09);
        controls.target.lerp(animGoalRef.current.target, 0.09);
        if (
          camera.position.distanceTo(animGoalRef.current.camPos) < 0.15 &&
          controls.target.distanceTo(animGoalRef.current.target) < 0.1
        ) {
          animGoalRef.current.active = false;
        }
      }

      controls.update();

      // Mantém o alvo da câmera dentro dos limites do campus para não perder o mapa
      prevTarget.copy(controls.target);
      clampTargetToBounds(controls.target);
      if (!prevTarget.equals(controls.target)) {
        camera.position.add(controls.target.clone().sub(prevTarget));
      }

      // Anima marcador de origem ("Você está aqui")
      if (originMarkerRef.current) {
        const pulseMesh = originMarkerRef.current.children[1] as THREE.Mesh;
        const s = 1 + 0.26 * Math.sin(elapsed * 3.2);
        pulseMesh.scale.set(s, s, 1);
      }

      // Anima esferas de fluxo percorrendo a rota da origem até o destino
      if (routeCurveRef.current && routeTravelersRef.current.length > 0) {
        const curve = routeCurveRef.current;
        const count = routeTravelersRef.current.length;
        routeTravelersRef.current.forEach((traveler, idx) => {
          const t = ((elapsed * 0.26) + idx / count) % 1;
          const pt = curve.getPointAt(t);
          traveler.position.copy(pt);
          traveler.position.y += 0.12;
        });
      }

      // Pulsa marcador de destino na porta da sala
      if (destBeaconRef.current) {
        destBeaconRef.current.rotation.y = elapsed * 2.2;
        destBeaconRef.current.position.y = 1.05 + 0.18 * Math.sin(elapsed * 3.5);
      }

      // Atualiza destaque visual das salas (hover, seleção, filtro e rota)
      const {
        filteredIds: fIds,
        selectedLocationId: selId,
        originLocationId: origId,
        destinationLocationId: destId,
        hoveredId: hovId,
      } = stateRef.current;

      roomEntries.forEach((entry, id) => {
        const isSel = id === selId;
        const isOrig = id === origId;
        const isDest = id === destId;
        const isHov = id === hovId;
        const isDimmed =
          stateRef.current.hasActiveFilterOrSearch && !fIds.has(id) && !isOrig && !isDest;

        const isHiddenParkingMarker =
          id === 'estacionamento-sul' || id === 'estacionamento-norte';
        const baseOpacity = isHiddenParkingMarker
          ? 0
          : id === 'refeitorio'
          ? 0.36
          : 0.9;
        entry.boxMat.emissive.setHex(
          isDest ? 0x22c55e : isOrig ? 0x38bdf8 : isSel ? 0xffffff : isHov ? 0x94a3b8 : 0x000000
        );
        entry.boxMat.emissiveIntensity = isDest || isOrig ? 0.28 : isSel ? 0.24 : isHov ? 0.12 : 0;
        entry.boxMat.opacity = isHiddenParkingMarker ? 0 : isDimmed ? 0.2 : baseOpacity;

        const targetScaleY = isSel || isDest ? 1.08 + 0.03 * Math.sin(elapsed * 4) : isHov ? 1.04 : 1;
        entry.group.scale.y = THREE.MathUtils.lerp(entry.group.scale.y, targetScaleY, 0.15);

        const ringMat = entry.ring.material as THREE.MeshBasicMaterial;
        if (isDest) {
          ringMat.color.setHex(0x4ade80);
          ringMat.opacity = 0.72 + 0.25 * Math.sin(elapsed * 4);
        } else if (isOrig) {
          ringMat.color.setHex(0x38bdf8);
          ringMat.opacity = 0.68 + 0.25 * Math.sin(elapsed * 4);
        } else if (isSel) {
          ringMat.color.setHex(0xffffff);
          ringMat.opacity = 0.65 + 0.25 * Math.sin(elapsed * 4);
        } else {
          ringMat.opacity = 0;
        }
      });

      renderer.render(scene, camera);

      // Projeta posição 3D das salas para coordenadas 2D da tela (badges HTML nítidos)
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const camDist = camera.position.distanceTo(controls.target);
      const showOnlyMajorLandmarks =
        camDist > 98 && !stateRef.current.hasActiveFilterOrSearch;

      const rawLabels: (ProjectedLabel & { priority: number })[] = [];

      for (const loc of stateRef.current.locations) {
        const isSel = loc.id === selId;
        const isOrig = loc.id === origId;
        const isDest = loc.id === destId;
        const isDimmed =
          stateRef.current.hasActiveFilterOrSearch && !fIds.has(loc.id) && !isOrig && !isDest;

        // No zoom bem afastado, mostra apenas marcos principais + origem/destino/selecionado para evitar poluição visual
        if (showOnlyMajorLandmarks && !loc.isMajorLandmark && !isSel && !isOrig && !isDest) {
          continue;
        }

        projVec.set(loc.position.x, loc.size.height + 0.6, loc.position.z);
        projVec.project(camera);

        const inFront = projVec.z < 1 && projVec.z > -1;
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;

        const priority =
          isSel || isDest || isOrig
            ? 3
            : loc.isMajorLandmark || !isDimmed
            ? 2
            : 1;

        const onScreen =
          priority === 3
            ? inFront && sx >= -40 && sx <= w + 40 && sy >= -40 && sy <= h + 40
            : inFront && sx >= 48 && sx <= w - 48 && sy >= 44 && sy <= h - 44;

        rawLabels.push({
          id: loc.id,
          name: loc.shortName || loc.name,
          color: loc.color,
          x: sx,
          y: sy,
          visible: onScreen,
          isSelected: isSel,
          isOrigin: isOrig,
          isDestination: isDest,
          isDimmed,
          priority,
        });
      }

      // Evita sobreposição excessiva de rótulos em todas as telas
      const placedBoxes: { left: number; right: number; top: number; bottom: number }[] = [];
      const sorted = [...rawLabels].sort((a, b) => b.priority - a.priority);
      const visibleIds = new Set<string>();

      for (const item of sorted) {
        if (!item.visible) continue;
        const estW = Math.min(140, item.name.length * 6.5 + (item.isOrigin || item.isDestination ? 58 : 26));
        const estH = 22;
        const box = {
          left: item.x - estW / 2,
          right: item.x + estW / 2,
          top: item.y - estH,
          bottom: item.y,
        };

        const overlaps = placedBoxes.some(
          (b) =>
            box.left < b.right + 6 &&
            box.right > b.left - 6 &&
            box.top < b.bottom + 5 &&
            box.bottom > b.top - 5
        );

        if (item.priority === 3 || !overlaps) {
          if (item.priority === 3) {
            const halfMargin = Math.min(92, estW / 2 + 10);
            item.x = THREE.MathUtils.clamp(item.x, halfMargin, Math.max(halfMargin, w - halfMargin));
          }
          placedBoxes.push(box);
          visibleIds.add(item.id);
        }
      }

      for (const item of rawLabels) {
        if (!visibleIds.has(item.id)) {
          item.visible = false;
        }
      }

      setLabels(rawLabels);

      // Projeta badge flutuante "Você" quando a origem é o Centro do Pátio
      if (origId === 'centro-patio' && originMarkerRef.current) {
        projVec.set(
          originMarkerRef.current.position.x,
          1.95,
          originMarkerRef.current.position.z
        );
        projVec.project(camera);
        const inFront = projVec.z < 1 && projVec.z > -1;
        const sx = (projVec.x * 0.5 + 0.5) * w;
        const sy = (-projVec.y * 0.5 + 0.5) * h;
        setOriginBadgePos({
          x: sx,
          y: sy,
          visible: inFront && sx >= 0 && sx <= w && sy >= 0 && sy <= h,
        });
      } else {
        setOriginBadgePos((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', cancelAutoFlight);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sincroniza modo de toque com 1 dedo (Mover mapa vs Girar câmera)
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.touches.ONE = touchMode === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
    controls.mouseButtons = {
      LEFT: touchMode === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: touchMode === 'pan' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    };
  }, [touchMode]);

  // Atualiza visibilidade/transparência dos telhados
  useEffect(() => {
    if (!roofGroupRef.current) return;
    if (roofMode === 'open') {
      roofGroupRef.current.visible = false;
      return;
    }
    roofGroupRef.current.visible = true;
    const isSolid = roofMode === 'solid';
    for (const mat of roofMaterialsRef.current) {
      mat.transparent = !isSolid;
      mat.opacity = isSolid ? 0.96 : 0.2;
      mat.depthWrite = isSolid;
      mat.needsUpdate = true;
    }
  }, [roofMode]);

  // Atualiza marcador de origem ("Onde estou")
  useEffect(() => {
    if (!originMarkerRef.current) return;
    if (originLocationId === 'centro-patio') {
      originMarkerRef.current.position.set(0, 0, 2.65);
    } else {
      const originLoc = locations.find((l) => l.id === originLocationId);
      if (originLoc) {
        originMarkerRef.current.position.set(
          originLoc.entrancePosition.x,
          0,
          originLoc.entrancePosition.z
        );
      }
    }
  }, [originLocationId, locations]);

  // Desenha a rota luminosa pelos corredores + bolinhas animadas indicando o sentido
  useEffect(() => {
    const group = routeGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
    routeCurveRef.current = null;
    routeTravelersRef.current = [];
    destBeaconRef.current = null;

    if (routePoints.length < 2) return;

    const vectors = routePoints.map((p) => new THREE.Vector3(p.x, p.y + 0.14, p.z));
    const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.12);
    routeCurveRef.current = curve;

    // Borda escura sob o caminho para destacar bem contra o piso claro dos corredores
    const outlineGeo = new THREE.TubeGeometry(curve, Math.max(28, vectors.length * 10), 0.3, 8, false);
    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.75,
    });
    group.add(new THREE.Mesh(outlineGeo, outlineMat));

    // Tubo principal luminoso da rota
    const tubeGeo = new THREE.TubeGeometry(curve, Math.max(28, vectors.length * 10), 0.19, 10, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    group.add(new THREE.Mesh(tubeGeo, tubeMat));

    // Esferas amarelas animadas percorrendo o trajeto da origem até o destino
    const travelerGeo = new THREE.SphereGeometry(0.24, 12, 12);
    const travelerMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.1,
    });
    const travelers: THREE.Mesh[] = [];
    const travelerCount = 5;
    for (let i = 0; i < travelerCount; i++) {
      const mesh = new THREE.Mesh(travelerGeo, travelerMat);
      group.add(mesh);
      travelers.push(mesh);
    }
    routeTravelersRef.current = travelers;

    // Marcador de destino na porta da sala selecionada
    const endPt = vectors[vectors.length - 1];
    const destRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.9, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    destRing.rotation.x = -Math.PI / 2;
    destRing.position.set(endPt.x, 0.2, endPt.z);
    group.add(destRing);

    const destBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x22c55e,
        emissiveIntensity: 1.0,
      })
    );
    destBeacon.position.set(endPt.x, 1.05, endPt.z);
    group.add(destBeacon);
    destBeaconRef.current = destBeacon;
  }, [routePoints]);

  // Enquadra a câmera: afasta para mostrar toda a rota quando ativa, ou foca suavemente
  useEffect(() => {
    const container = mountRef.current;
    const w = container?.clientWidth || window.innerWidth;
    const h = container?.clientHeight || window.innerHeight;
    const aspect = Math.max(0.45, w / h);
    const isPortrait = aspect < 0.8;

    // Prioridade 1: Rota ativa -> AFASTA a câmera para enquadrar origem, trajeto e destino
    if (routePoints.length >= 2) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;

      const expandBounds = (x: number, z: number, pad = 0) => {
        if (x - pad < minX) minX = x - pad;
        if (x + pad > maxX) maxX = x + pad;
        if (z - pad < minZ) minZ = z - pad;
        if (z + pad > maxZ) maxZ = z + pad;
      };

      for (const pt of routePoints) {
        expandBounds(pt.x, pt.z, 1.5);
      }

      // Inclui os blocos físicos e rótulos da origem e do destino no enquadramento
      const originLoc = locations.find((l) => l.id === originLocationId);
      if (originLoc) {
        expandBounds(originLoc.position.x, originLoc.position.z, 3.2);
      }
      const destLoc = destinationLocationId
        ? locations.find((l) => l.id === destinationLocationId)
        : null;
      if (destLoc) {
        expandBounds(destLoc.position.x, destLoc.position.z, 3.2);
      }

      const centerX = (minX + maxX) / 2;
      const centerZ = (minZ + maxZ) / 2;
      const spanX = Math.max(maxX - minX, 14);
      const spanZ = Math.max(maxZ - minZ, 14);

      const vFovRad = THREE.MathUtils.degToRad(44);
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);
      const distForZ = (spanZ * 1.55) / (2 * Math.tan(vFovRad / 2));
      const distForX = (spanX * (isPortrait ? 1.42 : 1.45)) / (2 * Math.tan(hFovRad / 2));
      const fitDist = THREE.MathUtils.clamp(Math.max(distForZ, distForX, 42), 42, 285);

      if (viewMode === '2d') {
        animGoalRef.current = {
          active: true,
          target: new THREE.Vector3(centerX, 0, centerZ),
          camPos: new THREE.Vector3(centerX, fitDist * 1.08, centerZ + 0.01),
        };
      } else {
        animGoalRef.current = {
          active: true,
          target: new THREE.Vector3(centerX, 0.5, centerZ),
          camPos: new THREE.Vector3(centerX, fitDist * 0.72, centerZ + fitDist * 0.7),
        };
      }
      return;
    }

    // Prioridade 2: Sala selecionada para inspeção (aproximação moderada mantendo contexto)
    if (selectedLocationId) {
      const targetLoc = locations.find((l) => l.id === selectedLocationId);
      if (targetLoc) {
        const { x, z } = targetLoc.position;
        if (viewMode === '2d') {
          animGoalRef.current = {
            active: true,
            target: new THREE.Vector3(x, 0, z),
            camPos: new THREE.Vector3(x, isPortrait ? 44 : 34, z + 0.01),
          };
        } else {
          const offsetX = x < -8 ? 8 : x > 8 ? -8 : 0;
          animGoalRef.current = {
            active: true,
            target: new THREE.Vector3(x, 0.8, z),
            camPos: new THREE.Vector3(x + offsetX, isPortrait ? 28 : 22, z + (isPortrait ? 28 : 22)),
          };
        }
        return;
      }
    }

    // Prioridade 3: Visão geral de todo o Campus Imperial
    if (viewMode === '2d') {
      animGoalRef.current = {
        active: true,
        target: new THREE.Vector3(52, 0, 10),
        camPos: new THREE.Vector3(52, isPortrait ? 270 : 178, 10.01),
      };
    } else {
      animGoalRef.current = {
        active: true,
        target: new THREE.Vector3(52, 0.5, 10),
        camPos: new THREE.Vector3(52, isPortrait ? 185 : 114, isPortrait ? 195 : 128),
      };
    }
  }, [
    routePoints,
    selectedLocationId,
    originLocationId,
    destinationLocationId,
    viewMode,
    cameraResetTrigger,
    locations,
  ]);

  const hasActiveRoute = Boolean(destinationLocationId && routePoints.length >= 2);

  return (
    <div className="map-canvas-wrapper">
      <div ref={mountRef} className="map-canvas" />

      {/* Camada de rótulos HTML projetados sobre o mapa 3D */}
      <div className="map-labels-layer" aria-hidden="false">
        {originLocationId === 'centro-patio' && originBadgePos.visible && (
          <div
            className="origin-floating-badge"
            style={{
              transform: `translate3d(${originBadgePos.x}px, ${originBadgePos.y}px, 0) translate(-50%, -100%)`,
            }}
          >
            Você
          </div>
        )}

        {labels.map((lbl) => {
          if (!lbl.visible) return null;
          return (
            <button
              key={lbl.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectLocation(lbl.id);
              }}
              className={`map-pin ${lbl.isSelected ? 'is-selected' : ''} ${
                lbl.isOrigin ? 'is-origin' : ''
              } ${lbl.isDestination && hasActiveRoute ? 'is-destination' : ''} ${
                lbl.isDimmed ? 'is-dimmed' : ''
              }`}
              style={{
                transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)`,
              }}
            >
              <span className="map-pin-dot" style={{ backgroundColor: lbl.color }} />
              <span className="map-pin-text">{lbl.name}</span>
              {lbl.isOrigin && (
                <span className="map-pin-role is-origin-tag">Você</span>
              )}
              {lbl.isDestination && hasActiveRoute && (
                <span className="map-pin-role is-dest-tag">Destino</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});

CampusMap3D.displayName = 'CampusMap3D';
