import { Landing } from "@/components/landing";

export const metadata = { alternates: { languages: { tr: "/", en: "/en" } } };

export default function Home() {
  return <Landing lang="tr" />;
}
