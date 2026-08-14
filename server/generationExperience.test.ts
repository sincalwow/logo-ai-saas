import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GenerationExperience from "../client/src/components/GenerationExperience";
import { GENERATION_STAGES, getGenerationProgress, getGenerationStageIndex, getGenerationStatusLabel } from "../client/src/lib/generationProgress";

describe("generation progress experience", () => {
  it("advances through visual stages while capping the illustrative progress", () => {
    expect(getGenerationProgress(0)).toBe(12);
    expect(getGenerationProgress(999)).toBe(92);
    expect(getGenerationStageIndex(0)).toBe(0);
    expect(getGenerationStageIndex(15)).toBe(2);
    expect(getGenerationStageIndex(999)).toBe(GENERATION_STAGES.length - 1);
  });

  it("renders a polite live status region with the active stage", () => {
    const html = renderToStaticMarkup(createElement(GenerationExperience, { progress: 37, activeStage: 1 }));

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain(getGenerationStatusLabel(37));
    expect(html).toContain("放大创意意图");
    expect(html).toContain("LOGO FACTORY / RUNNING");
  });
});
