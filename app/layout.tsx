import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { UserProvider } from "@/src/store/UserContext";
import { MeshBackground } from "@/src/features/auth/components/MeshBackground";
import { HistoryTransition } from "@/src/components/atoms/HistoryTransition";
import { SystemBarsBlur } from "@/src/components/atoms/SystemBarsBlur";
import { THEME_SCRIPT } from "@/src/features/auth/services/themeScript";
import { SERVICE_URL } from "@/src/features/legal/legalConfig";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_NAME } from "@/src/features/seo/pageMetadata";

const geistSans = Geist({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SERVICE_URL),
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: SITE_NAME,
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Cesta++",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#2d7a44",
  // Draw under the system bars; without it Capacitor leaves two empty strips there.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The script below adds the theme class before React starts.
    <html lang="es" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body
        className={`${geistSans.className} relative min-h-screen w-full overflow-x-clip bg-background text-foreground selection:bg-secondary/30 selection:text-secondary-foreground`}
      >
        <MeshBackground />
        <UserProvider>
          <div className="relative z-10 w-full overflow-x-clip pt-(--safe-top) pr-(--safe-right) pb-(--safe-bottom) pl-(--safe-left)">
            {children}
            <SystemBarsBlur />
            <HistoryTransition />
          </div>
        </UserProvider>
      </body>
    </html>
  );
}
