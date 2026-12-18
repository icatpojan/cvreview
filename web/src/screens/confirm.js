import { ArrowLeft } from 'lucide';
import { h, icon } from '../core/dom.js';
import { COMMON_FIELDS } from '../parsing/heuristics.js';

export function mountConfirm(root, { getState, setState, go }) {
  const updatePref = (patch) => {
    setState({ prefs: { ...getState().prefs, ...patch } });
    render();
  };

  const render = () => {
    const cur = getState();
    const p = cur.prefs;

    const seg = (options, current, onPick) =>
      h(
        'div',
        { className: 'segmented' },
        ...options.map((o) =>
          h('button', {
            type: 'button',
            className: `segmented-btn ${current === o.value ? 'active' : ''}`,
            'aria-pressed': String(current === o.value),
            onClick: () => onPick(o.value),
          }, o.label)
        )
      );

    const el = h(
      'div',
      { className: 'main-col' },
      h('h1', { className: 'step-title', tabIndex: -1 }, 'Sudah benar?'),
      h('p', { className: 'step-sub' }, 'Pengaturan ini sudah kami tebak dari datamu. Ubah jika perlu, atau langsung lanjut.'),

      h(
        'div',
        { className: 'field' },
        h('label', { className: 'field-label', htmlFor: 'confirm-field' }, 'Bidang pekerjaan target'),
        h('input', {
          id: 'confirm-field',
          className: 'input',
          list: 'confirm-fields-list',
          value: p.field || '',
          placeholder: 'Contoh: Web Developer, Digital Marketing, Finance',
          onInput: (e) => setState({ prefs: { ...getState().prefs, field: e.target.value } }),
        }),
        h('datalist', { id: 'confirm-fields-list' }, ...COMMON_FIELDS.map((f) => h('option', { value: f })))
      ),

      h(
        'div',
        { className: 'field' },
        h('span', { className: 'field-label' }, 'Bahasa CV'),
        seg(
          [{ value: 'id', label: 'Indonesia' }, { value: 'en', label: 'English' }],
          p.lang,
          (lang) => updatePref({ lang })
        )
      ),

      h(
        'div',
        { className: 'field' },
        h('span', { className: 'field-label' }, 'Jenis CV'),
        seg(
          [{ value: false, label: 'Tanpa foto' }, { value: true, label: 'Dengan foto' }],
          p.withPhoto,
          (withPhoto) => updatePref({ withPhoto })
        ),
        h('div', { className: 'field-help' },
          p.withPhoto && !cur.photo
            ? 'Kamu belum upload foto — kamu tetap bisa menambahkannya nanti di halaman hasil.'
            : 'Tanpa foto disarankan untuk perusahaan multinasional, startup tech, dan luar negeri.'
        )
      ),

      h(
        'div',
        { className: 'field' },
        h('span', { className: 'field-label' }, 'Level karier'),
        seg(
          [
            { value: 'fresh', label: 'Fresh grad' },
            { value: 'junior', label: 'Junior (1–3 thn)' },
            { value: 'mid', label: 'Mid (3–7 thn)' },
            { value: 'senior', label: 'Senior (7+ thn)' },
          ],
          p.level,
          (level) => updatePref({ level })
        )
      ),

      h(
        'div',
        { className: 'step-footer' },
        h(
          'button',
          { type: 'button', className: 'btn btn-ghost', onClick: () => go(cur.hasCv ? 'upload' : 'quickForm') },
          icon(ArrowLeft, 16),
          'Kembali'
        ),
        h(
          'button',
          { type: 'button', className: 'btn btn-primary', onClick: () => go('job') },
          'Benar, lanjut',
          h('span', { className: 'kbd-hint' }, '↵')
        )
      )
    );

    root.replaceChildren(el);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && e.target.tagName !== 'INPUT') {
      go('job');
    } else if (e.key === 'Escape') {
      go(getState().hasCv ? 'upload' : 'quickForm');
    }
  };
  window.addEventListener('keydown', onKeyDown);

  render();
  root.querySelector('.step-title')?.focus();
  return () => window.removeEventListener('keydown', onKeyDown);
}
