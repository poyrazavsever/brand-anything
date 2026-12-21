import type { ReferenceCategory } from "./references";
import type { Axes, BrandSpec, Contact, ProductType } from "./spec";

export type StepKind =
  | "text"
  | "product-type"
  | "axis"
  | "logo-source"
  | "references"
  | "palette"
  | "typography"
  | "applications"
  | "contact"
  | "review"
  | "generate";

/** Steps are grouped into sections for the progress bar. */
export type StepSection = "idea" | "personality" | "visual" | "kit";

export const SECTIONS: { id: StepSection; title: string }[] = [
  { id: "idea", title: "Fikir" },
  { id: "personality", title: "Kişilik" },
  { id: "visual", title: "Görsel dil" },
  { id: "kit", title: "Kit" },
];

export type TextField = "name" | "idea" | "audience" | "competitors";

export interface StepDef {
  id: string;
  kind: StepKind;
  section: StepSection;
  title: string;
  question: string;
  /** One line under the question. */
  hint?: string;
  /** `text` steps: which brand.json field the answer goes to. */
  field?: TextField;
  multiline?: boolean;
  placeholder?: string;
  /** The step can't be skipped. */
  required?: boolean;
  /** The options explain themselves: the studio shows no question title. */
  hideQuestion?: boolean;
  /** `axis` steps: which personality axis. */
  axis?: keyof Axes;
  /** `references` steps: which library category to show. */
  category?: ReferenceCategory;
  multi?: boolean;
  /** Multi-select steps: the most options that can be picked. */
  max?: number;
}

export const PRODUCT_TYPES: { id: ProductType; label: string }[] = [
  { id: "saas", label: "SaaS / web uygulaması" },
  { id: "mobile-app", label: "Mobil uygulama" },
  { id: "physical-product", label: "Fiziksel ürün" },
  { id: "ecommerce", label: "E-ticaret" },
  { id: "service", label: "Hizmet / ajans" },
  { id: "personal-brand", label: "Kişisel marka" },
  { id: "event", label: "Etkinlik" },
  { id: "food-beverage", label: "Yeme-içme" },
  { id: "nonprofit", label: "Sivil toplum" },
];

export const AXES: { key: keyof Axes; left: string; right: string; question: string; leftHint: string; rightHint: string }[] = [
  { key: "restrainedExpressive", left: "Sade", right: "Dışavurumcu", question: "Markan sessiz mi konuşsun, yüksek sesle mi?", leftHint: "az renk, bol boşluk, sakin", rightHint: "cesur renk, güçlü şekiller, enerji" },
  { key: "geometricOrganic", left: "Geometrik", right: "Organik", question: "Şekiller cetvelle mi çizilmiş gibi olsun, elle mi?", leftHint: "net açılar, düzen, grid", rightHint: "yumuşak, akışkan, el yapımı" },
  { key: "familiarExperimental", left: "Tanıdık", right: "Deneysel", question: "İlk bakışta tanıdık mı gelsin, şaşırtsın mı?", leftHint: "güven veren, alışılmış", rightHint: "yeni, beklenmedik, cesur" },
  { key: "seriousPlayful", left: "Ciddi", right: "Oyuncu", question: "Ciddi mi duruyor, oyuncu mu?", leftHint: "profesyonel, ölçülü", rightHint: "esprili, sıcak, eğlenceli" },
  { key: "luxuryAccessible", left: "Lüks", right: "Erişilebilir", question: "Lüks mü hissettirsin, herkese açık mı?", leftHint: "seçkin, premium, az ve öz", rightHint: "samimi, ulaşılabilir, herkes için" },
];

/**
 * The question graph shared by the web wizard, the CLI and the agent skill.
 * One question per step: the studio shows exactly one input at a time.
 */
