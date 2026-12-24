import type { Metadata, Viewport } from "next";
import "@/styles/tokens.css";
import "@/styles/components.css";
import "@/styles/pictures.css";
import "@/styles/app.css";
import { ArchiveProvider } from "@/components/archive/ArchiveProvider";
import { THEME_SCRIPT, UiProvider } from "@/components/ui/Feedback";

export const metadata: Metadata = {
  title: { default: "Family Photo Archive", template: "%s | Family Photo Archive" },
  description: "The Persaud and Mohammad family archive: photos, albums, stories and the family tree.",
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fffce8" }, { media: "(prefers-color-scheme: dark)", color: "#0d0c08" }],
};

const root: React.CSSProperties = {
  minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: "var(--surface)", color: "var(--ink)",
  fontFamily: "var(--font-sans)", fontSize: 15, lineHeight: "24px", fontWeight: 300,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme on <html> before React starts, so the attribute may differ from the server's.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Devanagari:wght@300;400;500;600;700&family=Anek+Latin:wght@300;400;500;600;700&family=Unbounded:wght@700;800;900&display=swap" />
      </head>
      <body>
        <div className="fpa-view fpa-pat fpa-pat--waters" style={root}>
          <a className="fpa-skip" href="#main">Skip to the content</a>
          <UiProvider>
            <ArchiveProvider>{children}</ArchiveProvider>
          </UiProvider>
        </div>
      </body>
    </html>
  );
}
