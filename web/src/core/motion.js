const RIPPLE_SELECTOR = '.btn, .chip, .segmented-btn, .accordion-trigger, .panel-tab, .choice-card';
const pendingSegFlips = new Map();

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function getSegSignature(seg) {
  return Array.from(seg.querySelectorAll('.segmented-btn'))
    .map((b) => b.textContent?.trim() || '')
    .join('|');
}

function positionPill(seg, animateFrom = null) {
  const active = seg.querySelector('.segmented-btn.active, .segmented-btn[aria-pressed="true"]');
  if (!active) return;

  let pill = seg.querySelector(':scope > .segmented-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'segmented-pill';
    pill.setAttribute('aria-hidden', 'true');
    seg.prepend(pill);
    seg.classList.add('has-pill');
  }

  const targetLeft = active.offsetLeft;
  const targetWidth = active.offsetWidth;
  if (!targetWidth) return;

  if (animateFrom && animateFrom.width > 0) {
    pill.style.transition = 'none';
    pill.style.width = `${animateFrom.width}px`;
    pill.style.transform = `translateX(${animateFrom.left}px)`;
    void pill.offsetWidth;
    pill.style.transition = '';
  }

  pill.style.width = `${targetWidth}px`;
  pill.style.transform = `translateX(${targetLeft}px)`;
}

function syncAllSegmented(root = document) {
  const now = performance.now();
  const segs = root.querySelectorAll ? root.querySelectorAll('.segmented') : [];
  segs.forEach((seg) => {
    const sig = getSegSignature(seg);
    const pending = pendingSegFlips.get(sig);
    let animateFrom = null;
    if (pending && now - pending.ts < 400) {
      animateFrom = pending;
      pendingSegFlips.delete(sig);
    }
    positionPill(seg, animateFrom);
  });
}

export function setupMotionFeedback() {
  if (typeof document === 'undefined') return;
  const reduced = prefersReducedMotion();

  // Capture current active pill position right before click/render swaps DOM
  document.addEventListener(
    'pointerdown',
    (e) => {
      const segBtn = e.target?.closest?.('.segmented-btn');
      if (segBtn && !segBtn.disabled) {
        const seg = segBtn.closest('.segmented');
        if (seg) {
          const curActive = seg.querySelector('.segmented-btn.active, .segmented-btn[aria-pressed="true"]');
          if (curActive && curActive !== segBtn) {
            pendingSegFlips.set(getSegSignature(seg), {
              left: curActive.offsetLeft,
              width: curActive.offsetWidth,
              ts: performance.now(),
            });
          }
        }
      }

      if (reduced) return;
      const target = e.target?.closest?.(RIPPLE_SELECTOR);
      if (!target || target.disabled) return;

      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 1.8;
      const x = (e.clientX || rect.left + rect.width / 2) - rect.left - size / 2;
      const y = (e.clientY || rect.top + rect.height / 2) - rect.top - size / 2;

      const ripple = document.createElement('span');
      ripple.className = 'ui-ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;

      target.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      setTimeout(() => ripple.remove(), 550);
    },
    { passive: true }
  );

  // Keep sliding pills synced across DOM re-renders & active-class toggles
  if (!reduced && typeof MutationObserver !== 'undefined') {
    let scheduled = false;
    const scheduleSync = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        syncAllSegmented(document);
      });
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList' && (m.addedNodes.length || m.removedNodes.length)) {
          scheduleSync();
          return;
        }
        if (m.type === 'attributes' && m.target?.classList?.contains('segmented-btn')) {
          scheduleSync();
          return;
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'aria-pressed'],
    });
    window.addEventListener('resize', () => syncAllSegmented(document), { passive: true });
    syncAllSegmented(document);
  }
}

/**
 * Play exit animation before removing an element from the DOM.
 */
export function animateRemove(el, leaveClass = 'is-leaving', fallbackMs = 240) {
  if (!el || !el.isConnected) return;
  if (el.dataset.leaving === '1') return;
  if (prefersReducedMotion()) {
    el.remove();
    return;
  }

  el.dataset.leaving = '1';
  el.style.pointerEvents = 'none';
  el.classList.add(leaveClass);

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    el.remove();
  };

  el.addEventListener('animationend', (e) => {
    if (e.target === el) finish();
  }, { once: true });
  setTimeout(finish, fallbackMs);
}

/**
 * Toggle element visibility (`hidden`) with enter/exit motion.
 */
export function setHiddenAnimated(el, shouldHide, fallbackMs = 200) {
  if (!el) return;
  if (prefersReducedMotion()) {
    el.hidden = shouldHide;
    return;
  }

  if (!shouldHide) {
    if (!el.hidden && !el.classList.contains('is-leaving')) return;
    el.classList.remove('is-leaving');
    el.hidden = false;
    el.classList.remove('motion-enter');
    void el.offsetWidth;
    el.classList.add('motion-enter');
  } else {
    if (el.hidden || el.classList.contains('is-leaving')) return;
    el.classList.remove('motion-enter');
    el.classList.add('is-leaving');

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (el.classList.contains('is-leaving')) {
        el.hidden = true;
        el.classList.remove('is-leaving');
      }
    };

    el.addEventListener('animationend', (e) => {
      if (e.target === el) finish();
    }, { once: true });
    setTimeout(finish, fallbackMs);
  }
}
