import { describe, expect, it } from "vitest";
import { createSavedStyleCombo, parseSavedStyleCombos } from "../client/src/lib/savedStyleCombos";

describe("saved style combinations", () => {
  it("creates a named combination without duplicate preset IDs", () => {
    const combo = createSavedStyleCombo("  品牌主视觉  ", ["geometric", "retro", "geometric"], 123);

    expect(combo.name).toBe("品牌主视觉");
    expect(combo.presetIds).toEqual(["geometric", "retro"]);
    expect(combo.createdAt).toBe(123);
  });

  it("discards malformed storage items and unknown preset IDs", () => {
    const parsed = parseSavedStyleCombos(JSON.stringify([
      { id: "valid", name: "可用组合", presetIds: ["geometric", "unknown"], createdAt: 1 },
      { id: 9, name: "坏数据", presetIds: ["retro"], createdAt: 1 },
    ]));

    expect(parsed).toEqual([{ id: "valid", name: "可用组合", presetIds: ["geometric"], createdAt: 1 }]);
  });
});
