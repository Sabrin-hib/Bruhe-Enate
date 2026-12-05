"use client";

import { useState, useTransition } from "react";
import { startEnrollment } from "@/app/auth/enroll/actions";
import { Button } from "@/components/ui/button";
import { MfaCode } from "@/components/mfa-code";

export function EnrollAuthenticator({ role }: { role: "administrator" | "action-taker" }) {
  const [factor, setFactor] = useState<{ id: string; secret: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  if (factor) return <>
    <div className="panel"><h2>Authenticator setup key</h2>
      <p>Add a time-based account named Tilla in your authenticator app and enter this setup key. Keep it private.</p>
      <code className="break-all">{factor.secret}</code>
    </div>
    <MfaCode role={role} factors={[factor]} enrollment />
  </>;
  return <>
    <Button disabled={pending} type="button" onClick={() => {
      setError("");
      startTransition(async () => {
        const created = await startEnrollment(role);
        if (created) setFactor(created);
        else setError("Enrollment could not start. Try again or return to sign in.");
      });
    }}>{pending ? "Preparing…" : "Create authenticator setup key"}</Button>
    {error && <p role="alert">{error}</p>}
  </>;
}
