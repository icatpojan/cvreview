import { createElement as createLucideElement } from 'lucide';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, val] of Object.entries(props)) {
      if (val === null || val === undefined || val === false) continue;
      if (key === 'className' || key === 'class') {
        el.className = val;
      } else if (key === 'style' && typeof val === 'object') {
        Object.assign(el.style, val);
      } else if (key === 'dataset' && typeof val === 'object') {
        Object.assign(el.dataset, val);
      } else if (key.startsWith('on') && typeof val === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key in el && !key.startsWith('aria-') && !key.startsWith('data-') && key !== 'list' && key !== 'for') {
        el[key] = val;
      } else {
        el.setAttribute(key === 'htmlFor' ? 'for' : key, val === true ? '' : String(val));
      }
    }
  }
  const append = (item) => {
    if (item === null || item === undefined || item === false) return;
    if (Array.isArray(item)) {
      item.forEach(append);
    } else if (item instanceof Node) {
      el.appendChild(item);
    } else {
      el.appendChild(document.createTextNode(String(item)));
    }
  };
  children.forEach(append);
  if (tag === 'select' && props && props.value !== undefined && props.value !== null) {
    el.value = String(props.value);
  }
  return el;
}

export function icon(iconDef, size = 18, className = '') {
  const svg = createLucideElement(iconDef);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('stroke-width', '1.6');
  if (className) svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

export function formatPhoneID(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  let normalized = digits;
  if (normalized.startsWith('08')) normalized = '+62' + normalized.slice(1);
  else if (normalized.startsWith('62')) normalized = '+' + normalized;
  else if (!normalized.startsWith('+') && normalized.startsWith('8')) normalized = '+62' + normalized;
  return normalized.replace(/^(\+62)(\d{3})(\d{4})(\d+)$/, '$1 $2-$3-$4');
}

export function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function relativeTimeID(ts) {
  if (!ts) return '';
  const diffMin = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay} hari lalu`;
}
