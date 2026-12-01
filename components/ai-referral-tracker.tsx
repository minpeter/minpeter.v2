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
const MAX_GTAG_WAIT_ATTEMPTS = 20;
const GTAG_POLL_INTERVAL_MS = 250;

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
    let engine: string | null = null;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") {
        return;
      }
      engine = matchAiReferrerEngine(document.referrer);
    } catch {
      return;
    }

    if (!engine) {
      return;
    }

    const resolvedEngine = engine;
    const landingPath = window.location.pathname;
    const referrerUrl = document.referrer;
    let attempts = 0;
    let timerId: number | undefined;

    const trySend = () => {
      const { gtag } = window as GtagWindow;
      if (typeof gtag === "function") {
        try {
          gtag("event", "ai_referral_landing", {
            ai_engine: resolvedEngine,
            landing_path: landingPath,
            referrer_url: referrerUrl,
          });
          sessionStorage.setItem(SESSION_KEY, "1");
        } catch {
          // Ignore analytics and storage failures in privacy-hardened browsers.
        }
        return;
      }

      attempts += 1;
      if (attempts < MAX_GTAG_WAIT_ATTEMPTS) {
        timerId = window.setTimeout(trySend, GTAG_POLL_INTERVAL_MS);
      }
    };

    trySend();

    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  return null;
}
