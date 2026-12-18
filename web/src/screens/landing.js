import { ArrowRight } from 'lucide';
import { h, icon, relativeTimeID } from '../core/dom.js';
import { resetSession } from '../core/store.js';

export function mountLanding(root, { state, go }) {
  const hasSavedResult = Boolean(state.result?.cv?.name);

  const el = h(
    'div',
    { className: 'main-col landing-hero' },
    hasSavedResult
      ? h(
          'div',
          { className: 'resume-banner' },
          h(
            'div',
            {},
            h('strong', {}, `Lanjutkan CV terakhir: ${state.result.cv.name}`),
            state.updatedAt ? h('span', { style: { color: 'var(--ink-3)', marginLeft: '8px', fontSize: '12.5px' } }, relativeTimeID(state.updatedAt)) : null
          ),
          h(
            'div',
            { style: { display: 'flex', gap: '8px' } },
            h('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => go('result') }, 'Buka hasil'),
            h('button', {
              type: 'button',
              className: 'btn-ghost',
              style: { fontSize: '13px', height: '36px' },
              onClick: async () => {
                await resetSession();
                go('hasCv');
              },
            }, 'Mulai baru')
          )
        )
      : null,

    h('h1', { className: 'landing-title', tabIndex: -1 }, 'CV kamu, dirapikan untuk lolos ATS dan disesuaikan dengan lowongan yang kamu incar.'),

    h(
      'div',
      { className: 'landing-actions' },
      h(
        'button',
        { type: 'button', className: 'btn btn-primary', onClick: () => go('hasCv') },
        'Mulai sekarang',
        icon(ArrowRight, 16)
      ),
      h('span', { className: 'landing-hint' }, 'atau tarik file CV langsung ke halaman ini')
    ),

    h('div', { className: 'landing-trust' }, 'Gratis · Tanpa daftar · CV tidak disimpan di server'),

    h(
      'div',
      { className: 'compare-box', 'aria-label': 'Contoh perbaikan CV' },
      h(
        'div',
        { className: 'compare-col' },
        h('div', { className: 'compare-label' }, 'Sebelum'),
        h('p', { className: 'compare-item' }, 'Bertanggung jawab atas laporan keuangan bulanan perusahaan.'),
        h('p', { className: 'compare-item' }, 'Membuat website untuk klien dan melakukan maintenance.')
      ),
      h(
        'div',
        { className: 'compare-col' },
        h('div', { className: 'compare-label' }, 'Sesudah'),
        h('p', { className: 'compare-item' }, 'Menyusun laporan keuangan bulanan 4 unit bisnis dengan otomatisasi Excel, memangkas waktu closing dari 10 menjadi 6 hari kerja.'),
        h('p', { className: 'compare-item' }, 'Mengembangkan 8 aplikasi web klien dengan Laravel, MySQL, dan JavaScript; 95% proyek selesai tepat waktu.')
      )
    )
  );

  root.replaceChildren(el);
  return () => {};
}
