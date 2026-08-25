"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";

const userNavigation = [
  { href: "/chat", label: "普通对话", icon: "✦" },
  { href: "/agents", label: "智能体广场", icon: "◇" },
];
const adminNavigation = [
  { href: "/admin/users", label: "用户与权限", icon: "◎" },
  { href: "/settings/agents", label: "智能体管理", icon: "◇" },
  { href: "/settings/models", label: "模型", icon: "⬡" },
  { href: "/settings/skills", label: "技能", icon: "⌁" },
];

export function Brand() {
  return (
    <Link className="brand" href="/chat" aria-label="Enterprise AI 首页">
      <span className="brand-mark">E</span>
      <span>
        <strong>Enterprise AI</strong>
        <small>智能能力平台</small>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [role, setRole] = useState<string>();
  useEffect(() => { void api<{ role: string }>("/me").then((user) => setRole(user.role)).catch(() => undefined); }, []);
  const navigation = role === "admin" ? [...userNavigation, ...adminNavigation] : userNavigation;
  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Brand />
        <nav aria-label="主导航">
          <span className="nav-label">{role === "admin" ? "工作空间与管理" : "工作空间"}</span>
          {navigation.map((item) => (
            <Link
              href={item.href}
              key={item.href}
              className={pathname === item.href ? "active" : ""}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-status">
          <span className="status-dot" />
          <div>
            <strong>平台运行正常</strong>
            <small>所有服务在线</small>
          </div>
        </div>
      </aside>
      <div className="app-content">{children}</div>
    </div>
  );
}

export function SettingsHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="page-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <Link className="secondary-button" href="/chat">
        返回对话
      </Link>
    </header>
  );
}
