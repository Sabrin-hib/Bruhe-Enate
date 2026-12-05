"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function CalendarShield({ title, children }: { title: string; children: ReactNode }) {
  const [show, setShow] = useState(false);
  if (show) return children;
  return <section className="shell content">
    <h1>{title}</h1>
    <Button type="button" variant="outline" onClick={() => setShow(true)}>Open cycle tracker</Button>
  </section>;
}
