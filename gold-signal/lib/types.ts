export type Snapshot = {
  fetchedAt: string;
  live: boolean;
  sample: boolean;
  fundsLive: boolean;
  spotUsd: number | null;
  usdCny: number | null;
  cnyPerGram: number | null;
  sge: {
    date: string;
    close: number;
    low: number;
    high: number;
  } | null;
  gld: {
    asOf: string;
    tonnes: number;
    dayChangeTonnes: number;
    consecutiveInflowSessions: number;
    source: string;
  };
  chinaEtf: {
    name: string;
    asOf: string;
    consecutiveRedemptionDays: number;
    lastWeekNetOutflow: boolean;
  };
  levels: {
    supportUsd: number;
    resistanceUsd: number;
  };
  signal: {
    tier: "none" | "probe" | "main" | "invalidated" | "late";
    label: string;
    checks: Array<{ id: string; ok: boolean; text: string }>;
  };
  today: {
    iso: string;
    label: string;
    tone: "wait" | "probe" | "buy" | "stop";
    headline: string;
    detail: string;
    met: number;
    total: number;
  };
};
