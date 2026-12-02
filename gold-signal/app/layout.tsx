import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "黄金信号台",
  description: "按日度资金条件看黄金是否到约定入手点，并显示国内金价。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
