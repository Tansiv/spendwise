import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { ThemeProvider } from "./components/theme-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "SpendWise — Personal Finance Intelligence",
  description: "Modern personal finance & transaction management dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                let theme = localStorage.getItem("spendwise-theme");
                let targetTheme = "dark";
                if (theme === "light" || theme === "dark") {
                  targetTheme = theme;
                } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
                  targetTheme = "dark";
                } else {
                  targetTheme = "light";
                }
                document.documentElement.classList.add(targetTheme);
                document.documentElement.setAttribute("data-theme", targetTheme);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body>
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
        >
          <ThemeProvider>
            {children}
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}

