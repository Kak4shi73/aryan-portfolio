import localFont from "next/font/local";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./globals.css";
import { site } from "../content/site";
const display = localFont({
  src: [
    {
      path: "../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2",
      style: "normal",
      weight: "100 900",
    },
    {
      path: "../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2",
      style: "italic",
      weight: "100 900",
    },
  ],
  variable: "--display",
  adjustFontFallback: "Times New Roman",
});
const text = localFont({
  src: "../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2",
  weight: "200 800",
  variable: "--text",
});
export const metadata = {
  title: site.title,
  description: site.intro + " " + site.emphasis,
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={[display.variable, text.variable].join(" ")}>
        {children}
      </body>
    </html>
  );
}
