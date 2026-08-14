import { describe, expect, it } from "vitest";
import { LOGO_STYLE_PRESETS, MAX_USER_DESCRIPTION_LENGTH, buildPromptDescription } from "../client/src/lib/logoPresets";

describe("Logo style preset prompt composition", () => {
  it("keeps the handwritten description unchanged when no preset is selected", () => {
    expect(buildPromptDescription("  A calm urban coffee brand.  ", [])).toBe("A calm urban coffee brand.");
  });

  it("adds every selected visual direction to the server-bound prompt", () => {
    const prompt = buildPromptDescription("A calm urban coffee brand.", ["geometric", "retro"]);

    expect(prompt).toContain("A calm urban coffee brand.");
    expect(prompt).toContain("minimal geometric identity");
    expect(prompt).toContain("vintage print sensibility");
  });

  it("keeps the maximum selectable combination within the API description limit", () => {
    const prompt = buildPromptDescription("a".repeat(MAX_USER_DESCRIPTION_LENGTH), LOGO_STYLE_PRESETS.map(preset => preset.id));
    expect(prompt.length).toBeLessThanOrEqual(800);
  });
});
