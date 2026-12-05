"use client";

import { LogOut } from "lucide-react";
import { quickExit } from "@/lib/privacy/quick-exit";

export function QuickExitButton({ label, className }: { label: string; className?: string }) {
  return <form action="/auth/quick-exit" method="post" className="quick-exit-form" onSubmit={event => {
    event.preventDefault();
    quickExit();
  }}>
    <button type="submit" className={`quick-exit ${className ?? ""}`}><LogOut size={17} aria-hidden /> {label}</button>
  </form>;
}
