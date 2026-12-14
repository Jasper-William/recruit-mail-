import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Link-HR",
  description: "让生命得以绽放。AI 寻访、候选人库与邮件触达。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
