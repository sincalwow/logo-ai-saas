import AuthGate from "@/components/AuthGate";
import AppHeader from "@/components/AppHeader";
import LogoCard, { type DisplayLogo } from "@/components/LogoCard";
import { trpc } from "@/lib/trpc";
import { Loader2, RefreshCcw, Sparkles } from "lucide-react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

type FormState = {
  brandName: string;
  industry: string;
  style: string;
  colorPalette: string;
  description: string;
};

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
  const utils = trpc.useUtils();
  const generate = trpc.logo.generate.useMutation({
    onSuccess: data => {
      setLatestPrompt(data.expandedPrompt);
      setCandidates(data.candidates);
      void utils.logo.history.invalidate();
      toast.success("四个 Logo 方向已生成并保存到作品库。");
    },
    onError: error => toast.error(error.message || "生成暂时不可用，请稍后重试。"),
  });
  const saveState = trpc.logo.setSaved.useMutation({
    onSuccess: (_, variables) => {
      setCandidates(previous => previous.map(logo => logo.id === variables.logoId ? { ...logo, isSaved: variables.isSaved } : logo));
      void utils.logo.history.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    generate.mutate(form);
  };

  const update = (key: keyof FormState, value: string) => setForm(previous => ({ ...previous, [key]: value }));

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
              <textarea value={form.description} onChange={event => update("description", event.target.value)} placeholder="用几句话描述品牌气质、受众、核心意象或希望避开的元素。" maxLength={800} minLength={8} required />
            </label>
            <button type="submit" className="generate-button" disabled={generate.isPending}>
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
            {candidates.length > 0 && <button type="button" className="text-button" onClick={() => generate.mutate(form)} disabled={generate.isPending}><RefreshCcw size={15} /> 以相同参数重新生成</button>}
          </div>
          {generate.isPending && <div className="generating-state"><Loader2 className="spin" size={28} /><span>正在为你的品牌生成四个独立方向。通常需要几十秒。</span></div>}
          {!generate.isPending && candidates.length === 0 && <div className="result-empty"><span>[ 你的 Logo 会出现在这里 ]</span></div>}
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
