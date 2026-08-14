import AuthGate from "@/components/AuthGate";
import AppHeader from "@/components/AppHeader";
import GenerationExperience from "@/components/GenerationExperience";
import LogoCard, { type DisplayLogo } from "@/components/LogoCard";
import { createClientRequestId, getEstimatedRemainingSeconds, getGenerationProgress, getGenerationStageIndex } from "@/lib/generationProgress";
import { trpc } from "@/lib/trpc";
import { LOGO_STYLE_PRESETS, MAX_USER_DESCRIPTION_LENGTH, buildPromptDescription, type LogoStylePresetId } from "@/lib/logoPresets";
import { loadSavedStyleCombos, persistSavedStyleCombos, type SavedStyleCombo } from "@/lib/savedStyleCombos";
import { BookmarkPlus, Check, Layers3, Link2, Link2Off, Loader2, RefreshCcw, Sparkles, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type FormState = {
  brandName: string;
  industry: string;
  style: string;
  colorPalette: string;
  description: string;
};

type GenerationRequest = FormState & { clientRequestId: string };

const initialForm: FormState = {
  brandName: "",
  industry: "",
  style: "现代极简",
  colorPalette: "黑色、象牙白与一抹电蓝",
  description: "",
};

function StudioWorkspace() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [latestPrompt, setLatestPrompt] = useState("");
  const [candidates, setCandidates] = useState<DisplayLogo[]>([]);
  const [selectedPresets, setSelectedPresets] = useState<LogoStylePresetId[]>([]);
  const [comboName, setComboName] = useState("");
  const [progress, setProgress] = useState(0);
  const [activeStage, setActiveStage] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(48);
  const [retryScheduled, setRetryScheduled] = useState(false);
  const lastRequestRef = useRef<GenerationRequest | null>(null);
  const localCombosRef = useRef<SavedStyleCombo[]>(loadSavedStyleCombos());
  const hasMigratedLocalCombosRef = useRef(false);
  const retryAttemptRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const utils = trpc.useUtils();
  const syncedCombos = trpc.styleCombo.list.useQuery();
  const createCombo = trpc.styleCombo.create.useMutation({
    onSuccess: () => void utils.styleCombo.list.invalidate(),
    onError: error => toast.error(error.message || "风格组合未能同步，请稍后重试。"),
  });
  const removeCombo = trpc.styleCombo.remove.useMutation({
    onSuccess: () => void utils.styleCombo.list.invalidate(),
    onError: error => toast.error(error.message || "删除失败，组合仍保留在你的账号中。"),
  });
  const setComboShare = trpc.styleCombo.setShare.useMutation({
    onSuccess: () => void utils.styleCombo.list.invalidate(),
    onError: error => toast.error(error.message || "分享链接操作未完成。"),
  });
  const generate = trpc.logo.generate.useMutation({
    onSuccess: data => {
      retryAttemptRef.current = 0;
      setRetryScheduled(false);
      setLatestPrompt(data.expandedPrompt);
      setCandidates(data.candidates);
      void utils.logo.history.invalidate();
      toast.success(data.reusedExistingResult ? "已取回此前完成的四个 Logo 方向。" : "四个 Logo 方向已生成并保存到作品库。");
    },
    onError: error => {
      const canRetry = error.data?.code === "INTERNAL_SERVER_ERROR" && retryAttemptRef.current < 1 && lastRequestRef.current;
      if (!canRetry) {
        setRetryScheduled(false);
        toast.error(error.message || "生成暂时不可用，请稍后重试。");
        return;
      }

      retryAttemptRef.current += 1;
      setRetryScheduled(true);
      setProgress(12);
      setActiveStage(3);
      toast.message("服务短暂繁忙，正在安全地自动重试一次。", { duration: 2600 });
      retryTimerRef.current = window.setTimeout(() => {
        setRetryScheduled(false);
        if (lastRequestRef.current) generate.mutate(lastRequestRef.current);
      }, 1400);
    },
  });
  const saveState = trpc.logo.setSaved.useMutation({
    onSuccess: (_, variables) => {
      setCandidates(previous => previous.map(logo => logo.id === variables.logoId ? { ...logo, isSaved: variables.isSaved } : logo));
      void utils.logo.history.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const cancelGeneration = trpc.logo.cancel.useMutation({
    onSuccess: result => {
      if (!result.success) {
        toast.message("任务已结束或无法取消。结果若已完成会出现在作品库。", { duration: 3200 });
        return;
      }
      generate.reset();
      setRetryScheduled(false);
      setProgress(0);
      setActiveStage(0);
      toast.success("已取消生成；不会保存这次未完成的候选结果。");
    },
    onError: error => toast.error(error.message || "取消请求未完成，请稍后重试。"),
  });

  useEffect(() => {
    if (!generate.isPending && !retryScheduled) {
      setProgress(0);
      setActiveStage(0);
      return;
    }

    const startedAt = Date.now();
    const tick = () => {
      const elapsedSeconds = (Date.now() - startedAt) / 1000;
      setProgress(getGenerationProgress(elapsedSeconds));
      setActiveStage(getGenerationStageIndex(elapsedSeconds));
      setRemainingSeconds(getEstimatedRemainingSeconds(elapsedSeconds));
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [generate.isPending, retryScheduled]);

  useEffect(() => {
    if (!syncedCombos.data || hasMigratedLocalCombosRef.current) return;
    hasMigratedLocalCombosRef.current = true;
    if (localCombosRef.current.length === 0) return;

    const migrateLocalCombos = async () => {
      const remainingCombos: SavedStyleCombo[] = [];
      for (const combo of localCombosRef.current) {
        try {
          await createCombo.mutateAsync({ name: combo.name, presetIds: combo.presetIds });
        } catch {
          remainingCombos.push(combo);
        }
      }
      localCombosRef.current = remainingCombos;
      persistSavedStyleCombos(remainingCombos);
      if (remainingCombos.length > 0) {
        toast.error(`${remainingCombos.length} 个本地组合尚未同步，将保留在本设备并于下次打开时重试。`);
      } else {
        toast.success("已将本设备的常用风格组合同步到你的账号。");
      }
    };

    void migrateLocalCombos();
  }, [createCombo, syncedCombos.data]);

  useEffect(() => () => {
    if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
  }, []);

  const promptReadyForm = () => ({
    ...form,
    description: buildPromptDescription(form.description, selectedPresets),
  });

  const update = (key: keyof FormState, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  const togglePreset = (presetId: LogoStylePresetId) => {
    setSelectedPresets(previous => previous.includes(presetId) ? previous.filter(id => id !== presetId) : [...previous, presetId]);
  };
  const saveCurrentCombo = () => {
    if (selectedPresets.length === 0) {
      toast.error("请先选择至少一个风格标签，再保存组合。");
      return;
    }
    const name = comboName.trim() || `风格组合 ${new Date().toLocaleDateString("zh-CN")}`;
    createCombo.mutate({ name, presetIds: selectedPresets });
    setComboName("");
    toast.success(`正在保存「${name}」到你的账号。`);
  };
  const startGeneration = () => {
    if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
    retryAttemptRef.current = 0;
    setRetryScheduled(false);
    setRemainingSeconds(48);
    const request: GenerationRequest = { ...promptReadyForm(), clientRequestId: createClientRequestId() };
    lastRequestRef.current = request;
    generate.mutate(request);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    startGeneration();
  };
  const requestCancellation = () => {
    if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
    setRetryScheduled(false);
    if (lastRequestRef.current) cancelGeneration.mutate({ clientRequestId: lastRequestRef.current.clientRequestId });
  };
  const copyShareLink = async (combo: { id: number; name: string; shareActive: boolean; shareToken: string | null }) => {
    try {
      let token = combo.shareToken;
      if (!combo.shareActive || !token) {
        const result = await setComboShare.mutateAsync({ comboId: combo.id, enabled: true });
        token = result.shareToken;
      }
      if (!token) throw new Error("分享令牌不可用");
      await navigator.clipboard.writeText(`${window.location.origin}/share/${token}`);
      toast.success(`已复制「${combo.name}」的团队分享链接。`);
    } catch {
      toast.error("无法复制分享链接，请稍后重试。");
    }
  };

  return (
    <>
      <AppHeader />
      <main className="studio-shell">
        <section className="studio-intro">
          <p className="eyebrow">01 / 生成工作台</p>
          <h1>把一句话<br /><span>变成品牌的起点。</span></h1>
          <p>先描述你的品牌。系统会由 AI 精炼视觉指令，再通过 Manus 内置图像服务并行生成 4 个可下载的 PNG Logo 方向。</p>
        </section>

        <section className="studio-grid">
          <form className="brief-form" onSubmit={submit}>
            <div className="form-heading">
              <span>BRAND BRIEF</span><span>必填字段 <b>*</b></span>
            </div>
            <label>
              <span>品牌名称 <b>*</b></span>
              <input value={form.brandName} onChange={event => update("brandName", event.target.value)} placeholder="例如：北屿咖啡" maxLength={120} required />
            </label>
            <div className="field-pair">
              <label>
                <span>所属行业 <b>*</b></span>
                <input value={form.industry} onChange={event => update("industry", event.target.value)} placeholder="例如：精品咖啡" maxLength={120} required />
              </label>
              <label>
                <span>风格偏好 <b>*</b></span>
                <select value={form.style} onChange={event => update("style", event.target.value)}>
                  <option>现代极简</option>
                  <option>几何理性</option>
                  <option>大胆实验</option>
                  <option>优雅编辑感</option>
                  <option>复古手作</option>
                </select>
              </label>
            </div>
            <label>
              <span>色彩方向 <b>*</b></span>
              <input value={form.colorPalette} onChange={event => update("colorPalette", event.target.value)} placeholder="例如：深绿、沙金与暖白" maxLength={160} required />
            </label>
            <label>
              <span>创意描述 <b>*</b></span>
              <textarea value={form.description} onChange={event => update("description", event.target.value)} placeholder="用几句话描述品牌气质、受众、核心意象或希望避开的元素。" maxLength={MAX_USER_DESCRIPTION_LENGTH} minLength={8} required />
            </label>
            <div className="preset-field">
              <div className="preset-field-heading"><span>快速补充风格</span><span>{selectedPresets.length ? `已选择 ${selectedPresets.length} 个方向` : "可多选"}</span></div>
              <div className="preset-list" aria-label="Logo 风格预设">
                {LOGO_STYLE_PRESETS.map(preset => {
                  const selected = selectedPresets.includes(preset.id);
                  return <button key={preset.id} type="button" className={selected ? "preset-chip is-selected" : "preset-chip"} onClick={() => togglePreset(preset.id)} aria-pressed={selected}>
                    <span className={`preset-preview preview-${preset.preview}`} aria-hidden="true" />{selected && <Check size={13} strokeWidth={3} />} {preset.label}
                  </button>;
                })}
              </div>
              <p className="preset-note">选择的标签会在提交时自动合并到 AI 提示词中，不会覆盖你的原始描述。</p>
              <div className="combo-save-row">
                <input value={comboName} onChange={event => setComboName(event.target.value)} placeholder="给这组风格命名（可选）" maxLength={32} aria-label="常用风格组合名称" />
                <button type="button" className="combo-save-button" onClick={saveCurrentCombo}><BookmarkPlus size={14} /> 保存为常用组合</button>
              </div>
              {syncedCombos.data && syncedCombos.data.length > 0 && <div className="saved-combo-shelf" aria-label="已保存的常用风格组合">
                <div className="saved-combo-heading"><Layers3 size={14} /> <span>常用组合 / 已同步至账号</span></div>
                <div className="saved-combo-list">
                  {syncedCombos.data.map(combo => <div className="saved-combo" key={combo.id}>
                    <button type="button" onClick={() => setSelectedPresets(combo.presetIds.filter((presetId): presetId is LogoStylePresetId => LOGO_STYLE_PRESETS.some(preset => preset.id === presetId)))}><span>{combo.name}</span><small>{combo.presetIds.length} 个风格</small></button>
                    <button type="button" className={combo.shareActive ? "saved-combo-share is-active" : "saved-combo-share"} onClick={() => void copyShareLink(combo)} aria-label={combo.shareActive ? `复制 ${combo.name} 的分享链接` : `创建 ${combo.name} 的分享链接`}><Link2 size={14} /></button>
                    {combo.shareActive && <button type="button" className="saved-combo-unshare" onClick={() => setComboShare.mutate({ comboId: combo.id, enabled: false })} aria-label={`撤销 ${combo.name} 的分享链接`}><Link2Off size={14} /></button>}
                    <button type="button" className="saved-combo-delete" onClick={() => removeCombo.mutate({ comboId: combo.id })} aria-label={`删除常用组合 ${combo.name}`}><Trash2 size={14} /></button>
                  </div>)}
                </div>
              </div>}
            </div>
            <button type="submit" className="generate-button" disabled={generate.isPending || retryScheduled}>
              {generate.isPending ? <><Loader2 className="spin" size={20} /> 正在构建 4 个方向</> : <><Sparkles size={20} /> 生成 Logo</>}
            </button>
            <p className="form-note">每次生成会创建 4 张 PNG，并自动写入您的私有历史记录。</p>
          </form>

          <aside className="process-panel" aria-label="AI 生成流程">
            <p className="panel-index">[ PROCESS ]</p>
            <div className="process-line"><span>01</span><p><b>你给出方向。</b><br />品牌名、行业、偏好与创意描述。</p></div>
            <div className="process-line"><span>02</span><p><b>LLM 放大意图。</b><br />将简短输入转成图像模型可理解的专业创意指令。</p></div>
            <div className="process-line"><span>03</span><p><b>图像模型并行出图。</b><br />四个视觉路径，全部生成完成后再呈现。</p></div>
            <div className="process-line"><span>04</span><p><b>挑选，保存，下载。</b><br />保存收藏，或直接以 PNG 导出。</p></div>
          </aside>
        </section>

        <section className="result-section" aria-live="polite">
          <div className="section-title-row">
            <div><p className="eyebrow">02 / 输出结果</p><h2>{candidates.length ? "四个候选方向" : "等待你的品牌简报"}</h2></div>
            {candidates.length > 0 && <button type="button" className="text-button" onClick={startGeneration} disabled={generate.isPending || retryScheduled}><RefreshCcw size={15} /> 以相同参数重新生成</button>}
          </div>
          {(generate.isPending || retryScheduled) && <GenerationExperience progress={progress} activeStage={activeStage} remainingSeconds={remainingSeconds} retryScheduled={retryScheduled} onCancel={cancelGeneration.isPending ? undefined : requestCancellation} />}
          {!generate.isPending && !retryScheduled && candidates.length === 0 && <div className="result-empty"><span>[ 你的 Logo 会出现在这里 ]</span></div>}
          {candidates.length > 0 && <>
            <div className="prompt-reveal"><span>AI 扩展提示词</span><p>{latestPrompt}</p></div>
            <div className="logo-grid">
              {candidates.map(logo => <LogoCard key={logo.id} logo={logo} brandName={form.brandName} onToggleSaved={candidate => saveState.mutate({ logoId: candidate.id, isSaved: !candidate.isSaved })} />)}
            </div>
          </>}
        </section>
      </main>
    </>
  );
}

export default function Studio() {
  return <AuthGate label="先登录，再让想法成形。"><StudioWorkspace /></AuthGate>;
}
