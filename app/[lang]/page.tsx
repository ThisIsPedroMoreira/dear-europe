import { notFound } from "next/navigation";
import { locales, type Lang } from "@/lib/locales";
import Site from "@/components/Site";
export default async function Page({
  params,
}: {
  params: Promise<{ lang: Lang }>;
}) {
  const { lang } = await params;
  if (!locales.includes(lang)) notFound();
  return (
    <Site
      lang={lang}
      t={(await import("../../locales/" + lang + ".json")).default}
    />
  );
}
