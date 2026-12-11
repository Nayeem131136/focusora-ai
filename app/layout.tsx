import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";

export const metadata: Metadata = {
  title: { default: "FOCUSORA AI — Your Eyes Reveal Your Focus.", template: "%s · FOCUSORA AI" },
  description: "Private, on-device attention and productivity tracking using your webcam. No uploads, no account.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#07090e" };

// Applies the saved theme before first paint.
const themeScript = `try{var s=JSON.parse(localStorage.getItem("focusora:settings")||"{}");var d=document.documentElement;d.dataset.theme=s.theme==="light"?"light":"dark";d.dataset.accent=s.accent==="purple"?"purple":"green"}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      {/* Browser extensions such as ColorZilla add attributes to body before React loads. */}
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
