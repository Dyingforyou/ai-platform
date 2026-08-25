"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "../lib/api";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    void api("/me")
      .then(() => router.replace("/chat"))
      .catch(() => router.replace("/login"));
  }, [router]);

  return (
    <main className="route-loader">
      <span className="brand-mark">E</span>
      <div className="loader-ring" />
      <p>正在进入 Enterprise AI…</p>
    </main>
  );
}
