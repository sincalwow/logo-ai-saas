import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  generateImage: vi.fn(),
}));

vi.mock("./_core/imageGeneration", () => ({
  generateImage: mocks.generateImage,
}));

import { ImageGenerationTimeoutError, LOGO_VARIANTS, buildVariantPrompt, generateLogoCandidates, withTimeout } from "./logoGenerator";

describe("Logo prompt composition", () => {
  beforeEach(() => {
    mocks.generateImage.mockReset();
  });

  it("builds four distinct, production-safe visual directions", () => {
    const basePrompt = "A modern logo for Vanta Coffee, specialty coffee, black and cream palette.";
    const prompts = LOGO_VARIANTS.map(variant => buildVariantPrompt(basePrompt, variant));

    expect(prompts).toHaveLength(4);
    expect(new Set(prompts).size).toBe(4);
    expect(prompts.every(prompt => prompt.includes(basePrompt))).toBe(true);
    expect(prompts.every(prompt => prompt.includes("Avoid mockups"))).toBe(true);
  });

  it("fails a hung image task with a typed timeout error", async () => {
    await expect(withTimeout(new Promise<never>(() => {}), 1)).rejects.toBeInstanceOf(ImageGenerationTimeoutError);
  });

  it("only resolves when all four image candidates have been created", async () => {
    mocks.generateImage.mockImplementation(async () => ({ url: `/manus-storage/logo-${mocks.generateImage.mock.calls.length}.png` }));

    const candidates = await generateLogoCandidates("A precise logo prompt.");

    expect(candidates).toHaveLength(4);
    expect(mocks.generateImage).toHaveBeenCalledTimes(4);
    expect(candidates.map(candidate => candidate.variant.label)).toEqual(LOGO_VARIANTS.map(variant => variant.label));
  });

  it("fails the request when one candidate cannot be generated", async () => {
    mocks.generateImage.mockRejectedValue(new Error("image service unavailable"));

    await expect(generateLogoCandidates("A precise logo prompt.")).rejects.toThrow("failed after 2 attempts");
    expect(mocks.generateImage).toHaveBeenCalledTimes(8);
  });

  it("retries only the transiently failed candidate once", async () => {
    let emblemAttempts = 0;
    mocks.generateImage.mockImplementation(async ({ prompt }: { prompt: string }) => {
      if (prompt.includes("bold geometric emblem")) {
        emblemAttempts += 1;
        if (emblemAttempts === 1) throw new Error("temporary upstream timeout");
        return { url: "/manus-storage/emblem-retry.png" };
      }
      if (prompt.includes("refined monogram")) return { url: "/manus-storage/monogram.png" };
      if (prompt.includes("standalone abstract symbol")) return { url: "/manus-storage/symbol.png" };
      return { url: "/manus-storage/editorial.png" };
    });

    const candidates = await generateLogoCandidates("A precise logo prompt.");

    expect(candidates).toHaveLength(4);
    expect(mocks.generateImage).toHaveBeenCalledTimes(5);
    expect(candidates[0].imageUrl).toBe("/manus-storage/emblem-retry.png");
  });
});
