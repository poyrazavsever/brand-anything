import { Landing } from "@/components/landing";

export const metadata = { alternates: { canonical: "/", languages: { tr: "/", en: "/en" } } };

export default function Home() {
  return <Landing lang="tr" />;
}
