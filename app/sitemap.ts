import { locales } from "@/lib/locales";
import { origin } from "@/lib/core";
export default function sitemap() {
  return locales.map((lang) => ({
    url: origin + "/" + (lang === "en" ? "" : lang),
  }));
}
