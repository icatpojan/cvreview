import { ArrowLeft, Plus, Trash2 } from 'lucide';
import { h, icon, formatPhoneID } from '../core/dom.js';
import { createPhotoSlot } from '../components/photo-slot.js';
import { COMMON_FIELDS } from '../parsing/heuristics.js';

export function mountQuickForm(root, { getState, setState, go }) {
  const updateQuick = (patch) => {
    const cur = getState();
    setState({ quickInput: { ...cur.quickInput, ...patch } });
  };

  const render = () => {
    const cur = getState();
    const q = cur.quickInput;
    const isFree = q.mode !== 'form';
    const canContinue = Boolean(
      q.name.trim() && (isFree ? q.freeText.trim().length >= 15 : q.experiences.some((e) => e.title.trim()) || q.educations.some((ed) => ed.degree.trim() || ed.school.trim()))
    );

    const modeTabs = h(
      'div',
      { className: 'segmented', style: { marginBottom: '20px' } },
      h('button', {
        type: 'button',
        className: `segmented-btn ${isFree ? 'active' : ''}`,
        'aria-pressed': String(isFree),
        onClick: () => { updateQuick({ mode: 'freeform' }); render(); },
      }, 'Tulis bebas'),
      h('button', {
        type: 'button',
        className: `segmented-btn ${!isFree ? 'active' : ''}`,
        'aria-pressed': String(!isFree),
        onClick: () => { updateQuick({ mode: 'form' }); render(); },
      }, 'Isi form')
    );

    const contactFields = h(
      'div',
      {},
      h(
        'div',
        { className: 'field-row' },
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'qf-name' }, 'Nama lengkap *'),
          h('input', {
            id: 'qf-name',
            className: 'input',
            value: q.name,
            placeholder: 'Budi Santoso',
            onInput: (e) => { updateQuick({ name: e.target.value }); updateNextBtn(); },
          })
        ),
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'qf-field' }, 'Bidang pekerjaan'),
          h('input', {
            id: 'qf-field',
            className: 'input',
            list: 'qf-field-list',
            value: cur.prefs.field || '',
            placeholder: 'Web Developer, Akuntansi, dll.',
            onInput: (e) => setState({ prefs: { ...getState().prefs, field: e.target.value } }),
          }),
          h('datalist', { id: 'qf-field-list' }, ...COMMON_FIELDS.map((f) => h('option', { value: f })))
        )
      ),
      h(
        'div',
        { className: 'field-row' },
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'qf-email' }, 'Email'),
          h('input', {
            id: 'qf-email',
            type: 'email',
            className: 'input',
            value: q.email,
            placeholder: 'budi.santoso@gmail.com',
            onInput: (e) => updateQuick({ email: e.target.value }),
          })
        ),
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'qf-phone' }, 'No. HP'),
          h('input', {
            id: 'qf-phone',
            type: 'tel',
            className: 'input',
            value: q.phone,
            placeholder: '+62 812-3456-7890',
            onBlur: (e) => {
              const formatted = formatPhoneID(e.target.value);
              e.target.value = formatted;
              updateQuick({ phone: formatted });
            },
            onInput: (e) => updateQuick({ phone: e.target.value }),
          })
        )
      ),
      h(
        'div',
        { className: 'field-row' },
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'qf-loc' }, 'Kota domisili'),
          h('input', {
            id: 'qf-loc',
            className: 'input',
            value: q.location,
            placeholder: 'Jakarta Selatan',
            onInput: (e) => updateQuick({ location: e.target.value }),
          })
        ),
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'qf-li' }, 'LinkedIn / Portofolio (opsional)'),
          h('input', {
            id: 'qf-li',
            className: 'input',
            value: q.linkedin,
            placeholder: 'linkedin.com/in/budisantoso',
            onInput: (e) => updateQuick({ linkedin: e.target.value }),
          })
        )
      )
    );

    const freeformBlock = h(
      'div',
      { className: 'field' },
      h('label', { className: 'field-label', htmlFor: 'qf-free' }, 'Ceritakan singkat tentang pengalaman, pendidikan, dan keahlianmu *'),
      h('textarea', {
        id: 'qf-free',
        className: 'textarea',
        value: q.freeText,
        placeholder: 'Contoh: Lulusan S1 Akuntansi Unpad 2023, IPK 3,58. Pernah magang 6 bulan di KAP bagian audit. Kerja 1 tahun sebagai Staff Finance di PT Maju, mengelola rekonsiliasi 10 rekening bank. Bisa Excel, Accurate, SAP. Ikut BEM jadi bendahara.',
        onInput: (e) => { updateQuick({ freeText: e.target.value }); updateNextBtn(); },
      }),
      h('div', { className: 'field-help' }, 'Tidak perlu rapi. Bisa juga langsung tempel isi profil LinkedIn kamu.')
    );

    const structuredBlock = h(
      'div',
      {},
      h('div', { className: 'field-label', style: { marginBottom: '8px' } }, 'Pengalaman kerja / magang'),
      ...q.experiences.map((exp, idx) =>
        h(
          'div',
          { className: 'entry-box' },
          h('div', { className: 'entry-box-head' },
            h('span', {}, `Pengalaman ${idx + 1}`),
            q.experiences.length > 1
              ? h('button', {
                  type: 'button',
                  className: 'btn-danger-ghost',
                  onClick: () => {
                    const next = q.experiences.filter((_, i) => i !== idx);
                    updateQuick({ experiences: next });
                    render();
                  },
                }, icon(Trash2, 14))
              : null
          ),
          h('div', { className: 'field-row' },
            h('div', { className: 'field' },
              h('input', {
                className: 'input',
                placeholder: 'Jabatan (mis. Web Developer)',
                value: exp.title,
                onInput: (e) => {
                  const next = structuredClone(q.experiences);
                  next[idx].title = e.target.value;
                  updateQuick({ experiences: next });
                  updateNextBtn();
                },
              })
            ),
            h('div', { className: 'field' },
              h('input', {
                className: 'input',
                placeholder: 'Perusahaan',
                value: exp.company,
                onInput: (e) => {
                  const next = structuredClone(q.experiences);
                  next[idx].company = e.target.value;
                  updateQuick({ experiences: next });
                },
              })
            )
          ),
          h('div', { className: 'field-row' },
            h('div', { className: 'field' },
              h('input', {
                className: 'input',
                placeholder: 'Mulai (mis. Jan 2023)',
                value: exp.start,
                onInput: (e) => {
                  const next = structuredClone(q.experiences);
                  next[idx].start = e.target.value;
                  updateQuick({ experiences: next });
                },
              })
            ),
            h('div', { className: 'field' },
              h('input', {
                className: 'input',
                placeholder: 'Selesai (mis. Sekarang)',
                value: exp.end,
                onInput: (e) => {
                  const next = structuredClone(q.experiences);
                  next[idx].end = e.target.value;
                  updateQuick({ experiences: next });
                },
              })
            )
          ),
          h('textarea', {
            className: 'textarea',
            style: { minHeight: '84px' },
            placeholder: 'Apa yang kamu kerjakan dan hasilnya? (1 baris per poin)',
            value: exp.bullets,
            onInput: (e) => {
              const next = structuredClone(q.experiences);
              next[idx].bullets = e.target.value;
              updateQuick({ experiences: next });
            },
          })
        )
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'btn btn-outline btn-sm',
          style: { marginBottom: '20px' },
          onClick: () => {
            updateQuick({
              experiences: [...q.experiences, { title: '', company: '', start: '', end: '', bullets: '' }],
            });
            render();
          },
        },
        icon(Plus, 15),
        'Tambah pengalaman'
      ),

      h('div', { className: 'field-label', style: { marginBottom: '8px' } }, 'Pendidikan terakhir'),
      ...q.educations.map((ed, idx) =>
        h(
          'div',
          { className: 'entry-box' },
          h('div', { className: 'field-row' },
            h('div', { className: 'field' },
              h('input', {
                className: 'input',
                placeholder: 'Jurusan & Gelar (mis. S1 Informatika)',
                value: ed.degree,
                onInput: (e) => {
                  const next = structuredClone(q.educations);
                  next[idx].degree = e.target.value;
                  updateQuick({ educations: next });
                  updateNextBtn();
                },
              })
            ),
            h('div', { className: 'field' },
              h('input', {
                className: 'input',
                placeholder: 'Kampus / Sekolah',
                value: ed.school,
                onInput: (e) => {
                  const next = structuredClone(q.educations);
                  next[idx].school = e.target.value;
                  updateQuick({ educations: next });
                  updateNextBtn();
                },
              })
            )
          ),
          h('div', { className: 'field-row' },
            h('div', { className: 'field', style: { marginBottom: 0 } },
              h('input', {
                className: 'input',
                placeholder: 'Tahun (mis. 2019 – 2023)',
                value: ed.year,
                onInput: (e) => {
                  const next = structuredClone(q.educations);
                  next[idx].year = e.target.value;
                  updateQuick({ educations: next });
                },
              })
            ),
            h('div', { className: 'field', style: { marginBottom: 0 } },
              h('input', {
                className: 'input',
                placeholder: 'IPK (opsional, mis. 3,60/4,00)',
                value: ed.gpa,
                onInput: (e) => {
                  const next = structuredClone(q.educations);
                  next[idx].gpa = e.target.value;
                  updateQuick({ educations: next });
                },
              })
            )
          )
        )
      ),

      h('div', { className: 'field' },
        h('label', { className: 'field-label', htmlFor: 'qf-skills' }, 'Keahlian & tools (pisahkan dengan koma)'),
        h('input', {
          id: 'qf-skills',
          className: 'input',
          value: q.skills,
          placeholder: 'Microsoft Excel, SQL, Python, Power BI, Figma',
          onInput: (e) => updateQuick({ skills: e.target.value }),
        })
      )
    );

    const nextBtn = h(
      'button',
      {
        type: 'button',
        className: 'btn btn-primary',
        disabled: !canContinue,
        onClick: () => go('confirm'),
      },
      'Lanjut',
      h('span', { className: 'kbd-hint' }, '↵')
    );

    const updateNextBtn = () => {
      const cq = getState().quickInput;
      const ok = Boolean(
        cq.name.trim() && (cq.mode !== 'form'
          ? cq.freeText.trim().length >= 15
          : cq.experiences.some((e) => e.title.trim()) || cq.educations.some((ed) => ed.degree.trim() || ed.school.trim()))
      );
      nextBtn.disabled = !ok;
    };

    const el = h(
      'div',
      { className: 'main-col' },
      h('h1', { className: 'step-title', tabIndex: -1 }, 'Ceritakan tentang dirimu'),
      h('p', { className: 'step-sub' }, 'Isi secukupnya saja. Kami susun menjadi CV yang rapi dan fokus pada dampak.'),
      modeTabs,
      contactFields,
      isFree ? freeformBlock : structuredBlock,
      createPhotoSlot({
        photo: cur.photo,
        onChange: (photo) => {
          setState({ photo, prefs: { ...getState().prefs, withPhoto: Boolean(photo) } });
          render();
        },
      }),
      h(
        'div',
        { className: 'step-footer' },
        h('button', { type: 'button', className: 'btn btn-ghost', onClick: () => go('hasCv') }, icon(ArrowLeft, 16), 'Kembali'),
        nextBtn
      )
    );

    root.replaceChildren(el);
  };

  render();
  root.querySelector('.step-title')?.focus();
  return () => {};
}
