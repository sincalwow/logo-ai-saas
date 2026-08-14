import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { Link, useLocation } from "wouter";

export default function AppHeader() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();

  return (
    <header className="app-header">
      <Link href="/" className="wordmark">
        <span className="wordmark-mark">[</span> LOGOFORGE <span className="wordmark-mark">]</span>
      </Link>
      <nav className="app-nav" aria-label="主导航">
        <Link href="/studio" className={location === "/studio" ? "is-active" : ""}>生成器</Link>
        <Link href="/library" className={location === "/library" ? "is-active" : ""}>我的作品</Link>
        <Link href="/account" className={location === "/account" ? "is-active" : ""}>用量</Link>
      </nav>
      <div className="header-actions">
        {loading ? <span className="micro-copy">同步身份中</span> : isAuthenticated ? (
          <>
            <span className="user-chip">{user?.name || "已登录用户"}</span>
            <button type="button" className="text-button" onClick={() => logout()}>退出</button>
          </>
        ) : (
          <button type="button" className="header-login" onClick={() => startLogin()}>登录 / 注册</button>
        )}
      </div>
    </header>
  );
}
