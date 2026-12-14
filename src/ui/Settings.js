// Player preferences. Kept in localStorage when the browser allows it.
const KEY = 'tavern-settings';
const DEFAULTS = { sfx: 0.7, music: 0.4, shadows: true, hints: true };

export function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { ...DEFAULTS }; }
}

export const saveSettings = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ } };
