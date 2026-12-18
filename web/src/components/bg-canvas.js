/**
 * Subtle Three.js 3D Constellation Network + Floating Paper Sheets background.
 * Lazy-loaded so initial bundle stays small, pauses when tab is hidden,
 * and respects prefers-reduced-motion.
 */
export async function mountThreeBackground() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let THREE;
  try {
    THREE = await import('three');
  } catch {
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.id = 'bg-three-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    canvas.remove();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 10);

  // 1. Floating minimalist A4-ratio paper sheets in the periphery
  const sheetGeo = new THREE.PlaneGeometry(1.15, 1.62);
  const sheetEdgesGeo = new THREE.EdgesGeometry(sheetGeo);
  const sheetFillMat = new THREE.MeshBasicMaterial({
    color: 0xFFFFFF,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sheetEdgeMat = new THREE.LineBasicMaterial({
    color: 0x8F8979,
    transparent: true,
    opacity: 0.3,
  });

  const sheetGroup = new THREE.Group();
  const sheetConfigs = [
    { x: -5.4, y: 2.1, z: -2.2, rx: 0.18, ry: 0.35, rz: -0.12, phase: 0.0, speed: 0.32 },
    { x: 5.5, y: 1.8, z: -2.8, rx: -0.15, ry: -0.32, rz: 0.14, phase: 1.3, speed: 0.28 },
    { x: -6.1, y: -1.9, z: -1.6, rx: -0.12, ry: 0.28, rz: 0.08, phase: 2.4, speed: 0.36 },
    { x: 5.9, y: -2.1, z: -1.9, rx: 0.14, ry: -0.25, rz: -0.1, phase: 3.7, speed: 0.3 },
    { x: -3.8, y: 3.4, z: -4.5, rx: 0.22, ry: 0.18, rz: 0.16, phase: 4.9, speed: 0.24 },
    { x: 3.9, y: -3.2, z: -4.2, rx: -0.2, ry: -0.22, rz: -0.14, phase: 5.6, speed: 0.26 },
  ];

  const sheets = sheetConfigs.map((cfg) => {
    const holder = new THREE.Group();
    holder.position.set(cfg.x, cfg.y, cfg.z);
    holder.rotation.set(cfg.rx, cfg.ry, cfg.rz);
    holder.add(new THREE.Mesh(sheetGeo, sheetFillMat));
    holder.add(new THREE.LineSegments(sheetEdgesGeo, sheetEdgeMat));
    holder.userData = { ...cfg };
    sheetGroup.add(holder);
    return holder;
  });
  scene.add(sheetGroup);

  // 2. Constellation network (nodes + dynamic proximity lines)
  const nodeCount = 56;
  const bounds = { x: 8.5, y: 5.0, z: 4.5 };
  const nodePos = new Float32Array(nodeCount * 3);
  const nodeVel = new Float32Array(nodeCount * 3);

  for (let i = 0; i < nodeCount; i++) {
    nodePos[i * 3] = (Math.random() - 0.5) * bounds.x * 2;
    nodePos[i * 3 + 1] = (Math.random() - 0.5) * bounds.y * 2;
    nodePos[i * 3 + 2] = (Math.random() - 0.5) * bounds.z - 1.5;

    nodeVel[i * 3] = (Math.random() - 0.5) * 0.32;
    nodeVel[i * 3 + 1] = (Math.random() - 0.5) * 0.28;
    nodeVel[i * 3 + 2] = (Math.random() - 0.5) * 0.16;
  }

  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
  const nodeMat = new THREE.PointsMaterial({
    color: 0x1D4ED8,
    size: 0.085,
    transparent: true,
    opacity: 0.36,
  });
  const nodesMesh = new THREE.Points(nodeGeo, nodeMat);
  scene.add(nodesMesh);

  const maxConnections = nodeCount * nodeCount;
  const linePos = new Float32Array(maxConnections * 3);
  const lineGeo = new THREE.BufferGeometry();
  const lineAttr = new THREE.BufferAttribute(linePos, 3);
  lineAttr.setUsage(THREE.DynamicDrawUsage);
  lineGeo.setAttribute('position', lineAttr);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x8C8677,
    transparent: true,
    opacity: 0.24,
  });
  const linesMesh = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(linesMesh);

  let targetMouseX = 0;
  let targetMouseY = 0;
  let mouseX = 0;
  let mouseY = 0;

  const onPointerMove = (e) => {
    targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  let rafId = null;
  let t = 0;
  const maxDistSq = 2.65 * 2.65;

  const renderFrame = (timeStep) => {
    t += timeStep;
    mouseX += (targetMouseX - mouseX) * 0.045;
    mouseY += (targetMouseY - mouseY) * 0.045;

    // Gentle camera parallax
    camera.position.x = mouseX * 0.45;
    camera.position.y = -mouseY * 0.32;
    camera.lookAt(0, 0, -1);

    // Float paper sheets softly
    for (const s of sheets) {
      const { y, rx, ry, phase, speed } = s.userData;
      s.position.y = y + Math.sin(t * speed + phase) * 0.22;
      s.rotation.x = rx + Math.sin(t * speed * 0.7 + phase) * 0.04;
      s.rotation.y = ry + Math.cos(t * speed * 0.6 + phase) * 0.05;
    }

    // Drift constellation nodes & bounce inside bounds
    for (let i = 0; i < nodeCount; i++) {
      const ix = i * 3;
      nodePos[ix] += nodeVel[ix] * timeStep;
      nodePos[ix + 1] += nodeVel[ix + 1] * timeStep;
      nodePos[ix + 2] += nodeVel[ix + 2] * timeStep;

      if (nodePos[ix] > bounds.x || nodePos[ix] < -bounds.x) nodeVel[ix] *= -1;
      if (nodePos[ix + 1] > bounds.y || nodePos[ix + 1] < -bounds.y) nodeVel[ix + 1] *= -1;
      if (nodePos[ix + 2] > 0.5 || nodePos[ix + 2] < -bounds.z) nodeVel[ix + 2] *= -1;
    }
    nodeGeo.attributes.position.needsUpdate = true;

    // Update constellation connection lines
    let vertexIdx = 0;
    for (let i = 0; i < nodeCount; i++) {
      const ax = nodePos[i * 3];
      const ay = nodePos[i * 3 + 1];
      const az = nodePos[i * 3 + 2];
      for (let j = i + 1; j < nodeCount; j++) {
        const bx = nodePos[j * 3];
        const by = nodePos[j * 3 + 1];
        const bz = nodePos[j * 3 + 2];
        const dx = ax - bx;
        const dy = ay - by;
        const dz = az - bz;
        if (dx * dx + dy * dy + dz * dz < maxDistSq) {
          linePos[vertexIdx++] = ax;
          linePos[vertexIdx++] = ay;
          linePos[vertexIdx++] = az;
          linePos[vertexIdx++] = bx;
          linePos[vertexIdx++] = by;
          linePos[vertexIdx++] = bz;
        }
      }
    }
    lineGeo.setDrawRange(0, vertexIdx / 3);
    lineAttr.needsUpdate = true;

    renderer.render(scene, camera);
  };

  if (reducedMotion) {
    renderFrame(0.016);
    return;
  }

  let last = performance.now();
  const loop = (now) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    renderFrame(dt);
  };
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    sheetGeo.dispose();
    sheetEdgesGeo.dispose();
    sheetFillMat.dispose();
    sheetEdgeMat.dispose();
    nodeGeo.dispose();
    nodeMat.dispose();
    lineGeo.dispose();
    lineMat.dispose();
    renderer.dispose();
  };
}
