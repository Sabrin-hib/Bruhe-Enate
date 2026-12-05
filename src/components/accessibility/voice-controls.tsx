"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { quickExit } from "@/lib/privacy/quick-exit";
import { registerPrivateCleanup } from "@/lib/privacy/resources";

type Recognition = {
  lang: string;
  processLocally?: boolean;
  start(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

type Recognizer = {
  new (): Recognition;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
};

const spokenHelp = "Accessibility controls. Use Tab and Shift Tab to move between controls. Use Escape to close the settings panel. Quick Exit is in the top navigation.";

export function VoiceControls({ close }: { close: () => void }) {
  const [notice, setNotice] = useState("");
  const [listening, setListening] = useState(false);
  const release = useRef<(() => void) | null>(null);
  const startId = useRef(0);
  const speechAvailable = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => () => {
    startId.current += 1;
    release.current?.();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  async function startVoice() {
    const current = ++startId.current;
    const browser = window as Window & { SpeechRecognition?: Recognizer; webkitSpeechRecognition?: Recognizer };
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Engine?.available) {
      setNotice("On-device voice commands are unavailable. You can use the keyboard or your device’s voice control.");
      return;
    }
    try {
      const language = "en-US";
      const availability = await Engine.available({ langs: [language], processLocally: true });
      if (current !== startId.current) return;
      if (availability !== "available") {
        setNotice("The browser’s on-device English speech pack is unavailable. You can use the keyboard or your device’s voice control.");
        return;
      }
      const recognizer = new Engine();
      if (!("processLocally" in recognizer)) {
        setNotice("This browser cannot run the commands on this device.");
        return;
      }
      recognizer.lang = language;
      recognizer.processLocally = true;
      const stop = registerPrivateCleanup(() => {
        recognizer.onend = null;
        recognizer.onerror = null;
        recognizer.onresult = null;
        recognizer.abort();
      });
      release.current = stop;
      const finish = () => { stop(); release.current = null; setListening(false); };
      recognizer.onend = () => { finish(); setNotice("Voice commands stopped."); };
      recognizer.onerror = () => { finish(); setNotice("Voice commands could not start or microphone access was denied."); };
      recognizer.onresult = event => {
        const command = event.results[0]?.[0]?.transcript.trim().toLowerCase().replace(/[.!?]$/, "");
        finish();
        if (command === "quick exit") quickExit();
        else if (command === "open calendar") location.assign("/calendar");
        else if (command === "open help") location.assign("/help");
        else if (command === "focus main") {
          close();
          document.getElementById("main")?.focus();
        } else setNotice("Command unavailable. Try focus main, open calendar, open help, or quick exit.");
      };
      recognizer.start();
      setListening(true);
      setNotice("Listening on this device for one command.");
    } catch {
      release.current?.();
      release.current = null;
      setListening(false);
      setNotice("Voice commands could not start or microphone access was denied.");
    }
  }

  return <section className="accessibility-voice" aria-labelledby="voice-heading">
    <h3 id="voice-heading">Speech and voice controls</h3>
    <p>Read controls aloud speaks these instructions only. No report or other page content is spoken.</p>
    <div className="cycle-inline-actions">
      <Button type="button" variant="outline" onClick={() => {
        if (!speechAvailable) { setNotice("Text-to-speech is unavailable in this browser."); return; }
        window.speechSynthesis.cancel();
        const speech = new SpeechSynthesisUtterance(spokenHelp);
        speech.lang = "en";
        window.speechSynthesis.speak(speech);
        setNotice("Reading accessibility instructions.");
      }}><Volume2 size={17} aria-hidden /> Read controls aloud</Button>
      <Button type="button" variant="outline" onClick={() => {
        if (speechAvailable) window.speechSynthesis.cancel();
        setNotice("Speech stopped.");
      }}>Stop reading</Button>
    </div>
    <p>Optional on-device voice commands in English. Say “focus main,” “open calendar,” “open help,” or “quick exit.” Your browser may ask for microphone permission.</p>
    <Button type="button" variant="outline" onClick={() => {
      if (listening) {
        release.current?.();
        release.current = null;
        setListening(false);
        setNotice("Voice commands stopped.");
      } else void startVoice();
    }}><Mic size={17} aria-hidden /> {listening ? "Stop voice commands" : "Start voice commands"}</Button>
    <p className="accessibility-announcement" role="status">{notice}</p>
  </section>;
}
