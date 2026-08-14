import AppHeader from "@/components/AppHeader";
import { startLogin } from "@/const";
import { useAuth } from "@/_core/hooks/useAuth";
import { LOGO_STYLE_PRESETS, type LogoStylePresetId } from "@/lib/logoPresets";
import { trpc } from "@/lib/trpc";
import { Check, Link2, Loader2, Sparkles } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { toast } from "sonner";

function SharedStylePage() {
  const [, params] = useRoute("/share/:token");
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const shared = trpc.styleCombo.publicShare.useQuery({ token: params?.token || "" }, { enabled: Boolean(params?.token) });
  const importer = trpc.styleCombo.importShared.useMutation({ onSuccess: () => { toast.success("已将团队风格组合保存到你的账号。"); navigate("/studio"); }, onError: error => toast.error(error.message) });
  if (shared.isLoading) return <><AppHeader /><main className="share-shell"><div className="generating-state"><Loader2 className="spin" size={28} />正在读取团队风格组合。</div></main></>;
  if (shared.error || !shared.data) return <><AppHeader /><main className="share-shell"><div className="library-empty"><Link2 size={34} /><h2>此分享链接不可用</h2><p>{shared.error?.message || "链接可能已被撤销。"}</p></div></main></>;
  const selected = new Set(shared.data.presetIds as LogoStylePresetId[]);
  return <><AppHeader /><main className="share-shell"><section className="share-hero"><p className="eyebrow">TEAM SHARE / LOGOFORGE</p><h1>一个团队，<br /><span>同一套视觉语言。</span></h1><p>有人向你分享了「{shared.data.name}」。查看方向后，可将它导入自己的账号继续生成。</p><div className="shared-preset-board">{LOGO_STYLE_PRESETS.filter(preset => selected.has(preset.id)).map(preset => <span key={preset.id} className="preset-chip is-selected"><span className={`preset-preview preview-${preset.preview}`} /><Check size={13} /> {preset.label}</span>)}</div><button type="button" className="black-button share-import-button" onClick={() => isAuthenticated ? importer.mutate({ token: params?.token || "" }) : startLogin()}><Sparkles size={17} /> {isAuthenticated ? "导入到我的风格组合" : "登录后导入组合"}</button></section></main></>;
}

export default SharedStylePage;
