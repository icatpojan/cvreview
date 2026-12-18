export async function parseDocxFile(file) {
  const mammoth = await import('mammoth');
  const buf = await file.arrayBuffer();
  const [rawRes, htmlRes] = await Promise.all([
    mammoth.extractRawText({ arrayBuffer: buf }),
    mammoth.convertToHtml({ arrayBuffer: buf }),
  ]);

  const text = (rawRes.value || '').trim();
  const html = htmlRes.value || '';
  const hasTables = /<table[\s>]/i.test(html);
  const estPages = Math.max(1, Math.ceil(text.length / 2600));

  return {
    pages: estPages,
    text,
    thumbDataUrl: null,
    structure: {
      isScan: text.length < 40,
      hasTwoColumns: hasTables,
      hasTables,
      pages: estPages,
      extractable: text.length >= 40,
    },
  };
}
