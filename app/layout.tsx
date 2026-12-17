import type { Metadata } from "next";
import "@/styles/tokens.css";
import "@/styles/components.css";
import "@/styles/pictures.css";

export const metadata: Metadata = {
  title: { default: "Family Photo Archive", template: "%s | Family Photo Archive" },
  description: "The Persaud and Khan family archive: photos, albums, stories and the family tree.",
};

const root: React.CSSProperties = {
  minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: "var(--surface)", color: "var(--ink)",
  fontFamily: "var(--font-sans)", fontSize: 15, lineHeight: "24px", fontWeight: 300,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Devanagari:wght@300;400;500;600;700&family=Anek+Latin:wght@300;400;500;600;700&family=Unbounded:wght@700;800;900&display=swap" />
      </head>
      <body>
        <div data-theme="light" className="fpa-view fpa-pat fpa-pat--waters" style={root}>{children}</div>
      </body>
    </html>
  );
}
