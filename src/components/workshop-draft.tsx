"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n/dictionaries";
import { draftWorkshop } from "@/app/workspace/[role]/actions";

export function WorkshopDraft({ labels }: { labels: Pick<Messages, "draft" | "drafting" | "draftUnavailable"> }) {
  const [state, action, pending] = useActionState(draftWorkshop, { text: "" });
  return <form action={action}>
    <Button type="submit" disabled={pending}>{pending ? labels.drafting : labels.draft}</Button>
    <div role="status">{state.text === null ? <p>{labels.draftUnavailable}</p>
      : <p lang="en" className="whitespace-pre-wrap">{state.text}</p>}</div>
  </form>;
}
