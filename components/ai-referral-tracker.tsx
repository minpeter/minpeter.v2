"use client";

import { useEffect } from "react";

interface GtagWindow extends Window {
  gtag?: (
    command: "event",
    eventName: string,
    params: Record<string, string>
  ) => void;
}

const AI_REFERRER_ENGINES: readonly { engine: string; hostSuffix: string }[] = [
  { engine: "chatgpt", hostSuffix: "chatgpt.com" },
  { engine: "chatgpt", hostSuffix: "chat.openai.com" },
  { engine: "perplexity", hostSuffix: "perplexity.ai" },
  { engine: "gemini", hostSuffix: "gemini.google.com" },
  { engine: "claude", hostSuffix: "claude.ai" },
  { engine: "copilot", hostSuffix: "copilot.microsoft.com" },
  { engine: "naver_cue", hostSuffix: "cue.search.naver.com" },
];

const SESSION_KEY = "minpeter:ai_referral_recorded";

export function matchAiReferrerEngine(referrer: string): string | null {
  if (!referrer) {
    return null;
  }
  try {
    const hostname = new URL(referrer).hostname.toLowerCase();
    for (const candidate of AI_REFERRER_ENGINES) {
      if (
        hostname === candidate.hostSuffix ||
        hostname.endsWith(`.${candidate.hostSuffix}`)
      ) {
        return candidate.engine;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** Records inbound sessions arriving from AI answer engines into GA4 once per session. */
export function AiReferralTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") {
        return;
      }
      const engine = matchAiReferrerEngine(document.referrer);
      if (!engine) {
        return;
      }
      const { gtag } = window as GtagWindow;
      if (typeof gtag !== "function") {
        return;
      }
      gtag("event", "ai_referral_landing", {
        ai_engine: engine,
        landing_path: window.location.pathname,
        referrer_url: document.referrer,
      });
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Ignore storage restrictions in privacy-hardened browsers.
    }
  }, []);

  return null;
}
