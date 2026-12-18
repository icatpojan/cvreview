const BLACKLIST_RE = [
  /dalam rangka/i,
  /guna mendukung/i,
  /guna meningkatkan/i,
  /berperan aktif dalam/i,
  /turut serta dalam/i,
  /bertanggung jawab penuh/i,
  /secara efektif dan efisien/i,
  /responsible for managing/i,
  /played a key role in helping/i,
];

/**
 * Guardrails for Delta Patch output from Gemini LICD mode.
 */
export function filterSafePatches(originalProfile, patchResult, { allowLocked = false } = {}) {
  if (!originalProfile || !patchResult) return patchResult;

  // Build map of original bullets
  const origBullets = new Map();
  for (const exp of originalProfile.experiences || []) {
    for (const b of exp.bullets || []) {
      const id = b.id;
      const txt = typeof b === 'string' ? b : (b.text || b.originalText || '');
      if (id) origBullets.set(id, { txt, locked: Boolean(b.locked) });
    }
  }
  for (const prj of originalProfile.projects || []) {
    for (const b of prj.bullets || []) {
      const id = b.id;
      const txt = typeof b === 'string' ? b : (b.text || b.originalText || '');
      if (id) origBullets.set(id, { txt, locked: Boolean(b.locked) });
    }
  }

  // Filter p[] patches through Quality Gate
  if (Array.isArray(patchResult.p)) {
    patchResult.p = patchResult.p.filter((item) => {
      if (!item?.id || !item?.t) return false;
      const orig = origBullets.get(item.id);
      if (orig?.locked && !allowLocked) return false;

      const words = item.t.trim().split(/\s+/).length;
      if (words > 24) return false;
      if (BLACKLIST_RE.some((re) => re.test(item.t))) return false;

      if (orig) {
        const origNums = orig.txt.match(/\d+([.,]\d+)?/g) || [];
        const nextNums = item.t.match(/\d+([.,]\d+)?/g) || [];
        if (origNums.length > 0 && nextNums.length === 0) return false;
      }
      return true;
    });
  }

  // Ensure skillGroups never hallucinate brand-new skills
  const origText = JSON.stringify(originalProfile).toLowerCase();
  if (Array.isArray(patchResult.sg)) {
    patchResult.sg = patchResult.sg
      .map((g) => ({
        c: g.c,
        i: (g.i || []).filter((skill) => origText.includes(String(skill).toLowerCase())),
      }))
      .filter((g) => g.i.length > 0);
  }

  return patchResult;
}
