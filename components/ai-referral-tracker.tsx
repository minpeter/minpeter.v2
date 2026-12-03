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

const AI_UTM_SOURCES: readonly { engine: string; token: string }[] = [
  { engine: "chatgpt", token: "chatgpt.com" },
  { engine: "chatgpt", token: "chatgpt" },
  { engine: "chatgpt", token: "chat.openai.com" },
  { engine: "chatgpt", token: "openai" },
  { engine: "perplexity", token: "perplexity.ai" },
  { engine: "perplexity", token: "perplexity" },
  { engine: "gemini", token: "gemini.google.com" },
  { engine: "gemini", token: "gemini" },
  { engine: "claude", token: "claude.ai" },
  { engine: "claude", token: "claude" },
  { engine: "copilot", token: "copilot.microsoft.com" },
  { engine: "copilot", token: "copilot" },
  { engine: "naver_cue", token: "cue.search.naver.com" },
  { engine: "naver_cue", token: "naver_cue" },
];

const SESSION_KEY = "minpeter:ai_referral_recorded";
const MAX_GTAG_WAIT_ATTEMPTS = 20;
const GTAG_POLL_INTERVAL_MS = 250;

export interface AiTrafficAttribution {
  engine: string;
  signal: string;
  source: "referrer" | "utm_source";
}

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

export function matchAiUtmSource(search: string): string | null {
  if (!search) {
    return null;
  }
  try {
    const raw = new URLSearchParams(search).get("utm_source");
    if (!raw) {
      return null;
    }
    const normalized = raw.trim().toLowerCase();
    for (const candidate of AI_UTM_SOURCES) {
      if (
        normalized === candidate.token ||
        (candidate.token.includes(".") &&
          normalized.endsWith(`.${candidate.token}`))
      ) {
        return candidate.engine;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function detectAiTrafficSource({
  referrer,
  search,
}: {
  referrer: string;
  search: string;
}): AiTrafficAttribution | null {
  const referrerEngine = matchAiReferrerEngine(referrer);
  if (referrerEngine) {
    return {
      engine: referrerEngine,
      signal: referrer,
      source: "referrer",
    };
  }

  const utmEngine = matchAiUtmSource(search);
  if (utmEngine) {
    const utmValue = new URLSearchParams(search).get("utm_source") ?? "";
    return {
      engine: utmEngine,
      signal: utmValue.trim(),
      source: "utm_source",
    };
  }

  return null;
}

/** Records inbound sessions arriving from AI answer engines into GA4 once per session. */
export function AiReferralTracker() {
  useEffect(() => {
    let attribution: AiTrafficAttribution | null = null;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") {
        return;
      }
      attribution = detectAiTrafficSource({
        referrer: document.referrer,
        search: window.location.search,
      });
    } catch {
      return;
    }

    if (!attribution) {
      return;
    }

    const resolved = attribution;
    const landingPath = window.location.pathname;
    const referrerUrl = document.referrer;
    let attempts = 0;
    let timerId: number | undefined;

    const trySend = () => {
      const { gtag } = window as GtagWindow;
      if (typeof gtag === "function") {
        try {
          gtag("event", "ai_referral_landing", {
            ai_engine: resolved.engine,
            attribution_source: resolved.source,
            landing_path: landingPath,
            referrer_url: referrerUrl,
            ...(resolved.source === "utm_source"
              ? { utm_source: resolved.signal }
              : {}),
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
