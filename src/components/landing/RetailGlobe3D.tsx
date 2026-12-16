import { Layers, MessageSquareText, RotateCcw, Sparkles, Store } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface GlobeHotspotMeta {
  id: string;
  label: string;
  category: string;
  signal: string;
  routeTarget: string;
  lat: number;
  lon: number;
  altitude?: number;
  type:
    | 'grocery'
    | 'supermarket'
    | 'fashion'
    | 'mall'
    | 'electronics'
    | 'pharmacy'
    | 'review'
    | 'bubble'
    | 'inventory'
    | 'ai'
    | 'analytics';
}

const GLOBE_HOTSPOTS: GlobeHotspotMeta[] = [
  {
    id: 'grocery',
    label: 'Fresh Grocery Corner',
    category: 'Neighborhood Grocery',
    signal: '"Dairy chiller warm near aisle 3"',
    routeTarget: 'Store Operations · Critical',
    lat: 18,
    lon: 14,
    type: 'grocery',
  },
  {
    id: 'supermarket',
    label: 'Metro Supermarket Hub',
    category: 'Hypermarket & Checkout',
    signal: '"Long billing queue at counters 2–5"',
    routeTarget: 'Store Operations · High',
    lat: -14,
    lon: 72,
    type: 'supermarket',
  },
  {
    id: 'fashion',
    label: 'Apparel & Fashion Store',
    category: 'Fashion & Clothing',
    signal: '"Missing medium sizes on festive rack"',
    routeTarget: 'Merchandising · Medium',
    lat: 26,
    lon: 132,
    type: 'fashion',
  },
  {
    id: 'mall',
    label: 'Flagship Shopping Mall',
    category: 'Multi-Store Pavilion',
    signal: '"Parking scanner down on B1 exit"',
    routeTarget: 'Store Operations · High',
    lat: -20,
    lon: -158,
    type: 'mall',
  },
  {
    id: 'electronics',
    label: 'Smart Electronics Outlet',
    category: 'Consumer Electronics',
    signal: '"POS card & receipt printer offline"',
    routeTarget: 'Digital & IT · High',
    lat: 22,
    lon: -88,
    type: 'electronics',
  },
  {
    id: 'pharmacy',
    label: 'CarePlus Pharmacy',
    category: 'Pharmacy & Wellness',
    signal: '"Cold-chain cabinet alert checked"',
    routeTarget: 'Supply Chain · High',
    lat: -10,
    lon: -32,
    type: 'pharmacy',
  },
  {
    id: 'review',
    label: 'Customer Review Signal',
    category: '5-Star & App Ratings',
    signal: '"4.8★ verified shopper sentiment"',
    routeTarget: 'Praise · Sentiment +94',
    lat: 48,
    lon: 46,
    altitude: 0.34,
    type: 'review',
  },
  {
    id: 'bubble-1',
    label: 'Multilingual Feedback Bubble',
    category: 'English · Hinglish · Tamil · Marathi',
    signal: '"Billing counter pe bahut rush hai"',
    routeTarget: 'Normalized in 38ms',
    lat: 42,
    lon: -36,
    altitude: 0.38,
    type: 'bubble',
  },
  {
    id: 'bubble-2',
    label: 'Staff Shift Note',
    category: 'Internal Voice-of-Store',
    signal: '"Stationery printer paper jam fixed"',
    routeTarget: 'Digital & IT · Logged',
    lat: -38,
    lon: 18,
    altitude: 0.34,
    type: 'bubble',
  },
  {
    id: 'inventory',
    label: 'Inventory & Stock Pulse',
    category: 'Product & Supply Chain',
    signal: '"Restock threshold triggered for SKU-412"',
    routeTarget: 'Supply Chain · Active',
    lat: -42,
    lon: 118,
    altitude: 0.24,
    type: 'inventory',
  },
  {
    id: 'ai',
    label: 'PULSEIQ Neural Triage',
    category: 'Scikit-learn Classification',
    signal: '33 issue classes · Deduplicated & scored',
    routeTarget: 'Action Engine · Online',
    lat: 54,
    lon: 176,
    altitude: 0.44,
    type: 'ai',
  },
  {
    id: 'analytics',
    label: 'Store Analytics Pulse',
    category: 'Weekly Trend Telemetry',
    signal: 'Early surge caught 1 week faster',
    routeTarget: 'Regional Brief · Live',
    lat: -44,
    lon: -108,
    altitude: 0.26,
    type: 'analytics',
  },
];

