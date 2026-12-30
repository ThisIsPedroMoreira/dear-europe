import type { Metadata } from "next";
import { languages, locales, type Lang } from "@/lib/locales";
import { origin } from "@/lib/core";
import { notFound } from "next/navigation";
import "@fontsource-variable/inter";
import "@fontsource-variable/public-sans";

import "@fontsource/oooh-baby/400.css";
import "../site.css";
export const dynamicParams = false;
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: Lang }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!locales.includes(lang)) notFound();
  const t = (await import("../../locales/" + lang + ".json")).default;
  const title = "Dear Europe, " + t.question;
  return {
    metadataBase: new URL(origin),
    title,
    description: t.intro,
    icons: { icon: "/icon.svg" },
    alternates: {
      canonical: lang === "en" ? "/" : "/" + lang,
      languages: Object.fromEntries(
        locales.map((l) => [l, l === "en" ? "/" : "/" + l]),
      ),
    },
    openGraph: {
      title,
      description: t.intro,
      images: ["/share.png"],
      type: "website",
    },
  };
}
export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ lang: string }>;
  children: React.ReactNode;
}) {
  const { lang } = await params;
  if (!Object.hasOwn(languages, lang)) notFound();
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  );
}
