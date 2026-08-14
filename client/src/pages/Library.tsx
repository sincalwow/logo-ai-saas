import AuthGate from "@/components/AuthGate";
import AppHeader from "@/components/AppHeader";
import LogoCard, { type DisplayLogo } from "@/components/LogoCard";
import { filterLibraryLogos, getLibraryStyleOptions } from "@/lib/logoLibraryFilters";
import { trpc } from "@/lib/trpc";
import { Archive, Download, Loader2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";

function LibraryWorkspace() {
  const [savedOnly, setSavedOnly] = useState(false);
  const [brandQuery, setBrandQuery] = useState("");
  const [styleFilter, setStyleFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const utils = trpc.useUtils();
  const history = trpc.logo.history.useQuery({ savedOnly });
  const visibleLogos = useMemo(() => filterLibraryLogos(history.data ?? [], brandQuery, styleFilter), [history.data, brandQuery, styleFilter]);
  const styleOptions = useMemo(() => getLibraryStyleOptions(history.data ?? []), [history.data]);
  const saveState = trpc.logo.setSaved.useMutation({
    onSuccess: () => void utils.logo.history.invalidate(),
    onError: error => toast.error(error.message),
  });
  const exportArchive = trpc.logo.exportArchive.useMutation({
    onSuccess: result => {
      window.location.assign(result.url);
      toast.success(`已创建包含 ${result.count} 个 PNG 的 ZIP 文件。`);
      setSelectedIds([]);
    },
    onError: error => toast.error(error.message || "无法创建 ZIP 导出文件。"),
  });
  const toggleSelected = (logoId: number) => setSelectedIds(previous => previous.includes(logoId) ? previous.filter(id => id !== logoId) : [...previous, logoId]);

  return (
    <>
      <AppHeader />
      <main className="library-shell">
        <section className="library-hero">
          <p className="eyebrow">ARCHIVE / 私人作品库</p>
          <h1>每次尝试，<br /><span>都值得留档。</span></h1>
          <p>这里保存你生成过的所有 Logo。收藏心仪方向，随时以 PNG 格式下载。</p>
          <div className="library-filter" role="group" aria-label="筛选作品">
            <button type="button" className={!savedOnly ? "active" : ""} onClick={() => setSavedOnly(false)}>全部记录</button>
            <button type="button" className={savedOnly ? "active" : ""} onClick={() => setSavedOnly(true)}>仅看收藏</button>
          </div>
          <div className="library-search-filter">
            <input value={brandQuery} onChange={event => setBrandQuery(event.target.value)} placeholder="按品牌名称筛选" aria-label="按品牌名称筛选" />
            <select value={styleFilter} onChange={event => setStyleFilter(event.target.value)} aria-label="按视觉风格筛选">
              <option value="">全部风格</option>
              {styleOptions.map(style => <option value={style} key={style}>{style}</option>)}
            </select>
          </div>
          {selectedIds.length > 0 && <div className="batch-export-bar" aria-live="polite"><span>已选择 <b>{selectedIds.length}</b> 个 Logo</span><button type="button" className="text-button" onClick={() => setSelectedIds([])}><X size={15} /> 清除</button><button type="button" className="black-button" disabled={selectedIds.length < 2 || exportArchive.isPending} onClick={() => exportArchive.mutate({ logoIds: selectedIds })}><Download size={15} /> {exportArchive.isPending ? "正在打包…" : "导出 ZIP"}</button></div>}
        </section>
        <section className="library-content">
          {history.isLoading && <div className="generating-state"><Loader2 className="spin" size={28} /><span>正在读取你的生成记录。</span></div>}
          {history.error && <div className="inline-error">{history.error.message}</div>}
          {history.data && visibleLogos.length === 0 && (
            <div className="library-empty">
              <Archive size={34} />
              <h2>{history.data.length ? "没有匹配的作品" : savedOnly ? "还没有收藏的作品" : "你的作品库仍是空白"}</h2>
              <p>{history.data.length ? "调整品牌或风格筛选，查看其他已保存的方向。" : savedOnly ? "在生成结果中点击心形图标，即可把它留在这里。" : "从一份品牌简报开始，让第一组 Logo 方向进入这个空间。"}</p>
              {!savedOnly && history.data.length === 0 && <Link href="/studio" className="black-button">开始生成</Link>}
            </div>
          )}
          {history.data && visibleLogos.length > 0 && <div className="logo-grid library-grid">
            {visibleLogos.map(logo => <LogoCard key={logo.id} logo={logo as DisplayLogo} brandName={logo.brandName} isSelected={selectedIds.includes(logo.id)} onToggleSelected={candidate => toggleSelected(candidate.id)} onToggleSaved={candidate => saveState.mutate({ logoId: candidate.id, isSaved: !candidate.isSaved })} />)}
          </div>}
        </section>
      </main>
    </>
  );
}

export default function Library() {
  return <AuthGate label="先登录，再打开你的作品库。"><LibraryWorkspace /></AuthGate>;
}
