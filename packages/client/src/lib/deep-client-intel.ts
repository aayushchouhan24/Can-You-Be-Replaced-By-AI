// client-intel.ts

export type ClientIntel = {
  session: {
    timestamp: number;
    timezone: string;
    languages: string[];
    referrer: string;
    currentUrl: string;
    userAgent: string;
  };

  network: {
    ip?: string;
    city?: string;
    region?: string;
    country?: string;
    isp?: string;
    org?: string;
    timezone?: string;

    vpn?: boolean;
    proxy?: boolean;
    hosting?: boolean;

    online: boolean;

    connectionType?: string;
    effectiveType?: string;

    downlink?: number;
    rtt?: number;
    saveData?: boolean;

    estimatedLatencyMs?: number;
  };

  environment: {
    platform: string;
    hardwareConcurrency?: number;
    deviceMemory?: number;

    cookieEnabled: boolean;
    doNotTrack: string | null;

    maxTouchPoints: number;

    pdfViewerEnabled?: boolean;
  };

  browser: {
    vendor: string;
    language: string;
  };
};

async function getIPInfo() {
  try {
    const res = await fetch("https://ipapi.co/json/");

    if (!res.ok) {
      throw new Error("failed");
    }

    const data = await res.json();

    return {
      ip: data.ip,
      city: data.city,
      region: data.region,
      country: data.country_name,
      isp: data.org,
      org: data.org,
      timezone: data.timezone,

      vpn: data.security?.vpn || false,
      proxy: data.security?.proxy || false,
      hosting: data.security?.hosting || false,
    };
  } catch {
    return {};
  }
}

async function measureLatency() {
  try {
    const start = performance.now();

    await fetch("https://www.google.com/favicon.ico", {
      mode: "no-cors",
      cache: "no-store",
    });

    return Math.round(performance.now() - start);
  } catch {
    return undefined;
  }
}

export async function collectClientIntel(): Promise<ClientIntel> {
  const nav = navigator as any;

  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;

  const [ipInfo, latency] = await Promise.all([
    getIPInfo(),
    measureLatency(),
  ]);

  return {
    session: {
      timestamp: Date.now(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      languages: [...navigator.languages],
      referrer: document.referrer,
      currentUrl: location.href,
      userAgent: navigator.userAgent,
    },

    network: {
      ...ipInfo,
      online: navigator.onLine,
      connectionType: connection?.type,
      effectiveType: connection?.effectiveType,
      downlink: connection?.downlink,
      rtt: connection?.rtt,
      saveData: connection?.saveData,
      estimatedLatencyMs: latency,
    },

    environment: {
      platform: navigator.platform,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: nav.deviceMemory,
      cookieEnabled: navigator.cookieEnabled,
      doNotTrack: navigator.doNotTrack,
      maxTouchPoints: navigator.maxTouchPoints || 0,
      pdfViewerEnabled: nav.pdfViewerEnabled,
    },

    browser: {
      vendor: navigator.vendor,
      language: navigator.language,
    },
  };
}