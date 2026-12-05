import { Phone, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HelpTools } from "@/components/emergency/help-tools";
import { QuickExitButton } from "@/components/privacy/quick-exit-button";
import { supabaseConfig } from "@/lib/supabase/config";

const policeSource = "https://addispolice.gov.et/emergency";
const contacts = [
  { title: "Addis Ababa Police", number: "991", source: policeSource },
  { title: "Federal Police", number: "916", source: policeSource },
  { title: "Red Cross ambulance · Addis Ababa", number: "907", source: policeSource },
  { title: "Fire and rescue · Addis Ababa", number: "939", source: "https://www.uneca.org/eca-events/sites/default/files/resources/documents/CFND/ARFSD2026/Documents/arfsd-12_information_note_en.pdf#page=7" },
  { title: "Ethiopian Women Lawyers Association · survivor helpline", number: "7711", source: "https://ethiopia.unfpa.org/en/news/hotline-service-helping-gbv-survivors-seek-legal-aid-protection" },
];

export default function HelpPage() {
  return <section className="shell content emergency-help" lang="en">
    <div className="emergency-title"><h1><Siren size={34} aria-hidden /> Emergency Help</h1><QuickExitButton label="Quick Exit" /></div>
    <section className="panel emergency-danger">
      <h2>In immediate danger?</h2>
      <p>If it is safe to call, use one of the numbers below. If calling is unsafe, move to a safer place or ask a trusted person to call if you can.</p>
      <p>Use the phone for urgent help. The sandbox form below cannot send an emergency request to police or dispatchers.</p>
    </section>
    <section className="panel">
      <h2>Verified emergency contacts</h2>
      <ul className="emergency-contacts">
        {contacts.map(({ title, number, source }) => <li key={number}>
          <div><strong>{title}</strong><a href={source} rel="noreferrer" aria-label={`Official source for ${title}`}>Official source</a></div>
          <Button asChild className="cycle-help"><a href={`tel:${number}`} aria-label={`Call ${title} at ${number}`}><Phone size={16} aria-hidden /> Call {number}</a></Button>
        </li>)}
      </ul>
    </section>
    <HelpTools enabled={Boolean(supabaseConfig() && process.env.EMERGENCY_SANDBOX_ENABLED === "true")} />
  </section>;
}


