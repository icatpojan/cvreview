let pdfjsPromise = null;

async function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import('pdfjs-dist');
      const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url);
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl.href;
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

export async function parsePdfFile(file) {
  const pdfjs = await loadPdfJs();
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const pages = doc.numPages;

  const pageTexts = [];
  let twoColumnSignals = 0;
  let totalItems = 0;

  for (let p = 1; p <= pages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    // Sort items top-to-bottom, left-to-right for reading order
    const items = content.items
      .filter((it) => typeof it.str === 'string' && it.str.trim().length > 0)
      .map((it) => ({
        str: it.str,
        x: it.transform[4],
        y: viewport.height - it.transform[5],
        w: it.width || 0,
      }));

    totalItems += items.length;

    // Detect 2-column layout: many short lines starting near the right half of the page
    const midX = viewport.width * 0.45;
    let rightStartLines = 0;
    const rows = [];
    for (const it of items) {
      let row = rows.find((r) => Math.abs(r.y - it.y) < 4);
      if (!row) {
        row = { y: it.y, items: [] };
        rows.push(row);
      }
      row.items.push(it);
    }
    rows.sort((a, b) => a.y - b.y);
    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x);
      if (row.items.length >= 2) {
        const first = row.items[0];
        const second = row.items[1];
        if (first.x < midX * 0.6 && second.x > midX && second.x - (first.x + first.w) > 40) {
          rightStartLines++;
        }
      }
    }
    if (rightStartLines > 8) twoColumnSignals++;

    const text = rows
      .map((r) => {
        let line = '';
        for (let idx = 0; idx < r.items.length; idx++) {
          const cur = r.items[idx];
          if (idx === 0) {
            line += cur.str;
          } else {
            const prev = r.items[idx - 1];
            const gap = cur.x - (prev.x + prev.w);
            const needsSpace = gap > 1.4 && !/\s$/.test(line) && !/^\s/.test(cur.str);
            line += (needsSpace ? ' ' : '') + cur.str;
          }
        }
        return line.trim();
      })
      .filter(Boolean)
      .join('\n');
    pageTexts.push(text);
  }

  // Render page 1 thumbnail
  let thumbDataUrl = null;
  try {
    const firstPage = await doc.getPage(1);
    const vp = firstPage.getViewport({ scale: 0.35 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    await firstPage.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    thumbDataUrl = canvas.toDataURL('image/jpeg', 0.75);
  } catch {
    thumbDataUrl = null;
  }

  const fullText = pageTexts.join('\n\n').trim();
  const isScan = fullText.length < 80 || totalItems < 10;

  let isCvHelperOutput = false;
  try {
    const meta = await doc.getMetadata();
    const info = meta?.info || {};
    const creator = String(info.Creator || '');
    const producer = String(info.Producer || '');
    const keywords = String(info.Keywords || '');
    if (
      keywords.includes('cvhelper-fp:') ||
      creator === 'CVHelper' ||
      producer.includes('CVHelper')
    ) {
      isCvHelperOutput = true;
    }
  } catch {
    // ignore metadata read errors
  }

  return {
    pages,
    text: fullText,
    thumbDataUrl,
    isCvHelperOutput,
    structure: {
      isScan,
      hasTwoColumns: twoColumnSignals > 0,
      pages,
      extractable: !isScan,
    },
  };
}
