import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  generateImage: vi.fn(),
}));

vi.mock("./_core/imageGeneration", () => ({
  generateImage: mocks.generateImage,
}));

import { LOGO_VARIANTS, buildVariantPrompt, generateLogoCandidates } from "./logoGenerator";

describe("Logo prompt composition", () => {
  it("builds four distinct, production-safe visual directions", () => {
    const basePrompt = "A modern logo for Vanta Coffee, specialty coffee, black and cream palette.";
    const prompts = LOGO_VARIANTS.map(variant => buildVariantPrompt(basePrompt, variant));

    expect(prompts).toHaveLength(4);
    expect(new Set(prompts).size).toBe(4);
    expect(prompts.every(prompt => prompt.includes(basePrompt))).toBe(true);
    expect(prompts.every(prompt => prompt.includes("Avoid mockups"))).toBe(true);
  });

  it("only resolves when all four image candidates have been created", async () => {
    mocks.generateImage.mockImplementation(async () => ({ url: `/manus-storage/logo-${mocks.generateImage.mock.calls.length}.png` }));

    const candidates = await generateLogoCandidates("A precise logo prompt.");

    expect(candidates).toHaveLength(4);
    expect(mocks.generateImage).toHaveBeenCalledTimes(4);
    expect(candidates.map(candidate => candidate.variant.label)).toEqual(LOGO_VARIANTS.map(variant => variant.label));
  });

  it("fails the request when one candidate cannot be generated", async () => {
    mocks.generateImage.mockResolvedValueOnce({ url: "/manus-storage/one.png" });
    mocks.generateImage.mockRejectedValueOnce(new Error("image service unavailable"));

    await expect(generateLogoCandidates("A precise logo prompt.")).rejects.toThrow("image service unavailable");
  });
});
