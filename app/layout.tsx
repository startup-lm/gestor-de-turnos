import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import "@/styles/globals.css";
import ClientProviders from "@/components/providers/ClientProviders";
import { getCalendarConfig } from "@/lib/repository/calendar";
import { PRODUCT_NAME } from "@/lib/brand";
import { buildAppIcons } from "@/lib/branding/appIcon";

export const revalidate = 60;

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
});

export async function generateMetadata(): Promise<Metadata> {
  const { businessSettings } = await getCalendarConfig();
  const name = businessSettings?.business_name?.trim() || PRODUCT_NAME;
  const { icon, apple } = buildAppIcons(businessSettings?.business_logo);
  return {
    title: name,
    description: "Sistema de gestión y reserva de turnos",
    icons: { icon, apple },
  };
}

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const initialConfig = await getCalendarConfig();

  return (
    <html lang="es" className={`${inter.variable} ${montserrat.variable}`}>
      <body className="flex flex-col min-h-screen">
        <ClientProviders initialConfig={initialConfig}>{children}</ClientProviders>
      </body>
    </html>
  );
}