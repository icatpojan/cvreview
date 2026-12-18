/**
 * Client-side photo quality checks: brightness, resolution, and Laplacian blur variance.
 */
export function analyzePhotoQuality(img) {
  const notes = [];
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  if (w < 300 || h < 350) {
    notes.push('Resolusi foto agak rendah, hasil cetak mungkin kurang tajam.');
  }

  // Downsample for fast pixel analysis
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const gray = new Float32Array(size * size);
  let sumLum = 0;
  for (let i = 0; i < size * size; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = l;
    sumLum += l;
  }
  const avgLum = sumLum / (size * size);

  let autoBrighten = 1;
  if (avgLum < 85) {
    autoBrighten = Math.min(1.32, 110 / Math.max(40, avgLum));
    notes.push('Pencahayaan sedikit gelap — sudah kami cerahkan otomatis.');
  } else if (avgLum > 225) {
    notes.push('Foto terlihat terlalu terang (overexposed).');
  }

  // Laplacian variance for sharpness/blur detection
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const idx = y * size + x;
      const lap =
        gray[idx - size] +
        gray[idx + size] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }
  const mean = lapSum / count;
  const variance = lapSqSum / count - mean * mean;
  if (variance < 45) {
    notes.push('Foto terlihat agak buram. Sebaiknya pakai foto yang lebih tajam.');
  }

  return { width: w, height: h, avgLum, autoBrighten, blurVariance: variance, notes };
}

/**
 * Simple corner-sampled flood-fill background replacement for studio/plain portraits.
 * Preserves subject while cleanly swapping relatively uniform backgrounds.
 */
export function applyBackgroundReplace(ctx, width, height, targetHex) {
  if (!targetHex || targetHex === 'original') return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  // Sample average color from top-left and top-right corners
  const samplePatch = (sx, sy) => {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = sy; y < sy + 12; y++) {
      for (let x = sx; x < sx + 12; x++) {
        const i = (y * width + x) * 4;
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
    }
    return [r / n, g / n, b / n];
  };

  const c1 = samplePatch(2, 2);
  const c2 = samplePatch(width - 14, 2);
  const bgR = (c1[0] + c2[0]) / 2;
  const bgG = (c1[1] + c2[1]) / 2;
  const bgB = (c1[2] + c2[2]) / 2;

  const tr = parseInt(targetHex.slice(1, 3), 16);
  const tg = parseInt(targetHex.slice(3, 5), 16);
  const tb = parseInt(targetHex.slice(5, 7), 16);

  // Flood fill from top & side edges
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x, y) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    const p = idx * 4;
    const dist = Math.hypot(d[p] - bgR, d[p + 1] - bgG, d[p + 2] - bgB);
    if (dist < 54) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, 1);
  }
  for (let y = 0; y < Math.floor(height * 0.7); y++) {
    pushIfBg(0, y);
    pushIfBg(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    const p = idx * 4;
    d[p] = tr;
    d[p + 1] = tg;
    d[p + 2] = tb;

    if (x > 0) pushIfBg(x - 1, y);
    if (x < width - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < height - 1) pushIfBg(x, y + 1);
  }

  ctx.putImageData(imgData, 0, 0);
}
