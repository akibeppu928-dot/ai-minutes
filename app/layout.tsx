import type { Metadata, Viewport } from "next";
import "./globals.css";

const title = "AI議事録作成";
const description = "会議の音声から、決定事項・TODO・発言を時刻つきでまとめるツール(学習用の制作物、サンプルは架空データ)";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", locale: "ja_JP" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
