import { GENERATION_STAGES, getGenerationStatusLabel } from "@/lib/generationProgress";
import { WandSparkles } from "lucide-react";
import React from "react";

export default function GenerationExperience({ progress, activeStage }: { progress: number; activeStage: number }) {
  const stage = GENERATION_STAGES[activeStage] ?? GENERATION_STAGES[0];

  return (
    <div className="generation-experience" role="status" aria-live="polite" aria-label={getGenerationStatusLabel(progress)}>
      <div className="logo-factory" aria-hidden="true">
        <div className="factory-stamp">LF</div>
        <span className="factory-shape shape-square" /><span className="factory-shape shape-disc" /><span className="factory-shape shape-bar" /><span className="factory-shape shape-arc" />
        <div className="factory-scan" />
      </div>
      <div className="generation-progress-copy">
        <div className="generation-progress-heading"><span>LOGO FACTORY / RUNNING</span><b>{progress}%</b></div>
        <div className="progress-track" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
        <p className="generation-status"><WandSparkles size={17} /> {stage.label}</p>
        <p className="generation-detail">{stage.detail}</p>
        <div className="generation-stage-list">
          {GENERATION_STAGES.map((item, index) => <span key={item.label} className={index <= activeStage ? "is-active" : ""}>{String(index + 1).padStart(2, "0")}</span>)}
        </div>
      </div>
    </div>
  );
}
