export const LOGO_STYLE_PRESETS = [
  { id: "brutalist", label: "新粗野主义", prompt: "typographic brutalism, oversized black typography, raw geometric structure, intentional tension", preview: "brutalist" },
  { id: "geometric", label: "极简几何", prompt: "minimal geometric identity, precise grid, disciplined negative space, simple scalable symbol", preview: "geometric" },
  { id: "editorial", label: "编辑感奢华", prompt: "editorial luxury identity, high-contrast composition, refined art direction, quiet confidence", preview: "editorial" },
  { id: "retro", label: "复古印刷", prompt: "vintage print sensibility, tactile ink character, heritage cues, restrained retro palette", preview: "retro" },
  { id: "playful", label: "玩趣大胆", prompt: "playful expressive mark, unexpected proportions, optimistic energy, friendly memorability", preview: "playful" },
  { id: "organic", label: "有机自然", prompt: "organic fluid shapes, natural rhythm, soft asymmetry, human-centered warmth", preview: "organic" },
] as const;

export type LogoStylePresetId = (typeof LOGO_STYLE_PRESETS)[number]["id"];
export const MAX_USER_DESCRIPTION_LENGTH = 180;

export function buildPromptDescription(description: string, selectedPresetIds: LogoStylePresetId[]) {
  const selectedPrompts = LOGO_STYLE_PRESETS
    .filter(preset => selectedPresetIds.includes(preset.id))
    .map(preset => preset.prompt);

  if (selectedPrompts.length === 0) return description.trim();

  return `${description.trim()}\n\nSelected visual directions: ${selectedPrompts.join("; ")}`;
}
