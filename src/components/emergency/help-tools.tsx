"use client";

import { LocateFixed } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { sandboxRequest } from "@/app/help/actions";
import { ownPrivateLocation } from "@/lib/privacy/resources";
import { Button } from "@/components/ui/button";
import { demoAreas, emergencyStatuses, emergencyTime, type DemoArea, type EmergencyReceipt } from "@/lib/emergency";

const statusDetails = {
  pending: "The sandbox saved a draft. It is waiting to enter the test queue.",
  submitted: "Your request is in the internal test queue.",
  delivered: "An authorized action taker accepted the sandbox request.",
  acknowledged: "The assigned action taker acknowledged the sandbox request.",
  "in-progress": "The assigned action taker marked the simulation in progress.",
  failed: "The assigned action taker marked the simulation as failed.",
};

export function HelpTools({ enabled }: { enabled: boolean }) {
  const [area, setArea] = useState<DemoArea | "">("");
  const [locationStatus, setLocationStatus] = useState("");
  const [position, setPosition] = useState("");
  const [locating, setLocating] = useState(false);
  const [receipt, setReceipt] = useState<EmergencyReceipt | null>(null);
  const [identity, setIdentity] = useState<{ id: string; secret: string } | null>(null);
  const [error, setError] = useState("");
  const [working, startTransition] = useTransition();

  const releaseLocation = useRef<(() => void) | null>(null);
  useEffect(() => () => releaseLocation.current?.(), []);

  function locate() {
    if (!navigator.geolocation) {
      setLocationStatus("Location detection is unavailable in this browser.");
      return;
    }
    setLocating(true);
    setLocationStatus("Waiting for your browser to allow or deny location access.");
    let active = true;
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      if (!active) return;
      releaseLocation.current?.();
      setPosition(`${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`);
      setLocationStatus("Location shown on this device only.");
      setLocating(false);
    }, problem => {
      if (!active) return;
      releaseLocation.current?.();
      setLocationStatus(problem.code === 1 ? "Location access was denied or blocked. You can still call for help."
        : "Your location could not be detected. You can still call for help.");
      setLocating(false);
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
    releaseLocation.current = ownPrivateLocation(watch, () => { active = false; });
  }

  function request(submit: boolean) {
    if (submit && !area) {
      setError("Select a demo location.");
      return;
    }
    const key = identity ?? { id: crypto.randomUUID(), secret: crypto.randomUUID() };
    setIdentity(key);
    setError("");
    startTransition(async () => {
      try {
        const result = await sandboxRequest(key.id, key.secret, submit ? area : undefined);
        if (result.receipt) setReceipt(result.receipt);
        if (result.error) setError(result.error);
      } catch {
        setError("The connection was interrupted. Retry in this tab to check the same request.");
      }
    });
  }

  return <>
    <section className="panel">
      <h2>Find your current location</h2>
      <p>Optional. If you choose to detect your location, your browser may ask for permission. Your coordinates stay on this screen so you can read them out during a call if you choose.</p>
      <div className="cycle-inline-actions">
        <Button variant="outline" type="button" onClick={locate} disabled={locating}><LocateFixed size={17} aria-hidden /> Detect my location</Button>
        {position && <Button variant="outline" type="button" onClick={() => { setPosition(""); setLocationStatus(""); }}>Hide location</Button>}
      </div>
      <div role="status">{locationStatus && <p>{locationStatus}</p>}{position && <p><strong>Latitude, longitude</strong> <bdi>{position}</bdi></p>}</div>
    </section>
    <section className="panel emergency-sandbox">
      <h2>Sandbox emergency request</h2>
      <p><strong>Simulation only.</strong> This sends a demo request to authorized action takers inside Tilla. Police, helplines, and emergency responders receive nothing. For real assistance, call one of the numbers above.</p>
      {enabled ? <>
        {(!receipt || receipt.status === "pending") && <>
          <label htmlFor="demo-area">Manually select a demo location</label>
          <select id="demo-area" value={area} disabled={Boolean(identity) || working} onChange={event => setArea(event.target.value as DemoArea | "")}
            aria-describedby={error ? "sandbox-error" : undefined}>
            <option value="">Choose a demo location</option>
            {Object.entries(demoAreas).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <Button type="button" disabled={working} onClick={() => request(true)}>{working ? "Contacting sandbox…" : identity ? "Retry sandbox submission" : "Submit sandbox request"}</Button>
        </>}
        {error && <p id="sandbox-error" role="alert">{error}</p>}
        {receipt && <div className="emergency-receipt" role="status">
          <h3>Sandbox status · {emergencyStatuses[receipt.status]}</h3>
          <p>{statusDetails[receipt.status]}</p>
          <p>Request ID <strong className="break-all">{receipt.id}</strong></p>
          <p>Created {emergencyTime(receipt.created_at)} · Updated {emergencyTime(receipt.updated_at)} (Ethiopia time)</p>
          {receipt.status !== "pending" && <Button type="button" variant="outline" disabled={working} onClick={() => request(false)}>Refresh sandbox status</Button>}
        </div>}
        <p>Keep this tab open to check the status. Tracking access is kept in memory and clears when you reload or leave this page.</p>
      </> : <p>The sandbox request form is unavailable in this environment. The calling options above remain available.</p>}
    </section>
  </>;
}

