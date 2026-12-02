"use client";

import { useEffect, useMemo, useState } from "react";
import type { Snapshot } from "@/lib/types";

function fmt(n: number | null | undefined, digits = 2) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("zh-CN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function Dashboard({ initial }: { initial: Snapshot }) {
  const [data, setData] = useState(initial);
  const [cash, setCash] = useState("100000");

  useEffect(() => {
    const tick = async () => {
      try {
        const res = await fetch("/api/snapshot", { cache: "no-store" });
        if (!res.ok) return;
        setData((await res.json()) as Snapshot);
      } catch {
        /* keep last */
      }
    };
    const id = window.setInterval(tick, 60000);
    return () => window.clearInterval(id);
  }, []);

  const idle = Number(cash.replace(/,/g, ""));
  const size = useMemo(() => {
    if (!Number.isFinite(idle) || idle <= 0) return null;
    const low = idle * 0.05;
    const high = idle * 0.15;
    const main = ((low + high) / 2) * 0.5;
    const gram = data.cnyPerGram ?? 770;
    return { low, high, main, grams: main / gram };
  }, [idle, data.cnyPerGram]);

  return (
    <div className="wrap">
      <div className={`today-bar ${data.today.tone}`} role="status">
        {data.today.label} · {data.today.headline}
      </div>

      <div className="kicker">每日提醒 · 北京时间</div>
      <h1>黄金信号台</h1>
      <p className="lead">
        打开网站先看今天买不买。结论按日更资金条件，金价只作对照，不跟盘中每一跳。
      </p>

      {data.sample && (
        <div className="sample">
          现货接口暂时不可用，价格为上次样本，请以交易所为准。
        </div>
      )}
      {!data.fundsLive && (
        <div className="sample">
          GLD 持仓和国内 ETF 申赎是截至 {data.gld.asOf} / {data.chinaEtf.asOf} 的快照，不是实时资金；今日结论按这份快照加实时金价。
        </div>
      )}

      <section className={`verdict ${data.today.tone}`} aria-live="polite">
        <div className="verdict-kicker">
          今日结论 · {data.today.label} · 条件 {data.today.met}/{data.today.total}
        </div>
        <h2>{data.today.headline}</h2>
        <p className="verdict-detail">{data.today.detail}</p>
      </section>

      <section className="hero">
        <div className={`badge ${data.signal.tier}`}>{data.signal.label}</div>
        <div>
          <span className="cny">{fmt(data.cnyPerGram, 1)}</span>
          <span className="unit">元 / 克</span>
        </div>
        <p className="note">
          由伦敦现货 × 美元兑人民币折算
          {data.sge
            ? `。上金所 Au99.99 最近交易日收盘 ${fmt(data.sge.close, 1)} 元/克（${data.sge.date}）`
            : "。"}
          {data.live ? " 价格为实时公开行情。" : ""}
        </p>
      </section>

      <div className="grid">
        <div className="stat">
          <span>伦敦现货</span>
          <b>{fmt(data.spotUsd, 1)} 美元/盎司</b>
        </div>
        <div className="stat">
          <span>支撑 / 压力（约定）</span>
          <b>
            {data.levels.supportUsd} / {data.levels.resistanceUsd}
          </b>
        </div>
        <div className="stat">
          <span>GLD 持仓快照 · {data.gld.asOf}</span>
          <b>
            {fmt(data.gld.tonnes, 2)} 吨
            <span>
              {" "}
              {data.gld.dayChangeTonnes > 0 ? "+" : ""}
              {fmt(data.gld.dayChangeTonnes, 2)}
            </span>
          </b>
        </div>
        <div className="stat">
          <span>{data.chinaEtf.name} 快照 · {data.chinaEtf.asOf}</span>
          <b>
            连续赎回 {data.chinaEtf.consecutiveRedemptionDays} 日
          </b>
        </div>
      </div>

      <h2 style={{ fontSize: 18, fontWeight: 600 }}>主仓三条，齐了才喊入手</h2>
      <ul className="checks">
        {data.signal.checks.map((c) => (
          <li key={c.id}>
            <i className={`dot ${c.ok ? "on" : ""}`} />
            <div>{c.text}</div>
          </li>
        ))}
      </ul>

      <div className="panel">
        <h2 style={{ fontSize: 18, fontWeight: 600, marginTop: 0 }}>
          到信号那天买多少
        </h2>
        <label htmlFor="cash">可投资闲钱（人民币，不含应急金）</label>
        <input
          id="cash"
          inputMode="numeric"
          value={cash}
          onChange={(e) => setCash(e.target.value)}
        />
        {size && (
          <div className="sizes">
            黄金总仓大约 {fmt(size.low, 0)} – {fmt(size.high, 0)} 元（闲钱的 5%–15%）。
            <br />
            主仓信号当天先买一半，大约 {fmt(size.main, 0)} 元，合 {fmt(size.grams, 0)}{" "}
            克。
          </div>
        )}
      </div>

      <p className="note">
        {data.gld.source}。历史规律对照，不是投资建议。更新{" "}
        {new Date(data.fetchedAt).toLocaleString("zh-CN", { hour12: false })}。
      </p>
    </div>
  );
}
