import { GENERATION_STAGES, getGenerationStatusLabel } from "@/lib/generationProgress";
import { OctagonX, WandSparkles } from "lucide-react";
import React from "react";

export default function GenerationExperience({ progress, activeStage, remainingSeconds, retryScheduled, onCancel }: { progress: number; activeStage: number; remainingSeconds: number; retryScheduled?: boolean; onCancel?: () => void }) {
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
        <p className="generation-status"><WandSparkles size={17} /> {retryScheduled ? "准备自动重试" : stage.label}</p>
        <p className="generation-detail">{retryScheduled ? "上一次请求暂未完成，正在使用相同请求标识安全重试。" : stage.detail}</p>
        <div className="queue-status"><span>{retryScheduled ? "RETRY QUEUE / NEXT" : "SESSION QUEUE / #1"}</span><p>{retryScheduled ? "重试不会创建第二份作品；若首个请求已完成，系统会直接取回已有结果。" : `当前会话只运行这一个任务；预计还需约 ${remainingSeconds} 秒。若单张图超时，服务器会自动重试一次。`}</p></div>
        {onCancel && <button type="button" className="cancel-generation" onClick={onCancel}><OctagonX size={15} /> 取消此次生成</button>}
        <div className="generation-stage-list">
          {GENERATION_STAGES.map((item, index) => <span key={item.label} className={index <= activeStage ? "is-active" : ""}>{String(index + 1).padStart(2, "0")}</span>)}
        </div>
      </div>
    </div>
  );
}