const GLOBE_RADIUS = 2.02;

function latLonToVector3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - latDeg);
  const theta = THREE.MathUtils.degToRad(lonDeg + 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

function orientGroupOnSphere(group: THREE.Group, lat: number, lon: number, radius: number) {
  const pos = latLonToVector3(lat, lon, radius);
  group.position.copy(pos);
  const normal = pos.clone().normalize();
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
}

/**
 * Generates an optimized procedural equirectangular canvas texture for the globe:
 * muted dark-olive ocean floor, soft-sage land silhouettes, and crisp subtle grid lines.
 */
function createOliveGlobeTexture(size = 1024): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size / 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  // Ocean base: deep dark olive
  const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bgGrad.addColorStop(0, '#283021');
  bgGrad.addColorStop(0.5, '#22281D');
  bgGrad.addColorStop(1, '#1D2218');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle latitude/longitude grid lines
  ctx.strokeStyle = 'rgba(220, 226, 196, 0.08)';
  ctx.lineWidth = 1;
  const cols = 18;
  const rows = 9;
  for (let i = 1; i < cols; i++) {
    const x = (i / cols) * canvas.width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = (j / rows) * canvas.height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Stylized olive retail continents (soft organic cluster silhouettes)
  const patches: Array<[number, number, number, number, number]> = [
    [0.2, 0.34, 0.095, 0.085, 0.2],
    [0.26, 0.44, 0.065, 0.065, -0.3],
    [0.29, 0.66, 0.06, 0.11, 0.15],
    [0.49, 0.31, 0.085, 0.07, 0.1],
    [0.52, 0.52, 0.075, 0.125, -0.1],
    [0.65, 0.36, 0.135, 0.095, -0.08],
    [0.72, 0.47, 0.075, 0.075, 0.3],
    [0.81, 0.69, 0.068, 0.065, -0.2],
    [0.58, 0.22, 0.08, 0.045, 0.05],
  ];

  patches.forEach(([cx, cy, rx, ry, rot]) => {
    ctx.save();
    ctx.translate(cx * canvas.width, cy * canvas.height);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * canvas.width, ry * canvas.height, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3B452A';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(156, 167, 100, 0.42)';
    ctx.stroke();

    // Inner contour highlight
    ctx.beginPath();
    ctx.ellipse(-rx * 0.12 * canvas.width, -ry * 0.1 * canvas.height, rx * 0.65 * canvas.width, ry * 0.6 * canvas.height, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(156, 167, 100, 0.16)';
    ctx.fill();
    ctx.restore();
  });

  // Subtle retail district dots on landmasses
  const seedPoints: Array<[number, number]> = [
    [0.2, 0.34], [0.23, 0.38], [0.29, 0.62], [0.49, 0.32], [0.53, 0.48],
    [0.51, 0.56], [0.64, 0.37], [0.69, 0.35], [0.73, 0.46], [0.81, 0.68],
  ];
  seedPoints.forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px * canvas.width, py * canvas.height, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(241, 232, 199, 0.45)';
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function RetailGlobe3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredSpot, setHoveredSpot] = useState<GlobeHotspotMeta | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<GlobeHotspotMeta>(GLOBE_HOTSPOTS[0]);
  const [isDragging, setIsDragging] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const resetViewRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const initialW = container.clientWidth || 560;
    const initialH = container.clientHeight || 520;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(initialW, initialH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, initialW / initialH, 0.1, 100);
    camera.position.set(0, 0.72, isMobile ? 7.9 : 7.0);
    camera.lookAt(0, 0, 0);

    // Soft studio lighting with warm cream key & olive rim
    const hemiLight = new THREE.HemisphereLight('#FAF7EC', '#1D2218', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#F1E8C7', 1.75);
    keyLight.position.set(5.2, 5.5, 4.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = isMobile ? 512 : 1024;
    keyLight.shadow.mapSize.height = isMobile ? 512 : 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#9CA764', 0.72);
    rimLight.position.set(-4.8, -1.8, -3.5);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    rootGroup.rotation.x = 0.22;
    rootGroup.rotation.y = -0.45;
    scene.add(rootGroup);

    // Shared brand materials
    const creamMat = new THREE.MeshStandardMaterial({
      color: '#FAF7EC',
      roughness: 0.6,
      metalness: 0.05,
    });
    const warmCreamMat = new THREE.MeshStandardMaterial({
      color: '#F1E8C7',
      roughness: 0.65,
      metalness: 0.05,
    });
    const oliveMat = new THREE.MeshStandardMaterial({
      color: '#9CA764',
      roughness: 0.48,
      metalness: 0.08,
    });
    const deepOliveMat = new THREE.MeshStandardMaterial({
      color: '#343D25',
      roughness: 0.72,
      metalness: 0.1,
    });
    const sageMat = new THREE.MeshStandardMaterial({
      color: '#DCE2C4',
      roughness: 0.55,
      metalness: 0.05,
    });
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: '#C46B4F',
      roughness: 0.58,
      metalness: 0.05,
    });
    const darkGlassMat = new THREE.MeshStandardMaterial({
      color: '#20251C',
      roughness: 0.25,
      metalness: 0.35,
    });

    const disposables: Array<{ dispose: () => void }> = [
      creamMat,
      warmCreamMat,
      oliveMat,
      deepOliveMat,
      sageMat,
      terracottaMat,
      darkGlassMat,
    ];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.push(g);
      return g;
    };

    // Main Globe Sphere
    const globeTexture = createOliveGlobeTexture(isMobile ? 512 : 1024);
    disposables.push(globeTexture);

    const globeMat = new THREE.MeshStandardMaterial({
      map: globeTexture,
      roughness: 0.85,
      metalness: 0.05,
    });
    disposables.push(globeMat);

    const globeGeo = trackGeo(new THREE.SphereGeometry(GLOBE_RADIUS, isMobile ? 36 : 56, isMobile ? 36 : 56));
    const globeMesh = new THREE.Mesh(globeGeo, globeMat);
    globeMesh.receiveShadow = true;
    rootGroup.add(globeMesh);

    // Subtle soft atmospheric edge ring (non-glowing, clean editorial rim)
    const atmosGeo = trackGeo(new THREE.SphereGeometry(GLOBE_RADIUS * 1.035, 36, 36));
    const atmosMat = new THREE.MeshBasicMaterial({
      color: '#9CA764',
      transparent: true,
      opacity: 0.08,
      side: THREE.BackSide,
    });
    disposables.push(atmosMat);
    rootGroup.add(new THREE.Mesh(atmosGeo, atmosMat));

    // Clean orbital ring lines around globe
    const orbitRingMat = new THREE.MeshBasicMaterial({
      color: '#DCE2C4',
      transparent: true,
      opacity: 0.16,
    });
    const orbitRingAccentMat = new THREE.MeshBasicMaterial({
      color: '#9CA764',
      transparent: true,
      opacity: 0.28,
    });
    disposables.push(orbitRingMat, orbitRingAccentMat);

    const ringGeo1 = trackGeo(new THREE.TorusGeometry(GLOBE_RADIUS + 0.52, 0.008, 8, 96));
    const ring1 = new THREE.Mesh(ringGeo1, orbitRingAccentMat);
    ring1.rotation.x = Math.PI / 2.25;
    ring1.rotation.y = 0.25;
    rootGroup.add(ring1);

    const ringGeo2 = trackGeo(new THREE.TorusGeometry(GLOBE_RADIUS + 0.72, 0.006, 8, 96));
    const ring2 = new THREE.Mesh(ringGeo2, orbitRingMat);
    ring2.rotation.x = Math.PI / 3.1;
    ring2.rotation.y = -0.6;
    rootGroup.add(ring2);

    // Shared pedestal & small primitive geometries for miniature 3D assets
    const baseDiscGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 18));
    const boxSmall = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const cylSmall = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 14));
    const sphereSmall = trackGeo(new THREE.SphereGeometry(0.5, 14, 14));
    const octaGeo = trackGeo(new THREE.OctahedronGeometry(0.1, 0));

    // Helper to build each stylized miniature 3D item
    interface AnimatedObjectEntry {
      group: THREE.Group;
      meta: GlobeHotspotMeta;
      basePos: THREE.Vector3;
      phase: number;
      isFloating: boolean;
      hoverTargets: THREE.Object3D[];
      spinTarget?: THREE.Object3D;
    }

    const interactiveEntries: AnimatedObjectEntry[] = [];
    const raycastTargets: THREE.Object3D[] = [];

    const registerHotspot = (
      group: THREE.Group,
      meta: GlobeHotspotMeta,
      phase: number,
      isFloating: boolean,
      spinTarget?: THREE.Object3D
    ) => {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.userData.hotspotId = meta.id;
          raycastTargets.push(obj);
        }
      });
      interactiveEntries.push({
        group,
        meta,
        basePos: group.position.clone(),
        phase,
        isFloating,
        hoverTargets: [group],
        spinTarget,
      });
      rootGroup.add(group);
    };

    // Build all 12 miniature elements
    GLOBE_HOTSPOTS.forEach((meta, idx) => {
      const g = new THREE.Group();
      const radius = GLOBE_RADIUS + (meta.altitude ?? 0.01);
      orientGroupOnSphere(g, meta.lat, meta.lon, radius);

      const addBox = (
        w: number,
        h: number,
        d: number,
        x: number,
        y: number,
        z: number,
        mat: THREE.Material,
        rotX = 0
      ) => {
        const m = new THREE.Mesh(boxSmall, mat);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        if (rotX) m.rotation.x = rotX;
        g.add(m);
        return m;
      };

      const addBasePad = () => {
        const pad = new THREE.Mesh(baseDiscGeo, deepOliveMat);
        pad.position.y = 0.015;
        g.add(pad);
      };

      if (meta.type === 'grocery') {
        addBasePad();
        addBox(0.24, 0.16, 0.18, 0, 0.11, 0, creamMat);
        addBox(0.26, 0.03, 0.2, 0, 0.2, 0, deepOliveMat);
        // Striped awning
        addBox(0.24, 0.025, 0.09, 0, 0.15, 0.11, oliveMat, 0.35);
        addBox(0.06, 0.027, 0.092, -0.06, 0.15, 0.11, terracottaMat, 0.35);
        addBox(0.06, 0.027, 0.092, 0.06, 0.15, 0.11, terracottaMat, 0.35);
        // Produce crate
        addBox(0.08, 0.04, 0.05, -0.06, 0.05, 0.12, sageMat);
        addBox(0.07, 0.04, 0.05, 0.06, 0.05, 0.12, oliveMat);
      } else if (meta.type === 'supermarket') {
        const bigPad = new THREE.Mesh(baseDiscGeo, deepOliveMat);
        bigPad.scale.set(1.25, 1, 1.15);
        bigPad.position.y = 0.015;
        g.add(bigPad);
        addBox(0.32, 0.16, 0.22, 0, 0.11, 0, warmCreamMat);
        addBox(0.34, 0.03, 0.24, 0, 0.205, 0, deepOliveMat);
        // Roof signboard
        addBox(0.2, 0.06, 0.025, 0, 0.25, 0.06, oliveMat);
        // Glass doorway
        addBox(0.14, 0.09, 0.015, 0, 0.075, 0.115, sageMat);
        // Miniature cart basket outside
        addBox(0.06, 0.04, 0.04, 0.12, 0.05, 0.14, oliveMat);
      } else if (meta.type === 'fashion') {
        addBasePad();
        addBox(0.22, 0.2, 0.18, 0, 0.13, 0, creamMat);
        addBox(0.24, 0.03, 0.2, 0, 0.24, 0, deepOliveMat);
        // Boutique display window
        addBox(0.15, 0.11, 0.015, 0, 0.1, 0.095, darkGlassMat);
        // Curved canopy
        addBox(0.18, 0.025, 0.07, 0, 0.175, 0.11, sageMat, 0.25);
        // Hanger silhouette bars inside window
        addBox(0.03, 0.06, 0.02, -0.035, 0.09, 0.098, oliveMat);
        addBox(0.03, 0.06, 0.02, 0.035, 0.09, 0.098, warmCreamMat);
      } else if (meta.type === 'mall') {
        const mallPad = new THREE.Mesh(baseDiscGeo, deepOliveMat);
        mallPad.scale.set(1.35, 1, 1.35);
        mallPad.position.y = 0.015;
        g.add(mallPad);
        addBox(0.32, 0.12, 0.24, 0, 0.09, 0, warmCreamMat);
        addBox(0.22, 0.09, 0.18, 0, 0.195, 0, sageMat);
        // Atrium dome
        const dome = new THREE.Mesh(sphereSmall, oliveMat);
        dome.scale.set(0.14, 0.09, 0.14);
        dome.position.set(0, 0.24, 0);
        g.add(dome);
        addBox(0.14, 0.07, 0.02, 0, 0.065, 0.125, darkGlassMat);
      } else if (meta.type === 'electronics') {
        addBasePad();
        addBox(0.24, 0.18, 0.18, 0, 0.12, 0, deepOliveMat);
        addBox(0.26, 0.025, 0.21, 0, 0.22, 0, warmCreamMat);
        // Sleek screen facade
        addBox(0.16, 0.11, 0.016, 0, 0.11, 0.096, oliveMat);
        addBox(0.12, 0.07, 0.018, 0, 0.11, 0.098, sageMat);
        // Roof antenna
        const mast = new THREE.Mesh(cylSmall, oliveMat);
        mast.scale.set(0.015, 0.09, 0.015);
        mast.position.set(0.07, 0.27, -0.04);
        g.add(mast);
      } else if (meta.type === 'pharmacy') {
        addBasePad();
        addBox(0.22, 0.17, 0.17, 0, 0.115, 0, creamMat);
        addBox(0.24, 0.028, 0.19, 0, 0.21, 0, sageMat);
        // 3D "+" cross emblem on roof
        addBox(0.09, 0.028, 0.028, 0, 0.265, 0.02, oliveMat);
        addBox(0.028, 0.09, 0.028, 0, 0.265, 0.02, oliveMat);
        addBox(0.1, 0.09, 0.015, 0, 0.08, 0.09, deepOliveMat);
      } else if (meta.type === 'review') {
        // Floating 5-star review badge tablet
        addBox(0.22, 0.12, 0.032, 0, 0, 0, warmCreamMat);
        for (let s = -2; s <= 2; s++) {
          const star = new THREE.Mesh(octaGeo, oliveMat);
          star.scale.set(0.22, 0.22, 0.16);
          star.position.set(s * 0.036, 0.008, 0.02);
          g.add(star);
        }
        registerHotspot(g, meta, idx * 0.9, true);
        return;
      } else if (meta.type === 'bubble') {
        // 3D speech bubble with quote lines & pointer tip
        addBox(0.22, 0.14, 0.04, 0, 0.02, 0, creamMat);
        const tail = new THREE.Mesh(octaGeo, creamMat);
        tail.scale.set(0.32, 0.35, 0.2);
        tail.position.set(-0.05, -0.06, 0);
        g.add(tail);
        addBox(0.14, 0.018, 0.012, 0, 0.042, 0.024, deepOliveMat);
        addBox(0.11, 0.018, 0.012, -0.015, 0.005, 0.024, oliveMat);
        registerHotspot(g, meta, idx * 1.1, true);
        return;
      } else if (meta.type === 'inventory') {
        addBasePad();
        addBox(0.11, 0.09, 0.11, -0.05, 0.075, 0.02, warmCreamMat);
        addBox(0.09, 0.08, 0.09, 0.06, 0.07, -0.02, oliveMat);
        addBox(0.08, 0.075, 0.08, 0.0, 0.155, 0.0, sageMat);
      } else if (meta.type === 'ai') {
        const core = new THREE.Mesh(octaGeo, oliveMat);
        core.scale.set(1.15, 1.15, 1.15);
        g.add(core);
        const haloGeo = trackGeo(new THREE.TorusGeometry(0.17, 0.012, 8, 32));
        const halo = new THREE.Mesh(haloGeo, warmCreamMat);
        halo.rotation.x = Math.PI / 2.6;
        g.add(halo);
        registerHotspot(g, meta, idx * 0.7, true, core);
        return;
      } else if (meta.type === 'analytics') {
        addBasePad();
        addBox(0.055, 0.08, 0.055, -0.065, 0.07, 0, sageMat);
        addBox(0.055, 0.14, 0.055, 0, 0.1, 0, oliveMat);
        addBox(0.055, 0.21, 0.055, 0.065, 0.135, 0, warmCreamMat);
      }

      registerHotspot(g, meta, idx * 0.85, false);
    });

    // Subtle Curved Data Arcs linking key stores across the globe
    const arcPairs: Array<[number, number]> = [
      [0, 1], // Grocery -> Supermarket
      [1, 2], // Supermarket -> Fashion
      [4, 5], // Electronics -> Pharmacy
      [5, 0], // Pharmacy -> Grocery
      [3, 4], // Mall -> Electronics
    ];

    const arcBeads: Array<{ curve: THREE.QuadraticBezierCurve3; mesh: THREE.Mesh; speed: number; offset: number }> = [];
    const beadGeo = trackGeo(new THREE.SphereGeometry(0.028, 10, 10));
    const arcLineMat = new THREE.LineBasicMaterial({
      color: '#9CA764',
      transparent: true,
      opacity: 0.42,
    });
    disposables.push(arcLineMat);

    arcPairs.forEach(([aIdx, bIdx], idx) => {
      const a = latLonToVector3(GLOBE_HOTSPOTS[aIdx].lat, GLOBE_HOTSPOTS[aIdx].lon, GLOBE_RADIUS + 0.06);
      const b = latLonToVector3(GLOBE_HOTSPOTS[bIdx].lat, GLOBE_HOTSPOTS[bIdx].lon, GLOBE_RADIUS + 0.06);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const archHeight = GLOBE_RADIUS + 0.36 + (idx % 2) * 0.14;
      mid.normalize().multiplyScalar(archHeight);

      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const pts = curve.getPoints(36);
      const lineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      rootGroup.add(new THREE.Line(lineGeo, arcLineMat));

      const bead = new THREE.Mesh(beadGeo, warmCreamMat);
      rootGroup.add(bead);
      arcBeads.push({
        curve,
        mesh: bead,
        speed: 0.18 + idx * 0.025,
        offset: idx * 0.21,
      });
    });

    // Interaction state: drag, momentum, hover raycasting, and smooth focus
    let isPointerDown = false;
    let prevX = 0;
    let prevY = 0;
    let velX = 0;
    let velY = 0;
    let hoveredId: string | null = null;
    let focusTargetRotY: number | null = null;
    let focusTargetRotX: number | null = null;
    let inViewport = true;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(-99, -99);

    resetViewRef.current = () => {
      focusTargetRotX = 0.22;
      focusTargetRotY = -0.45;
      velX = 0;
      velY = 0;
    };

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const checkHover = () => {
      if (isPointerDown) return;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      const nextId = hits.length > 0 ? (hits[0].object.userData.hotspotId as string) : null;
      if (nextId !== hoveredId) {
        hoveredId = nextId;
        renderer.domElement.style.cursor = nextId ? 'pointer' : 'grab';
        const match = nextId ? GLOBE_HOTSPOTS.find((h) => h.id === nextId) ?? null : null;
        setHoveredSpot(match);
      }
    };

    let dragDistance = 0;

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      dragDistance = 0;
      prevX = e.clientX;
      prevY = e.clientY;
      velX = 0;
      velY = 0;
      focusTargetRotX = null;
      focusTargetRotY = null;
      setIsDragging(true);
      renderer.domElement.style.cursor = 'grabbing';
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Safe fallback on browsers without pointer capture
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerNdc(e.clientX, e.clientY);
      if (isPointerDown) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        dragDistance += Math.abs(dx) + Math.abs(dy);
        prevX = e.clientX;
        prevY = e.clientY;

        velY = dx * 0.0052;
        velX = dy * 0.0042;
        rootGroup.rotation.y += velY;
        rootGroup.rotation.x = THREE.MathUtils.clamp(rootGroup.rotation.x + velX, -0.78, 0.78);
      } else {
        checkHover();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      setIsDragging(false);
      renderer.domElement.style.cursor = hoveredId ? 'pointer' : 'grab';
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      // Treat quick tap/click (< 6px drag) on a miniature building as selection
      if (dragDistance < 6) {
        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(raycastTargets, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.hotspotId as string;
          const found = GLOBE_HOTSPOTS.find((h) => h.id === hitId);
          if (found) setSelectedSpot(found);
        }
      }
    };

    const onPointerLeave = () => {
      pointerNdc.set(-99, -99);
      hoveredId = null;
      setHoveredSpot(null);
      if (!isPointerDown) {
        renderer.domElement.style.cursor = 'grab';
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver for fluid responsive canvas
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(260, entry.contentRect.width);
      const h = Math.max(260, entry.contentRect.height);
      camera.aspect = w / h;
      camera.position.z = w < 420 ? 8.1 : 7.0;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Pause rendering when scrolled off-screen
    const io = new IntersectionObserver(
      ([entry]) => {
        inViewport = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!inViewport) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      if (!isPointerDown) {
        if (focusTargetRotY !== null && focusTargetRotX !== null) {
          rootGroup.rotation.y += (focusTargetRotY - rootGroup.rotation.y) * 0.08;
          rootGroup.rotation.x += (focusTargetRotX - rootGroup.rotation.x) * 0.08;
          if (Math.abs(focusTargetRotY - rootGroup.rotation.y) < 0.004) {
            focusTargetRotY = null;
            focusTargetRotX = null;
          }
        } else {
          // Gentle inertia + slow smooth auto-rotation
          rootGroup.rotation.y += velY;
          rootGroup.rotation.x = THREE.MathUtils.clamp(rootGroup.rotation.x + velX, -0.78, 0.78);
          velX *= 0.92;
          velY *= 0.92;

          if (!prefersReducedMotion && Math.abs(velY) < 0.001) {
            rootGroup.rotation.y += dt * 0.14;
          }
        }
      }

      // Subtle floating + hover scale feedback on miniature items
      for (const entry of interactiveEntries) {
        const isHovered = hoveredId === entry.meta.id;
        const targetScale = isHovered ? 1.18 : 1.0;
        entry.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);

        if (entry.isFloating && !prefersReducedMotion) {
          const normal = entry.basePos.clone().normalize();
          const lift = Math.sin(elapsed * 1.6 + entry.phase) * 0.035;
          entry.group.position.copy(entry.basePos).addScaledVector(normal, lift);
        }

        if (entry.spinTarget && !prefersReducedMotion) {
          entry.spinTarget.rotation.y += dt * 0.9;
        }
      }

      // Signal beads gliding along curved arcs
      if (!prefersReducedMotion) {
        for (const b of arcBeads) {
          const t = (elapsed * b.speed + b.offset) % 1;
          b.mesh.position.copy(b.curve.getPointAt(t));
        }
      } else {
        for (const b of arcBeads) {
          b.mesh.position.copy(b.curve.getPointAt(0.5));
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      io.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeSpot = hoveredSpot ?? selectedSpot;

  if (webglError) {
    return (
      <div className="w-full h-[420px] sm:h-[500px] rounded-3xl bg-[#272F21] border border-[#DCE2C4]/15 flex flex-col items-center justify-center p-8 text-center space-y-3">
        <Store className="w-10 h-10 text-[#9CA764]" />
        <h3 className="text-base font-bold text-[#FAF7EC]">3D Retail Globe</h3>
        <p className="text-xs text-[#DCE2C4] max-w-sm">
          WebGL rendering is unavailable in this browser session. Enable hardware acceleration to interact with the live 3D retail ecosystem.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[430px] sm:h-[510px] lg:h-[560px] select-none">
      {/* Soft radial olive depth backdrop behind the sphere (no harsh neon glow) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(156, 167, 100, 0.14) 0%, rgba(52, 61, 37, 0.18) 45%, rgba(32, 37, 28, 0) 72%)',
        }}
      />

      {/* Three.js Mount */}
      <div
        ref={mountRef}
        aria-label="Interactive 3D Retail Intelligence Globe showing miniature stores, customer review icons, feedback bubbles, and AI nodes"
        role="img"
        className="w-full h-full relative z-10"
      />

      {/* Top Subtle Interaction Hint & Reset Control */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#20251C]/85 border border-[#DCE2C4]/15 text-[11px] font-medium text-[#DCE2C4] backdrop-blur-md">
          <Sparkles className="w-3 h-3 text-[#9CA764]" />
          <span>{isDragging ? 'Rotating globe...' : 'Drag to explore · Hover or tap stores'}</span>
        </span>

        <button
          type="button"
          onClick={() => resetViewRef.current?.()}
          title="Reset globe orientation"
          className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#20251C]/85 hover:bg-[#343D25] border border-[#DCE2C4]/15 text-[11px] font-medium text-[#F1E8C7] backdrop-blur-md transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3 h-3 text-[#9CA764]" />
          <span className="hidden sm:inline">Reset View</span>
        </button>
      </div>

      {/* Live Inspected Store / Symbol Readout Card */}
      <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[310px] z-20 pointer-events-none">
        <div className="rounded-2xl bg-[#20251C]/90 border border-[#9CA764]/35 backdrop-blur-md p-3.5 shadow-xl shadow-black/40 transition-all duration-200">
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#9CA764]">
            <span className="inline-flex items-center gap-1.5">
              {activeSpot.type === 'bubble' || activeSpot.type === 'review' ? (
                <MessageSquareText className="w-3 h-3" />
              ) : activeSpot.type === 'ai' || activeSpot.type === 'analytics' ? (
                <Layers className="w-3 h-3" />
              ) : (
                <Store className="w-3 h-3" />
              )}
              {activeSpot.category}
            </span>
            <span className="font-mono text-[#F1E8C7]">{hoveredSpot ? 'Hovering' : 'Active Node'}</span>
          </div>
          <div className="text-sm font-bold text-[#FAF7EC] mt-1">{activeSpot.label}</div>
          <p className="text-xs text-[#DCE2C4] mt-0.5 italic">{activeSpot.signal}</p>
          <div className="mt-2 pt-2 border-t border-[#DCE2C4]/12 flex items-center justify-between text-[11px]">
            <span className="text-[#DCE2C4]/75">PULSEIQ Output</span>
            <span className="font-mono font-semibold text-[#F1E8C7]">{activeSpot.routeTarget}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RetailGlobe3D;
