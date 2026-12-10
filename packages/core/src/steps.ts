import type { ReferenceCategory } from "./references";

export type StepKind = "brief" | "axes" | "references" | "palette" | "typography" | "applications" | "review" | "generate";

export interface StepDef {
  id: string;
  kind: StepKind;
  title: string;
  question: string;
  /** For `references` steps: which library category to show. */
  category?: ReferenceCategory;
  multi?: boolean;
}

/** The question graph shared by the web wizard, the CLI and the agent skill. */
export const STEPS: StepDef[] = [
  { id: "brief", kind: "brief", title: "Fikir", question: "Ne yapıyorsun? Markanı bize anlat." },
  { id: "axes", kind: "axes", title: "Kişilik", question: "Markan bu eksenlerde nerede duruyor?" },
  { id: "style", kind: "references", category: "style-universe", multi: true, title: "Stil evreni", question: "Hangi dünyalar sana yakın? Birden fazla seçebilirsin." },
  { id: "palette", kind: "palette", title: "Palet", question: "Bu paletlerden hangisi markan gibi hissettiriyor?" },
  { id: "typography", kind: "typography", title: "Tipografi", question: "Adın hangi fontla en iyi duruyor?" },
  { id: "logo", kind: "references", category: "logo-type", multi: true, title: "Logo tipi", question: "Logon nasıl bir şey olsun?" },
  { id: "mascot", kind: "references", category: "mascot", title: "Maskot", question: "Bir karakterin olsun mu? Olacaksa hangi arketip?" },
  { id: "app-icon", kind: "references", category: "app-icon", multi: true, title: "Uygulama ikonu", question: "İkonun hangi stilde olsun?" },
  { id: "ui", kind: "references", category: "ui-style", multi: true, title: "UI stili", question: "Arayüzün hangi hissi versin?" },
  { id: "applications", kind: "applications", title: "Uygulamalar", question: "Kitte neler olsun? Ürün tipine göre önceden işaretledik." },
  { id: "review", kind: "review", title: "Özet", question: "Her şey hazır. Son bir kez kontrol et." },
  { id: "generate", kind: "generate", title: "Üret", question: "Logonu seç, kitini üret." },
];

export const AXES: { key: string; left: string; right: string }[] = [
  { key: "restrainedExpressive", left: "Sade", right: "Dışavurumcu" },
  { key: "geometricOrganic", left: "Geometrik", right: "Organik" },
  { key: "familiarExperimental", left: "Tanıdık", right: "Deneysel" },
  { key: "seriousPlayful", left: "Ciddi", right: "Oyuncu" },
  { key: "luxuryAccessible", left: "Lüks", right: "Erişilebilir" },
];
