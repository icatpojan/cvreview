import { TRANSFERABLE_MAP } from './dictionaries.js';
import { flattenProfileText, getProfileSkills } from './ats.js';
import { expandCandidateSkills, normalizeSkillName } from './archetypes.js';

const STATUS_SCORE = {
  match: 1.0,
  hidden_confirmed: 1.0,
  transferable: 0.6,
  partial: 0.5,
  hidden: 0.25,
  gap: 0,
};

const TYPE_WEIGHT = {
  must: 3,
  tool: 2,
  experience: 2,
  nice: 1,
  soft: 0.5,
};

export function evaluateRequirements(profile, job, confirmedSkills = []) {
  if (!job?.requirements?.length) return { score: null, items: [] };

  const fullText = flattenProfileText(profile).toLowerCase();
  const baseSkills = [...getProfileSkills(profile), ...confirmedSkills];
  const expandedSkills = expandCandidateSkills(baseSkills);

  let weightedSum = 0;
  let totalWeight = 0;

  const items = job.requirements.map((req, idx) => {
    const kw = (req.keyword || req.text || '').trim();
    const kwNorm = normalizeSkillName(kw);
    const kwLower = kw.toLowerCase();
    const weight = req.weight || TYPE_WEIGHT[req.type] || 2;
    totalWeight += weight;

    let status = req.status || 'gap';
    let note = req.note || '';
    let estDays = req.est_days || 10;

    if (!req.status) {
      if (kwNorm && (expandedSkills.has(kwNorm) || fullText.includes(kwLower))) {
        status = 'match';
        note = expandedSkills.has(kwNorm) && !baseSkills.some((b) => normalizeSkillName(b) === kwNorm)
          ? 'Terpenuhi otomatis dari skill terkait yang sudah kamu kuasai.'
          : 'Sudah muncul di CV kamu.';
      } else {
        let foundTransfer = null;
        for (const [have, targets] of Object.entries(TRANSFERABLE_MAP)) {
          if (expandedSkills.has(have) || fullText.includes(have)) {
            const hit = targets.find((t) => kwNorm.includes(t.to) || t.to.includes(kwNorm));
            if (hit) {
              foundTransfer = { have, days: hit.days };
              break;
            }
          }
        }
        if (foundTransfer) {
          status = 'transferable';
          estDays = foundTransfer.days;
          note = `Serumpun dengan ${foundTransfer.have.toUpperCase()} yang sudah kamu kuasai (estimasi kejar ±${foundTransfer.days} hari).`;
        } else {
          status = 'gap';
          note = req.type === 'must'
            ? 'Syarat wajib belum terlihat di CV. Pelajari dan buat mini proyek sebagai bukti.'
            : 'Nilai plus — pelajari dasar-dasarnya jika masih ada waktu.';
        }
      }
    }

    const sVal = STATUS_SCORE[status] ?? 0;
    weightedSum += weight * sVal;

    return {
      id: req.id || `req_${idx}`,
      text: req.text || kw,
      keyword: kw,
      type: req.type || 'must',
      weight,
      status,
      note,
      estDays,
      priority: req.type === 'must' ? (status === 'gap' || status === 'partial' ? 'P1' : 'P2') : 'P3',
    };
  });

  const score = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
  return { score, items };
}

export function interpretMatchScore(score) {
  if (score === null || score === undefined) return null;
  if (score >= 80) return { label: 'Sangat cocok', tone: 'good', advice: 'Profilmu kuat untuk posisi ini. Siap dikirim setelah cek akhir.' };
  if (score >= 60) return { label: 'Layak kirim', tone: 'good', advice: 'Memenuhi mayoritas kriteria. Siapkan diri untuk 1–2 gap yang tersisa.' };
  if (score >= 40) return { label: 'Perlu persiapan', tone: 'warn', advice: 'Ada beberapa syarat wajib yang belum cocok. Ikuti rencana belajar sebelum tes.' };
  return { label: 'Peluang kecil', tone: 'bad', advice: 'Banyak syarat wajib belum terpenuhi. Pertimbangkan posisi lain yang lebih dekat dengan pengalamanmu.' };
}
