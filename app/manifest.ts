import type { MetadataRoute } from "next";
import { getCalendarConfig } from "@/lib/repository/calendar";
import { PRODUCT_NAME } from "@/lib/brand";
import { buildAppIcons } from "@/lib/branding/appIcon";

export const revalidate = 60;

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { businessSettings } = await getCalendarConfig();
  const name = businessSettings?.business_name?.trim() || PRODUCT_NAME;
  return {
    name,
    short_name: name,
    description: `Reservá tu turno en ${name}.`,
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: buildAppIcons(businessSettings?.business_logo).manifest,
  };
}
