import AuthGate from "@/components/AuthGate";
import AppHeader from "@/components/AppHeader";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { trpc } from "@/lib/trpc";
import { AlertTriangle, BarChart3, Loader2, Sparkles } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

const chartConfig = { count: { label: "生成次数", color: "#111111" } } satisfies ChartConfig;

function AccountWorkspace() {
  const usage = trpc.usage.summary.useQuery();
  if (usage.isLoading) return <><AppHeader /><main className="account-shell"><div className="generating-state"><Loader2 className="spin" size={28} />正在整理你的用量记录。</div></main></>;
  if (usage.error || !usage.data) return <><AppHeader /><main className="account-shell"><div className="inline-error">{usage.error?.message || "暂时无法读取用量。"}</div></main></>;
  const { monthlyGenerations, monthlyLimit, remaining, isLow, daily } = usage.data;
  const usagePercent = Math.min(100, Math.round((monthlyGenerations / monthlyLimit) * 100));

  return <><AppHeader /><main className="account-shell">
    <section className="account-hero"><p className="eyebrow">ACCOUNT / 生成用量</p><h1>每一次生成，<br /><span>都有清晰的刻度。</span></h1><p>查看本月可用额度与最近 7 天的生成节奏。用量接近上限时会在这里明确提示。</p></section>
    <section className="usage-grid">
      <article className={isLow ? "usage-card quota-card is-low" : "usage-card quota-card"}><div className="usage-card-head"><span>本月额度</span>{isLow ? <AlertTriangle size={18} /> : <Sparkles size={18} />}</div><strong>{remaining}<small> / {monthlyLimit} 次可用</small></strong><div className="quota-track"><span style={{ width: `${usagePercent}%` }} /></div><p>{isLow ? "额度即将耗尽：建议保留给关键品牌简报。" : `已使用 ${monthlyGenerations} 次，仍可继续探索。`}</p></article>
      <article className="usage-card"><div className="usage-card-head"><span>本月已生成</span><BarChart3 size={18} /></div><strong>{monthlyGenerations}<small> 次品牌简报</small></strong><p>每次简报会并行生成 4 个 Logo 方向，并计为一次生成。</p></article>
    </section>
    <section className="usage-chart-section"><div className="section-title-row"><div><p className="eyebrow">LAST 7 DAYS</p><h2>最近一周的生成节奏</h2></div></div><ChartContainer config={chartConfig} className="usage-chart"><BarChart accessibilityLayer data={daily}><CartesianGrid vertical={false} stroke="#d8d8d4" /><XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={10} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} /><ChartTooltip content={<ChartTooltipContent hideLabel />} /><Bar dataKey="count" fill="var(--color-count)" radius={0} /></BarChart></ChartContainer></section>
  </main></>;
}

export default function Account() { return <AuthGate label="先登录，再查看你的生成用量。"><AccountWorkspace /></AuthGate>; }
