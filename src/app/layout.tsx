import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/chakra-petch/latin-400.css";
import "@fontsource/chakra-petch/latin-500.css";
import "@fontsource/chakra-petch/latin-600.css";
import "@fontsource/chakra-petch/latin-700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Warfull, le launcher", template: "%s | Warfull" },
  description: "Télécharge le launcher Warfull pour Windows, Linux ou macOS et connecte-toi avec ton compte.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
