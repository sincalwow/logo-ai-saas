import AppHeader from "@/components/AppHeader";
import { startLogin } from "@/const";
import { ArrowDownRight, ArrowUpRight, Sparkles } from "lucide-react";
import { Link } from "wouter";

const sampleDirections = [
  { number: "01", name: "结构 / STRUCTURE", graphic: "sample-arc", note: "为一个品牌提取可被记住的骨架。" },
  { number: "02", name: "字形 / TYPE", graphic: "sample-type", note: "把名称转化为独有的视觉节奏。" },
  { number: "03", name: "符号 / SYMBOL", graphic: "sample-symbol", note: "用最少元素，建立最大的辨识度。" },
];

export default function Home() {
  return (
    <div className="home-page">
      <AppHeader />
      <main>
        <section className="hero">
          <p className="eyebrow">AI-POWERED BRAND MARKS / 2026</p>
          <h1>不是“做”<br />一个 Logo。<br /><span>是定义一个符号。</span></h1>
          <div className="hero-bottom">
            <p>把品牌名称、行业与一段直觉交给 LogoForge。我们将你的模糊想法推演成四个可收藏、可下载的视觉起点。</p>
            <button type="button" className="black-button hero-cta" onClick={() => startLogin()}>开始生成 <ArrowUpRight size={20} /></button>
          </div>
          <div className="hero-rule"><span>SCROLL TO MAKE A MARK</span><ArrowDownRight size={22} /></div>
        </section>

        <section className="manifesto-section">
          <p className="eyebrow">[ ONE INPUT / FOUR DIRECTIONS ]</p>
          <div className="manifesto-copy"><span className="quote-mark">“</span><h2>好的品牌标志，<br />不是装饰。<br /><strong>它是一个被压缩的观点。</strong></h2></div>
          <div className="manifesto-meta"><span>输入你知道的</span><span>让 AI 组织你还没有说清的</span><span>下载真正属于你的方向</span></div>
        </section>

        <section className="how-section">
          <div className="section-head"><p className="eyebrow">02 / 如何工作</p><h2>从语言，到图像。</h2></div>
          <div className="how-grid">
            <article><span>01</span><h3>说出品牌</h3><p>填写品牌名称、行业、风格、配色和任何尚未成形的想法。</p></article>
            <article><span>02</span><h3>放大意图</h3><p>内置 LLM 将简短的描述转化为适用于视觉生成的专业创意指令。</p></article>
            <article><span>03</span><h3>挑选方向</h3><p>图像服务并行生成四种 Logo 路径。选中喜欢的一个，保存或下载 PNG。</p></article>
          </div>
        </section>

        <section className="directions-section">
          <div className="section-head"><p className="eyebrow">03 / 方向示意</p><h2>同一份简报，<br />不止一种解法。</h2></div>
          <div className="sample-grid">
            {sampleDirections.map(direction => <article className="sample-card" key={direction.number}>
              <div className={`sample-graphic ${direction.graphic}`}><span>{direction.number}</span><i /></div>
              <div className="sample-info"><h3>{direction.name}</h3><p>{direction.note}</p></div>
            </article>)}
          </div>
          <p className="sample-caption">以上为视觉方向示意。实际结果由你的品牌简报和 AI 图像生成服务共同决定。</p>
        </section>

        <section className="closing-section">
          <p className="eyebrow">READY WHEN YOU ARE</p>
          <h2>一个名字。<br /><span>一份态度。</span><br />现在开始。</h2>
          <div><Link href="/studio" className="outline-button">进入生成器 <Sparkles size={19} /></Link><button type="button" className="text-button" onClick={() => startLogin()}>登录后创建作品库 <ArrowUpRight size={17} /></button></div>
        </section>
      </main>
      <footer className="site-footer"><span>LOGOFORGE AI</span><span>MANUS BUILT-IN IMAGE GENERATION</span><span>PNG ONLY / YOUR IDEAS, YOUR ARCHIVE</span></footer>
    </div>
  );
}
