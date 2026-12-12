import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Recruit Mail",
  description: "用更智能的方式，触达合适的人才。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
