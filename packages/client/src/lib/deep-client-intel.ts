// client-intel.ts

export type ClientIntel = {
  session: {
    sessionId: string;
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
    webdriver: boolean;
    javaEnabled?: boolean;
  };

  storage: {
    cookies: {
      enabled: boolean;
      count: number;
    };

    localStorage: {
      available: boolean;
      itemCount: number;
    };

    sessionStorage: {
      available: boolean;
      itemCount: number;
    };

    indexedDB: {
      available: boolean;
      databases: string[];
    };

    cache: {
      available: boolean;
      cacheNames: string[];
    };

    serviceWorker: {
      supported: boolean;
      registered: boolean;
    };

    persistentId: string;
  };
};

function getPersistentId(): string {
  const KEY = "__client_intel_id";

  try {
    const existing = localStorage.getItem(KEY);

    if (existing) return existing;

    const id =
      crypto.randomUUID?.() ||
      Math.random().toString(36).slice(2);

    localStorage.setItem(KEY, id);

    return id;
  } catch {
    return "storage-blocked";
  }
}

function getCookieCount(): number {
  try {
    if (!document.cookie) return 0;

    return document.cookie.split(";").length;
  } catch {
    return 0;
  }
}

function getStorageCount(
  storage: Storage | undefined
): number {
  try {
    return storage?.length || 0;
  } catch {
    return 0;
  }
}

async function getIndexedDBInfo() {
  try {
    if (!indexedDB) {
      return {
        available: false,
        databases: [],
      };
    }

    const databases =
      (await (indexedDB as any).databases?.()) || [];

    return {
      available: true,
      databases: databases
        .map((db: any) => db.name)
        .filter(Boolean),
    };
  } catch {
    return {
      available: false,
      databases: [],
    };
  }
}

async function getCacheInfo() {
  try {
    if (!("caches" in window)) {
      return {
        available: false,
        cacheNames: [],
      };
    }

    const cacheNames = await caches.keys();

    return {
      available: true,
      cacheNames,
    };
  } catch {
    return {
      available: false,
      cacheNames: [],
    };
  }
}

async function getServiceWorkerInfo() {
  try {
    if (!("serviceWorker" in navigator)) {
      return {
        supported: false,
        registered: false,
      };
    }

    const registrations =
      await navigator.serviceWorker.getRegistrations();

    return {
      supported: true,
      registered: registrations.length > 0,
    };
  } catch {
    return {
      supported: false,
      registered: false,
    };
  }
}

async function getIPInfo() {
  try {
    const res = await fetch(
      "https://ipapi.co/json/"
    );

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

    await fetch(
      "https://www.google.com/favicon.ico",
      {
        mode: "no-cors",
        cache: "no-store",
      }
    );

    return Math.round(
      performance.now() - start
    );
  } catch {
    return undefined;
  }
}

export async function collectClientIntel(): Promise<ClientIntel> {
  const nav = navigator as any;

  const connection =
    nav.connection ||
    nav.mozConnection ||
    nav.webkitConnection;

  const [
    ipInfo,
    latency,
    indexedDBInfo,
    cacheInfo,
    serviceWorkerInfo,
  ] = await Promise.all([
    getIPInfo(),
    measureLatency(),
    getIndexedDBInfo(),
    getCacheInfo(),
    getServiceWorkerInfo(),
  ]);

  return {
    session: {
      sessionId: getPersistentId(),
      timestamp: Date.now(),

      timezone:
        Intl.DateTimeFormat().resolvedOptions()
          .timeZone,

      languages: [...navigator.languages],

      referrer: document.referrer,

      currentUrl: location.href,

      userAgent: navigator.userAgent,
    },

    network: {
      ...ipInfo,

      online: navigator.onLine,

      connectionType: connection?.type,

      effectiveType:
        connection?.effectiveType,

      downlink: connection?.downlink,

      rtt: connection?.rtt,

      saveData: connection?.saveData,

      estimatedLatencyMs: latency,
    },

    environment: {
      platform: navigator.platform,

      hardwareConcurrency:
        navigator.hardwareConcurrency,

      deviceMemory: nav.deviceMemory,

      cookieEnabled:
        navigator.cookieEnabled,

      doNotTrack:
        navigator.doNotTrack,

      maxTouchPoints:
        navigator.maxTouchPoints || 0,

      pdfViewerEnabled:
        nav.pdfViewerEnabled,
    },

    browser: {
      vendor: navigator.vendor,

      language: navigator.language,

      webdriver:
        navigator.webdriver || false,

      javaEnabled:
        nav.javaEnabled?.(),
    },

    storage: {
      cookies: {
        enabled:
          navigator.cookieEnabled,

        count: getCookieCount(),
      },

      localStorage: {
        available:
          !!window.localStorage,

        itemCount: getStorageCount(
          window.localStorage
        ),
      },

      sessionStorage: {
        available:
          !!window.sessionStorage,

        itemCount: getStorageCount(
          window.sessionStorage
        ),
      },

      indexedDB: indexedDBInfo,

      cache: cacheInfo,

      serviceWorker:
        serviceWorkerInfo,

      persistentId:
        getPersistentId(),
    },
  };
}