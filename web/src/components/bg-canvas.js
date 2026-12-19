/**
 * Three.js 3D Floating Resume / CV Sheets background.
 * Renders crisp procedural CV page textures (header, sections, bullets, photo box, skill pills)
 * floating gently in the periphery with subtle mouse parallax.
 */
function createResumeTexture(THREE, variant = 0) {
  const w = 512;
  const h = 724;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');

  // Paper base
  ctx.fillStyle = '#FCFBF8';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper border
  ctx.strokeStyle = '#D5D0C3';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const padX = 44;
  let y = 48;

  // Optional 3x4 formal photo on variant 0 & 2
  const hasPhoto = variant === 0 || variant === 2;
  if (hasPhoto) {
    const px = w - padX - 74;
    const py = y - 4;
    ctx.fillStyle = '#E8E5DC';
    ctx.fillRect(px, py, 74, 96);
    ctx.strokeStyle = '#CBC6B8';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, 74, 96);

    // Subtle silhouette inside photo box
    ctx.fillStyle = '#B8B3A4';
    ctx.beginPath();
    ctx.arc(px + 37, py + 34, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + 37, py + 82, 24, Math.PI, 0);
    ctx.fill();
  }

  // Name & headline
  const headerMaxW = hasPhoto ? w - padX * 2 - 92 : w - padX * 2;
  ctx.fillStyle = '#1E1E24';
  ctx.fillRect(padX, y, Math.min(240, headerMaxW), 22);
  y += 32;

  ctx.fillStyle = '#7C4A2D';
  ctx.globalAlpha = 0.72;
  ctx.fillRect(padX, y, Math.min(185, headerMaxW), 10);
  ctx.globalAlpha = 1;
  y += 20;

  // Contact line
  ctx.fillStyle = '#A8A395';
  ctx.fillRect(padX, y, Math.min(290, headerMaxW), 7);
  y += 36;

  // ATS badge pill on top right when no photo
  if (!hasPhoto) {
    ctx.fillStyle = 'rgba(21, 128, 61, 0.14)';
    ctx.fillRect(w - padX - 76, 46, 76, 24);
    ctx.fillStyle = '#15803D';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('ATS 96%', w - padX - 64, 62);
  }

  const drawSection = (titleWidth, blocks) => {
    // Section header + divider line
    ctx.fillStyle = '#2B2B33';
    ctx.fillRect(padX, y, titleWidth, 11);
    y += 18;
    ctx.fillStyle = '#D9D5C9';
    ctx.fillRect(padX, y, w - padX * 2, 2);
    y += 14;

    for (const block of blocks) {
      if (y > h - 70) break;
      if (block.role) {
        ctx.fillStyle = '#33333D';
        ctx.fillRect(padX, y, block.role, 10);
        // Right-aligned date
        ctx.fillStyle = '#B2ADA0';
        ctx.fillRect(w - padX - 64, y + 1, 64, 8);
        y += 18;
      }
      if (block.sub) {
        ctx.fillStyle = '#9D988B';
        ctx.fillRect(padX, y, block.sub, 7);
        y += 15;
      }
      for (const bw of block.lines || []) {
        if (y > h - 55) break;
        if (block.bullets) {
          ctx.fillStyle = '#6E6B62';
          ctx.beginPath();
          ctx.arc(padX + 5, y + 4, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#8F8B80';
          ctx.fillRect(padX + 16, y, bw, 7);
        } else {
          ctx.fillStyle = '#8F8B80';
          ctx.fillRect(padX, y, bw, 7);
        }
        y += 14;
      }
      y += 10;
    }
    y += 6;
  };

  // Summary
  drawSection(120, [
    { bullets: false, lines: [410, 390, 290] },
  ]);

  // Experience
  drawSection(145, [
    { role: 190, sub: 130, bullets: true, lines: [370, 340, 310] },
    { role: 175, sub: 115, bullets: true, lines: [360, 285] },
  ]);

  // Projects
  drawSection(130, [
    { role: 210, bullets: true, lines: [350, 300] },
  ]);

  // Skills pills at bottom
  if (y < h - 85) {
    ctx.fillStyle = '#2B2B33';
    ctx.fillRect(padX, y, 105, 11);
    y += 18;
    ctx.fillStyle = '#D9D5C9';
    ctx.fillRect(padX, y, w - padX * 2, 2);
    y += 14;

    let sx = padX;
    const pillWidths = [64, 78, 56, 84, 68, 72];
    for (const pw of pillWidths) {
      if (sx + pw > w - padX) break;
      ctx.fillStyle = '#ECEAE2';
      ctx.fillRect(sx, y, pw, 20);
      ctx.fillStyle = '#757166';
      ctx.fillRect(sx + 10, y + 7, pw - 20, 6);
      sx += pw + 10;
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  return tex;
}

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
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 10.5);

  const textures = [
    createResumeTexture(THREE, 0),
    createResumeTexture(THREE, 1),
    createResumeTexture(THREE, 2),
  ];

  const sheetGeo = new THREE.PlaneGeometry(1.75, 2.47);
  const shadowGeo = new THREE.PlaneGeometry(1.79, 2.51);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x2A2720,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
  });

  const materials = textures.map((tex) => new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  }));

  const sheetConfigs = [
    { x: -5.4, y: 1.9, z: -1.6, mx: -1.65, my: 3.3, mz: -2.2, rx: 0.12, ry: 0.28, rz: -0.08, phase: 0.0, speed: 0.34, varIdx: 0 },
    { x: 5.5, y: 1.6, z: -2.0, mx: 1.65, my: 2.7, mz: -2.6, rx: -0.1, ry: -0.26, rz: 0.09, phase: 1.4, speed: 0.3, varIdx: 1 },
    { x: -6.0, y: -1.8, z: -1.2, mx: -1.55, my: -2.3, mz: -1.8, rx: -0.08, ry: 0.22, rz: 0.06, phase: 2.5, speed: 0.38, varIdx: 2 },
    { x: 5.8, y: -2.0, z: -1.4, mx: 1.55, my: -2.8, mz: -2.0, rx: 0.1, ry: -0.2, rz: -0.07, phase: 3.8, speed: 0.32, varIdx: 0 },
    { x: -3.7, y: 3.5, z: -4.2, mx: -1.1, my: 4.5, mz: -3.8, rx: 0.16, ry: 0.14, rz: 0.12, phase: 4.7, speed: 0.25, varIdx: 1 },
    { x: 3.9, y: -3.4, z: -4.0, mx: 1.15, my: -4.2, mz: -3.6, rx: -0.15, ry: -0.18, rz: -0.1, phase: 5.4, speed: 0.27, varIdx: 2 },
    { x: -7.5, y: 0.1, z: -3.4, mx: -1.9, my: 0.3, mz: -3.2, rx: 0.06, ry: 0.34, rz: -0.05, phase: 2.0, speed: 0.26, varIdx: 1 },
    { x: 7.5, y: -0.2, z: -3.6, mx: 1.9, my: -0.4, mz: -3.4, rx: -0.06, ry: -0.32, rz: 0.05, phase: 4.1, speed: 0.28, varIdx: 0 },
  ];

  const sheets = sheetConfigs.map((cfg) => {
    const holder = new THREE.Group();
    holder.rotation.set(cfg.rx, cfg.ry, cfg.rz);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(0.05, -0.06, -0.03);
    holder.add(shadow);

    const page = new THREE.Mesh(sheetGeo, materials[cfg.varIdx]);
    holder.add(page);

    holder.userData = { ...cfg, curY: cfg.y };
    scene.add(holder);
    return holder;
  });

  const applyResponsiveLayout = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(1, h);
    const isMobile = aspect < 0.85;

    camera.fov = isMobile ? 52 : 44;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);

    for (const s of sheets) {
      const d = s.userData;
      const scale = isMobile ? 0.72 : 1;
      s.scale.set(scale, scale, 1);
      s.position.x = isMobile ? d.mx : d.x;
      s.position.z = isMobile ? d.mz : d.z;
      d.curY = isMobile ? d.my : d.y;
      s.position.y = d.curY;
    }
    materials.forEach((m) => {
      m.opacity = isMobile ? 0.48 : 0.62;
    });
  };
  applyResponsiveLayout();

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
    applyResponsiveLayout();
  };
  window.addEventListener('resize', onResize);

  let rafId = null;
  let t = 0;

  const renderFrame = (timeStep) => {
    t += timeStep;
    mouseX += (targetMouseX - mouseX) * 0.045;
    mouseY += (targetMouseY - mouseY) * 0.045;

    camera.position.x = mouseX * 0.45;
    camera.position.y = -mouseY * 0.32;
    camera.lookAt(0, 0, -1.5);

    for (const s of sheets) {
      const { curY, rx, ry, phase, speed } = s.userData;
      s.position.y = curY + Math.sin(t * speed + phase) * 0.2;
      s.rotation.x = rx + Math.sin(t * speed * 0.7 + phase) * 0.035;
      s.rotation.y = ry + Math.cos(t * speed * 0.6 + phase) * 0.045;
    }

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
    shadowGeo.dispose();
    shadowMat.dispose();
    materials.forEach((m) => m.dispose());
    textures.forEach((tex) => tex.dispose());
    renderer.dispose();
  };
}
