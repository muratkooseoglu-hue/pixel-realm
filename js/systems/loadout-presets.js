/**
 * Yetenek çubuğu kısayol setleri.
 *
 * Oyuncu 1–9 çubuğunun anlık dizilişini üç sete kaydedebilir ve tek tıkla geri
 * yükleyebilir. Setler `player.progress.skills.presets` altında tutulur
 * (SAVE_VERSION 1 uyumlu). Yükleme sırasında artık açık olmayan yetenekler
 * atlanır; setin kendisi silinmez.
 */

import { LOADOUT_SIZE } from '../data/actives.js';
import { LOADOUT_PRESET_COUNT, ensureSkills } from './skills.js';

function validIndex(index) {
  const parsed = Number(index);
  return Number.isInteger(parsed) && parsed >= 0 && parsed < LOADOUT_PRESET_COUNT;
}

/** Setlerin özeti: dolu mu, kaç yetenek var, mevcut çubuk kaydedilebilir mi. */
export function presetInfo(player) {
  const state = ensureSkills(player);
  const canSave = state.loadout.some(Boolean);
  return state.presets.map((preset, index) => ({
    index,
    saved: !!preset,
    count: preset ? preset.filter(Boolean).length : 0,
    canSave,
  }));
}

/** Mevcut çubuğu sete kopyalar. Boş çubuk kaydedilmez. */
export function saveLoadoutPreset(player, index) {
  if (!validIndex(index)) return { ok: false, message: 'Geçersiz set.' };
  const state = ensureSkills(player);
  const count = state.loadout.filter(Boolean).length;
  if (!count) return { ok: false, message: 'Çubuk boş — önce bir yetenek yerleştir.' };
  state.presets[index] = state.loadout.slice(0, LOADOUT_SIZE);
  return { ok: true, index, count };
}

/** Seti çubuğa yükler; kapanmış yetenekleri atlar ve kaç tanesinin atlandığını söyler. */
export function applyLoadoutPreset(player, index) {
  if (!validIndex(index)) return { ok: false, message: 'Geçersiz set.' };
  const state = ensureSkills(player);
  const preset = state.presets[index];
  if (!preset) return { ok: false, message: 'Bu sette kayıt yok.' };
  const stored = preset.filter(Boolean).length;
  const kept = preset.map((id) => (id && state.active[id] ? id : null));
  const restored = kept.filter(Boolean).length;
  if (!restored) return { ok: false, message: 'Bu setteki yetenekler artık açık değil.' };
  state.loadout = kept;
  return { ok: true, index, restored, dropped: stored - restored };
}

/** Seti siler. */
export function clearLoadoutPreset(player, index) {
  if (!validIndex(index)) return { ok: false, message: 'Geçersiz set.' };
  const state = ensureSkills(player);
  if (!state.presets[index]) return { ok: false, message: 'Bu sette kayıt yok.' };
  state.presets[index] = null;
  return { ok: true, index };
}
