import fallback from "./gld-fallback.json";
import type { Snapshot } from "./types";

const GRAMS_PER_OZ = 31.1034768;
const SUPPORT_USD = 3500;
const RESISTANCE_USD = 3700;

async function getJson(url: string, init?: RequestInit): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "User-Agent": "gold-signal/1.0",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

async function fetchSpotUsd(): Promise<number | null> {
  const data = (await getJson("https://api.gold-api.com/price/XAU")) as {
    price?: number;
  };
  return num(data.price);
}

async function fetchUsdCny(): Promise<number | null> {
  const data = (await getJson("https://open.er-api.com/v6/latest/USD")) as {
    rates?: { CNY?: number };
  };
  return num(data.rates?.CNY);
}

async function fetchSge(): Promise<Snapshot["sge"]> {
  const data = (await getJson("https://www.sge.com.cn/graph/Dailyhq", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      Referer: "https://www.sge.com.cn/",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: "instid=Au99.99",
  })) as { time?: Array<[string, number, number, number, number]> };
  const row = data.time?.at(-1);
  if (!row) return null;
  const [date, a, b, c, d] = row;
  const nums = [a, b, c, d].filter((x) => Number.isFinite(x));
  if (nums.length < 4) return null;
  return {
    date,
    close: b,
    low: Math.min(...nums),
    high: Math.max(...nums),
  };
}

function evaluate(args: {
  spotUsd: number | null;
  consecutiveInflow: number;
  chinaRedeeming: boolean;
  weekGldNet: number;
}): Snapshot["signal"] {
  const aboveSupport =
    args.spotUsd != null && args.spotUsd >= SUPPORT_USD;
  const threeInflows = args.consecutiveInflow >= 3;
  const flowConfirm = !args.chinaRedeeming || args.weekGldNet > 0;
  const invalidated =
    args.spotUsd != null && args.spotUsd < SUPPORT_USD && args.weekGldNet < 0;

  const checks = [
    {
      id: "inflow",
      ok: threeInflows,
      text: `GLD 连续净流入 ${args.consecutiveInflow}/3 个交易日`,
    },
    {
      id: "support",
      ok: aboveSupport,
      text: `现货不低于约 ${SUPPORT_USD} 美元（国内大约 740–750 元/克一带）`,
    },
    {
      id: "confirm",
      ok: flowConfirm,
      text: args.chinaRedeeming
        ? "国内黄金 ETF 仍在净赎回，需赎回停住或当周 GLD 净流入"
        : "国内赎回已打断",
    },
  ];

  if (invalidated) {
    return { tier: "invalidated", label: "作废，重等新低", checks };
  }
  if (threeInflows && aboveSupport && flowConfirm) {
    return { tier: "main", label: "按约定信号可以入手", checks };
  }
  if (aboveSupport && args.consecutiveInflow >= 1) {
    return { tier: "probe", label: "第一档试探，未到主仓", checks };
  }
  if (aboveSupport) {
    return { tier: "none", label: "未达买入信号", checks };
  }
  return { tier: "none", label: "未达买入信号", checks };
}

export async function buildSnapshot(): Promise<Snapshot> {
  const results = await Promise.allSettled([
    fetchSpotUsd(),
    fetchUsdCny(),
    fetchSge(),
  ]);

  const spotUsd = results[0].status === "fulfilled" ? results[0].value : null;
  const usdCny = results[1].status === "fulfilled" ? results[1].value : null;
  const sge = results[2].status === "fulfilled" ? results[2].value : null;

  const live = spotUsd != null;
  const cnyPerGram =
    spotUsd != null && usdCny != null
      ? (spotUsd / GRAMS_PER_OZ) * usdCny
      : sge?.close ?? null;

  const gld = {
    asOf: fallback.asOf,
    tonnes: fallback.tonnes,
    dayChangeTonnes: fallback.dayChangeTonnes,
    consecutiveInflowSessions: fallback.consecutiveInflowSessions,
    source: "日更持仓（与买入信号同一口径，不是盘中价）",
  };

  const chinaEtf = {
    name: "华安黄金 ETF 518880",
    asOf: fallback.chinaAsOf,
    consecutiveRedemptionDays: fallback.consecutiveRedemptionDays,
    lastWeekNetOutflow: fallback.lastWeekNetOutflow,
  };

  const signal = evaluate({
    spotUsd,
    consecutiveInflow: gld.consecutiveInflowSessions,
    chinaRedeeming: chinaEtf.lastWeekNetOutflow,
    weekGldNet: gld.dayChangeTonnes,
  });

  return {
    fetchedAt: new Date().toISOString(),
    live,
    sample: !live,
    spotUsd,
    usdCny,
    cnyPerGram,
    sge,
    gld,
    chinaEtf,
    levels: { supportUsd: SUPPORT_USD, resistanceUsd: RESISTANCE_USD },
    signal,
  };
}
