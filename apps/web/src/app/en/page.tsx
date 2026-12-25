import { Landing } from "@/components/landing";

export const metadata = {
  title: "Brand Anything: idea in, brand kit out",
  description: "A brand skill for your coding agent: logo, palette, print files, product mockups and a brand book from one short brief.",
  alternates: { canonical: "/en", languages: { tr: "/", en: "/en" } },
};

export default function HomeEn() {
  return <Landing lang="en" />;
}
