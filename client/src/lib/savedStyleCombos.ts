import { LOGO_STYLE_PRESETS, type LogoStylePresetId } from "./logoPresets";

const STORAGE_KEY = "logoforge.saved-style-combos.v1";
const knownPresetIds = new Set<string>(LOGO_STYLE_PRESETS.map(preset => preset.id));

export type SavedStyleCombo = {
  id: string;
  name: string;
  presetIds: LogoStylePresetId[];
  createdAt: number;
};

export function parseSavedStyleCombos(raw: string | null): SavedStyleCombo[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap(item => {
      if (!item || typeof item !== "object") return [];
      const candidate = item as Partial<SavedStyleCombo>;
      const presetIds = Array.isArray(candidate.presetIds)
        ? candidate.presetIds.filter((id): id is LogoStylePresetId => typeof id === "string" && knownPresetIds.has(id))
        : [];
      if (typeof candidate.id !== "string" || typeof candidate.name !== "string" || presetIds.length === 0 || typeof candidate.createdAt !== "number") return [];
      return [{ id: candidate.id, name: candidate.name.slice(0, 32), presetIds, createdAt: candidate.createdAt }];
    });
  } catch {
    return [];
  }
}

export function loadSavedStyleCombos(): SavedStyleCombo[] {
  if (typeof window === "undefined") return [];
  return parseSavedStyleCombos(window.localStorage.getItem(STORAGE_KEY));
}

export function persistSavedStyleCombos(combos: SavedStyleCombo[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(combos));
}

export function createSavedStyleCombo(name: string, presetIds: LogoStylePresetId[], now = Date.now()): SavedStyleCombo {
  const normalizedName = name.trim().slice(0, 32) || `风格组合 ${new Date(now).toLocaleDateString("zh-CN")}`;
  return {
    id: `combo-${now}-${Math.random().toString(36).slice(2, 8)}`,
    name: normalizedName,
    presetIds: Array.from(new Set(presetIds)),
    createdAt: now,
  };
}
