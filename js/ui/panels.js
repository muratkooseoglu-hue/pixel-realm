/**
 * Panel yöneticisi: envanter, pazar, demirci, grup, günlük, zindan,
 * seyahat, sözleşmeler, beceri ağacı ve stat penceresi aynı anda açık
 * kalamaz. Yeni bir panel açıldığında önceki kapanır.
 */

const registry = new Map();
let activeId = null;
let switching = false;

export function registerPanel(id, close) {
  if (!id || typeof close !== 'function') return;
  registry.set(id, close);
}

/** Paneli aktif yapar ve açık olan diğer paneli kapatır. */
export function focusPanel(id) {
  if (activeId && activeId !== id) {
    const close = registry.get(activeId);
    activeId = null;
    if (close) {
      switching = true;
      try { close(); } finally { switching = false; }
    }
  }
  activeId = id;
}

/** Panel kapandığında çağrılır; yalnızca kendisi aktifse temizler. */
export function blurPanel(id) {
  if (activeId === id) activeId = null;
}

export function closeAllPanels() {
  const ids = [...registry.keys()];
  activeId = null;
  for (const id of ids) {
    const close = registry.get(id);
    if (!close) continue;
    switching = true;
    try { close(); } finally { switching = false; }
  }
}

export function activePanelId() {
  return activeId;
}

export function isSwitchingPanels() {
  return switching;
}
