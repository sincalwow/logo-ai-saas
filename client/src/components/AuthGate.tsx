import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export default function AuthGate({ children, label }: { children: ReactNode; label: string }) {
  const { loading, isAuthenticated } = useAuth();

  if (loading) {
    return <main className="auth-gate"><Loader2 className="spin" size={22} /><p>正在验证访问权限</p></main>;
  }

  if (!isAuthenticated) {
    return (
      <main className="auth-gate">
        <p className="eyebrow">受保护工作区</p>
        <h1>{label}</h1>
        <p>生成、收藏与历史记录只向已登录用户开放。登录后，您的每次生成都会被安全保存在个人作品库中。</p>
        <button type="button" className="black-button" onClick={() => startLogin()}>使用 Manus 登录</button>
      </main>
    );
  }

  return <>{children}</>;
}
