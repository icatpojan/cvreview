import { h } from '../core/dom.js';
import { animateRemove } from '../core/motion.js';
import { analyzePhotoQuality, applyBackgroundReplace } from '../photo/quality.js';

const BG_OPTIONS = [
  { id: 'original', label: 'Asli', color: 'original' },
  { id: 'white', label: 'Putih', color: '#FFFFFF' },
  { id: 'gray', label: 'Abu', color: '#ECEEF1' },
  { id: 'blue', label: 'Biru', color: '#1E40AF' },
  { id: 'red', label: 'Merah', color: '#B91C1C' },
];

export function openPhotoEditor(fileOrDataUrl, initialOptions = {}) {
  return new Promise((resolve) => {
    const modalRoot = document.getElementById('modal-root');
    if (!modalRoot) {
      resolve(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    const srcUrl = typeof fileOrDataUrl === 'string'
      ? fileOrDataUrl
      : URL.createObjectURL(fileOrDataUrl);

    img.onload = () => {
      const quality = analyzePhotoQuality(img);
      let bg = initialOptions.bg || 'original';
      let shape = initialOptions.shape || 'rect';
      let zoom = 1;
      let offsetX = 0;
      let offsetY = 0;

      const canvasW = 240;
      const canvasH = 320;
      const canvas = h('canvas', { width: canvasW, height: canvasH });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      const baseScale = Math.max(canvasW / img.width, canvasH / img.height);
      // Slight upward framing bias for portraits
      offsetY = Math.max(-24, -(img.height * baseScale - canvasH) * 0.15);

      const renderCanvas = (targetCtx = ctx, w = canvasW, hgt = canvasH) => {
        const ratio = w / canvasW;
        targetCtx.clearRect(0, 0, w, hgt);
        targetCtx.fillStyle = '#FFFFFF';
        targetCtx.fillRect(0, 0, w, hgt);

        const s = baseScale * zoom * ratio;
        const drawW = img.width * s;
        const drawH = img.height * s;
        const dx = (w - drawW) / 2 + offsetX * ratio;
        const dy = (hgt - drawH) / 2 + offsetY * ratio;

        targetCtx.save();
        if (quality.autoBrighten > 1.02) {
          targetCtx.filter = `brightness(${quality.autoBrighten.toFixed(2)})`;
        }
        targetCtx.drawImage(img, dx, dy, drawW, drawH);
        targetCtx.restore();

        const bgOpt = BG_OPTIONS.find((o) => o.id === bg);
        if (bgOpt && bgOpt.color !== 'original') {
          applyBackgroundReplace(targetCtx, w, hgt, bgOpt.color);
        }
      };

      const canvasWrap = h('div', { className: `photo-canvas-wrap ${shape === 'round' ? 'round' : ''}` },
        canvas,
        h('div', { className: 'photo-guide' })
      );

      // Drag to pan
      let dragging = false;
      let startX = 0;
      let startY = 0;
      canvasWrap.addEventListener('pointerdown', (e) => {
        dragging = true;
        startX = e.clientX - offsetX;
        startY = e.clientY - offsetY;
        canvasWrap.setPointerCapture(e.pointerId);
      });
      canvasWrap.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        offsetX = e.clientX - startX;
        offsetY = e.clientY - startY;
        renderCanvas();
      });
      canvasWrap.addEventListener('pointerup', () => { dragging = false; });
      canvasWrap.addEventListener('wheel', (e) => {
        e.preventDefault();
        zoom = Math.min(2.6, Math.max(0.9, zoom - e.deltaY * 0.0015));
        zoomRange.value = String(zoom);
        renderCanvas();
      }, { passive: false });

      const zoomRange = h('input', {
        type: 'range',
        min: '0.9',
        max: '2.6',
        step: '0.05',
        value: '1',
        style: { width: '100%' },
        'aria-label': 'Perbesar atau perkecil foto',
        onInput: (e) => {
          zoom = Number(e.target.value);
          renderCanvas();
        },
      });

      const bgGroup = h('div', { className: 'segmented' });
      const renderBgButtons = () => {
        bgGroup.replaceChildren(
          ...BG_OPTIONS.map((opt) =>
            h('button', {
              type: 'button',
              className: `segmented-btn ${bg === opt.id ? 'active' : ''}`,
              'aria-pressed': String(bg === opt.id),
              onClick: () => {
                bg = opt.id;
                renderBgButtons();
                renderCanvas();
              },
            }, opt.label)
          )
        );
      };
      renderBgButtons();

      const shapeGroup = h('div', { className: 'segmented' });
      const renderShapeButtons = () => {
        shapeGroup.replaceChildren(
          ...[{ id: 'rect', label: 'Persegi 3×4' }, { id: 'round', label: 'Bulat' }].map((opt) =>
            h('button', {
              type: 'button',
              className: `segmented-btn ${shape === opt.id ? 'active' : ''}`,
              'aria-pressed': String(shape === opt.id),
              onClick: () => {
                shape = opt.id;
                canvasWrap.classList.toggle('round', shape === 'round');
                renderShapeButtons();
              },
            }, opt.label)
          )
        );
      };
      renderShapeButtons();

      const close = (result) => {
        if (typeof fileOrDataUrl !== 'string') URL.revokeObjectURL(srcUrl);
        animateRemove(backdrop);
        resolve(result);
      };

      const exportPhoto = () => {
        const outW = 600;
        const outH = shape === 'round' ? 600 : 800;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
        renderCanvas(outCtx, outW, outH);
        const dataUrl = outCanvas.toDataURL('image/jpeg', 0.86);
        close({ dataUrl, bg, shape, qualityNotes: quality.notes });
      };

      const backdrop = h(
        'div',
        {
          className: 'modal-backdrop',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': 'Atur foto CV',
          onClick: (e) => { if (e.target === backdrop) close(null); },
        },
        h(
          'div',
          { className: 'modal-card' },
          h('h2', { className: 'modal-title' }, 'Atur foto CV'),
          canvasWrap,
          h('div', { className: 'field' },
            h('label', { className: 'field-label' }, 'Perbesar / geser foto di atas'),
            zoomRange
          ),
          h('div', { className: 'field' },
            h('span', { className: 'field-label' }, 'Latar belakang'),
            bgGroup
          ),
          h('div', { className: 'field' },
            h('span', { className: 'field-label' }, 'Bentuk'),
            shapeGroup
          ),
          quality.notes.length
            ? h('div', { className: 'notice-bar' }, quality.notes.join(' '))
            : null,
          h('div', { className: 'modal-footer' },
            h('button', { type: 'button', className: 'btn btn-ghost', onClick: () => close(null) }, 'Batal'),
            h('button', { type: 'button', className: 'btn btn-primary', onClick: exportPhoto }, 'Pakai foto ini')
          )
        )
      );

      modalRoot.appendChild(backdrop);
      renderCanvas();
    };

    img.onerror = () => {
      if (typeof fileOrDataUrl !== 'string') URL.revokeObjectURL(srcUrl);
      resolve(null);
    };

    img.src = srcUrl;
  });
}
