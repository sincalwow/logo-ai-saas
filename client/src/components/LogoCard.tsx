import { Check, Download, Heart } from "lucide-react";

export type DisplayLogo = {
  id: number;
  variant: string;
  imageUrl: string;
  isSaved: boolean;
  createdAt?: Date | string;
};

export default function LogoCard({ logo, brandName, onToggleSaved, isSelected, onToggleSelected }: { logo: DisplayLogo; brandName: string; onToggleSaved: (logo: DisplayLogo) => void; isSelected?: boolean; onToggleSelected?: (logo: DisplayLogo) => void }) {
  const fileName = `${brandName.trim().replace(/\s+/g, "-").toLowerCase() || "logo"}-${logo.id}.png`;

  return (
    <article className="logo-card">
      <div className="logo-image-wrap">
        <img src={logo.imageUrl} alt={`${brandName} — ${logo.variant}`} />
        {onToggleSelected && <button type="button" className={isSelected ? "logo-select-toggle is-selected" : "logo-select-toggle"} onClick={() => onToggleSelected(logo)} aria-label={isSelected ? "取消选择此 Logo" : "选择此 Logo"}>{isSelected && <Check size={14} strokeWidth={3} />}</button>}
      </div>
      <div className="logo-card-foot">
        <div>
          <p className="variant-label">{logo.variant}</p>
          <p className="logo-file-name">PNG · 已持久化</p>
        </div>
        <div className="card-actions">
          <button type="button" className={logo.isSaved ? "icon-button is-saved" : "icon-button"} onClick={() => onToggleSaved(logo)} aria-label={logo.isSaved ? "取消收藏" : "收藏作品"}>
            <Heart size={17} fill={logo.isSaved ? "currentColor" : "none"} />
          </button>
          <a className="icon-button" href={logo.imageUrl} download={fileName} aria-label="下载 PNG 文件">
            <Download size={17} />
          </a>
        </div>
      </div>
    </article>
  );
}
