import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GenerationExperience from "../client/src/components/GenerationExperience";
import { GENERATION_STAGES, getEstimatedRemainingSeconds, getGenerationProgress, getGenerationStageIndex, getGenerationStatusLabel } from "../client/src/lib/generationProgress";

describe("generation progress experience", () => {
  it("advances through visual stages while capping the illustrative progress", () => {
    expect(getGenerationProgress(0)).toBe(12);
    expect(getGenerationProgress(999)).toBe(92);
    expect(getGenerationStageIndex(0)).toBe(0);
    expect(getGenerationStageIndex(15)).toBe(2);
    expect(getGenerationStageIndex(999)).toBe(GENERATION_STAGES.length - 1);
    expect(getEstimatedRemainingSeconds(0)).toBe(48);
    expect(getEstimatedRemainingSeconds(51)).toBe(0);
  });

  it("renders a polite live status region with the active stage", () => {
    const html = renderToStaticMarkup(createElement(GenerationExperience, { progress: 37, activeStage: 1, remainingSeconds: 31 }));

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain(getGenerationStatusLabel(37));
    expect(html).toContain("放大创意意图");
    expect(html).toContain("LOGO FACTORY / RUNNING");
  });

  it("surfaces an honest retry queue message while a safe retry is scheduled", () => {
    const html = renderToStaticMarkup(createElement(GenerationExperience, { progress: 12, activeStage: 3, remainingSeconds: 36, retryScheduled: true }));

    expect(html).toContain("准备自动重试");
    expect(html).toContain("RETRY QUEUE / NEXT");
    expect(html).toContain("不会创建第二份作品");
  });
});
