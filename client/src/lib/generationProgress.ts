export const GENERATION_STAGES = [
  { label: "读入你的品牌简报", detail: "提取语气、行业与视觉线索" },
  { label: "放大创意意图", detail: "LLM 正在整理为专业图像提示词" },
  { label: "分叉四条视觉路径", detail: "四个 Logo 方向正在同步成形" },
  { label: "检查最长的图像任务", detail: "单张图像若超时，服务器会在后台自动重试一次" },
  { label: "整理最后像素", detail: "将候选写入你的私人作品库" },
] as const;

export function getGenerationProgress(elapsedSeconds: number) {
  return Math.min(92, Math.round(12 + Math.max(0, elapsedSeconds) * 1.45));
}

export function getGenerationStageIndex(elapsedSeconds: number) {
  return Math.min(GENERATION_STAGES.length - 1, Math.max(0, Math.floor(Math.max(0, elapsedSeconds) / 7)));
}

export function getGenerationStatusLabel(progress: number) {
  return `Logo 正在生成中，当前进度约 ${progress}%`;
}

export function getEstimatedRemainingSeconds(elapsedSeconds: number, expectedDurationSeconds = 48) {
  return Math.max(0, Math.ceil(expectedDurationSeconds - Math.max(0, elapsedSeconds)));
}

export function createClientRequestId() {
  const entropy = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `logoforge-${entropy}`;
}
