import { ADS, ADS_ON } from "~~/shared/ads";

interface TcData {
  gdprApplies?: boolean;
  eventStatus?: string;
}

interface GoogleFc {
  callbackQueue: { push: (entry: Record<string, () => void>) => unknown };
  showRevocationMessage: () => void;
}

declare global {
  interface Window {
    adsbygoogle?: { push: (request: object) => unknown };
    googlefc?: Partial<GoogleFc>;
    __tcfapi?: (
      command: "addEventListener",
      version: number,
      callback: (data: TcData | null, ok: boolean) => void
    ) => void;
  }
}

const TAG = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js";
const CONSENT_KEY = "ww2_ad_consent";

/** `applies`: the visitor falls under the European consent rules. `asking`: the message is open. */
export const adConsent = reactive({ applies: false, asking: false });

let tag: Promise<void> | undefined;

export const adTagRequested = () => tag !== undefined;

function consentQueue() {
  const fc = (window.googlefc ??= {});
  return (fc.callbackQueue ??= [] as Record<string, () => void>[]);
}

function followConsent() {
  consentQueue().push({
    CONSENT_API_READY: () =>
      window.__tcfapi?.("addEventListener", 2, (data, ok) => {
        if (!ok || !data) return;
        adConsent.asking = data.eventStatus === "cmpuishown";
        if (data.gdprApplies === undefined) return;
        adConsent.applies = data.gdprApplies;
        try {
          if (data.gdprApplies) localStorage.setItem(CONSENT_KEY, "1");
          else localStorage.removeItem(CONSENT_KEY);
        } catch {
          return;
        }
      }),
  });
}

/** The tag is requested once per document; a blocked one stays rejected. */
export function loadAdTag(): Promise<void> {
  return (tag ??= new Promise((resolve, reject) => {
    followConsent();
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = `${TAG}?client=${ADS.client}`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("The ad tag did not load"));
    document.head.append(script);
  }));
}

/** Offers the consent link again to someone who already had the message on an earlier visit. */
export function recallConsent() {
  if (!ADS_ON) return;
  try {
    if (localStorage.getItem(CONSENT_KEY)) adConsent.applies = true;
  } catch {
    return;
  }
}

export async function reopenConsent() {
  await loadAdTag();
  consentQueue().push({
    CONSENT_API_READY: () => window.googlefc?.showRevocationMessage?.(),
  });
}