export const STEPS: StepDef[] = [
  // ── Idea ──────────────────────────────────────────────────────────
  { id: "name", kind: "text", section: "idea", field: "name", required: true, title: "Ad", question: "Markanın adı ne?", hint: "Henüz kesin değilse çalışma adı da olur.", placeholder: "ör. Pati Kahve" },
  { id: "idea", kind: "text", section: "idea", field: "idea", multiline: true, title: "Fikir", question: "Ne yapıyor, neden var?", hint: "Serbestçe anlat; ne kadar detay, o kadar iyi sonuç.", placeholder: "ör. Kedilerin de hoş karşılandığı küçük bir mahalle kahvecisi…" },
  { id: "product-type", kind: "product-type", section: "idea", hideQuestion: true, title: "Ürün tipi", question: "Ne tür bir şey bu?", hint: "Kitte hangi uygulamaların önceden işaretleneceğini belirler." },
  { id: "audience", kind: "text", section: "idea", field: "audience", title: "Hedef kitle", question: "Kimin için?", placeholder: "ör. 25-35 yaş, şehirli kahve severler" },
  { id: "competitors", kind: "text", section: "idea", field: "competitors", title: "Referans markalar", question: "Rakiplerin ya da sevdiğin markalar var mı?", hint: "İsteğe bağlı; geçebilirsin.", placeholder: "ör. Kronotrop, Petra" },
  // ── Personality: one axis per step ────────────────────────────────
  ...AXES.map(
    (a): StepDef => ({ id: `axis-${a.key}`, kind: "axis", section: "personality", hideQuestion: true, axis: a.key, title: `${a.left} ↔ ${a.right}`, question: a.question }),
  ),
  // ── Visual language ───────────────────────────────────────────────
  { id: "logo-source", kind: "logo-source", section: "visual", title: "Mevcut logo", question: "Logon hazır mı?", hint: "Logon varsa yükle: kit onun üzerine, kendi renkleriyle kurulur. Yoksa birlikte oluşturalım." },
  { id: "style", kind: "references", section: "visual", category: "style-universe", multi: true, title: "Stil evreni", question: "Hangi dünyalar sana yakın?", hint: "Markanın genel havası. Birden fazla seçebilirsin; paletler ve fontlar buna göre sıralanır." },
  { id: "palette", kind: "palette", section: "visual", title: "Palet", question: "Hangi palet markan gibi hissettiriyor?", hint: "Ürününe, kişiliğine ve stil seçimlerine göre sıraladık; ilk üçü önerimiz. Her palet senin adınla önizleniyor." },
  { id: "typography", kind: "typography", section: "visual", title: "Tipografi", question: "Adın hangi fontla en iyi duruyor?", hint: "Ürününe, kişiliğine ve stil seçimlerine göre sıraladık. Her çift bir başlık ve bir metin fontu; örnekler seçtiğin paletle." },
  { id: "logo", kind: "references", section: "visual", category: "logo-type", multi: true, max: 3, title: "Logo tipi", question: "Logon nasıl bir şey olsun?", hint: "Örnekler hayali bir marka için. Senin logon kendi adın, paletin ve fontunla üretilir. En fazla üç tip seç; her tipten aday üretilir." },
  { id: "mascot", kind: "references", section: "visual", category: "mascot", title: "Maskot", question: "Bir karakterin olsun mu?", hint: "Bir karakter markayı akılda kalıcı yapar; sticker'dan uygulama ikonuna her yerde kullanılır. İstemezsen son seçenek." },
  { id: "app-icon", kind: "references", section: "visual", category: "app-icon", multi: true, title: "Uygulama ikonu", question: "İkonun hangi stilde olsun?", hint: "Her stilden bir örnek ikon; seninki kendi paletin ve markanla üretilir. Birden fazla seçebilirsin." },
  // ── Kit ───────────────────────────────────────────────────────────
  { id: "applications", kind: "applications", section: "kit", title: "Uygulamalar", question: "Kitte neler olsun?", hint: "Ürün tipine göre önceden işaretledik." },
  { id: "contact", kind: "contact", section: "kit", title: "İletişim", question: "Kartvizitte ve antette ne yazsın?", hint: "Hepsi isteğe bağlı. Boş bıraktıkların basılı dosyalarda yer almaz." },
  { id: "review", kind: "review", section: "kit", title: "Özet", question: "Her şey hazır. Son bir kez kontrol et.", hint: "Bir cevabı değiştirmek için yanındaki Düzenle'ye bas." },
  { id: "generate", kind: "generate", section: "kit", title: "Üret", question: "Logonu seç, kitini üret.", hint: "Önce logo adayları üretilir; seçtiğin logo ile kitin tamamlanır." },
];

/**
 * Where a 0–100 axis value sits, in words: "Çok sade", "Biraz sade",
 * "Dengeli", "Biraz dışavurumcu", "Çok dışavurumcu"…
 */
export function axisLabel(key: keyof Axes, v: number): string {
  const a = AXES.find((x) => x.key === key)!;
  const lo = (w: string) => w.toLocaleLowerCase("tr");
  if (v <= 10) return `Çok ${lo(a.left)}`;
  if (v <= 30) return a.left;
  if (v <= 44) return `Biraz ${lo(a.left)}`;
  if (v < 56) return "Dengeli";
  if (v < 70) return `Biraz ${lo(a.right)}`;
  if (v < 90) return a.right;
  return `Çok ${lo(a.right)}`;
}

/** The step's question and hint for this brief: with an existing logo, the last step has nothing to pick. */
export function stepText(step: StepDef, spec: BrandSpec): { question: string; hint?: string } {
  if (step.id === "generate" && spec.existingLogo)
    return {
      question: "Kitini üret.",
      hint: spec.mascot.ids.some((id) => id !== "ms-none")
        ? "Logon hazır. Önce maskot adayları üretilir; seçtiğin maskotla kitin tamamlanır."
        : "Logon hazır: ikon, mockup'lar ve baskı dosyaları doğrudan onunla üretilir.",
    };
  return { question: step.question, hint: step.hint };
}

/** Whether the step is asked at all: an existing logo skips the logo-type question. */
export function stepVisible(step: StepDef, spec: BrandSpec): boolean {
  if (step.id === "logo") return !spec.existingLogo;
  return true;
}

/** Whether the step's answer lets the user move on. */
export function stepComplete(step: StepDef, spec: BrandSpec): boolean {
  if (!step.required) return true;
  if (step.kind === "text" && step.field) return spec[step.field].trim().length > 0;
  return true;
}

/** Fields of the contact step, in order. Labels are UI copy (Turkish). */
export const CONTACT_FIELDS: { key: keyof Contact; label: string; placeholder: string; type: string; autoComplete: string; wide?: boolean }[] = [
  { key: "person", label: "Ad soyad", placeholder: "ör. Deniz Yılmaz", type: "text", autoComplete: "name" },
  { key: "role", label: "Unvan", placeholder: "ör. Kurucu", type: "text", autoComplete: "organization-title" },
  { key: "email", label: "E-posta", placeholder: "ör. merhaba@patikahve.com", type: "email", autoComplete: "email" },
  { key: "phone", label: "Telefon", placeholder: "ör. +90 212 000 00 00", type: "tel", autoComplete: "tel" },
  { key: "web", label: "Web sitesi", placeholder: "ör. patikahve.com", type: "text", autoComplete: "url" },
  { key: "address", label: "Adres", placeholder: "ör. Moda Cad. 12, Kadıköy, İstanbul", type: "text", autoComplete: "street-address", wide: true },
];
