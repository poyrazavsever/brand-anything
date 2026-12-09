import type { ProductType } from "./spec";

export type ApplicationGroup =
  | "stationery"
  | "apparel"
  | "merch"
  | "packaging"
  | "print"
  | "digital"
  | "signage";

export interface Application {
  id: string;
  name: string;
  group: ApplicationGroup;
  /** Trim size in millimetres (print) or pixels (digital). */
  size?: { w: number; h: number; unit: "mm" | "px" };
  /** Bleed in mm for print items. */
  bleed?: number;
  /** Product types that get this item pre-selected. */
  defaultFor?: ProductType[];
}

const ALL: ProductType[] = [
  "saas", "mobile-app", "physical-product", "ecommerce", "service",
  "personal-brand", "event", "food-beverage", "nonprofit",
];
const DIGITAL: ProductType[] = ["saas", "mobile-app", "ecommerce", "personal-brand"];
const PHYSICAL: ProductType[] = ["physical-product", "ecommerce", "food-beverage"];

export const GROUP_LABELS: Record<ApplicationGroup, string> = {
  stationery: "Kırtasiye",
  apparel: "Giyim",
  merch: "Merch",
  packaging: "Ambalaj",
  print: "Basılı",
  digital: "Dijital",
  signage: "Yönlendirme",
};

export const APPLICATIONS: Application[] = [
  // stationery
  { id: "business-card", name: "Kartvizit", group: "stationery", size: { w: 85, h: 55, unit: "mm" }, bleed: 3, defaultFor: ALL },
  { id: "letterhead", name: "Antetli kâğıt A4", group: "stationery", size: { w: 210, h: 297, unit: "mm" }, bleed: 3, defaultFor: ["service", "nonprofit"] },
  { id: "envelope-dl", name: "Zarf DL", group: "stationery", size: { w: 220, h: 110, unit: "mm" }, bleed: 3 },
  { id: "notebook", name: "Not defteri", group: "stationery", size: { w: 148, h: 210, unit: "mm" }, bleed: 3 },
  { id: "id-badge", name: "Yaka kartı + askı", group: "stationery", size: { w: 54, h: 86, unit: "mm" }, bleed: 2, defaultFor: ["event"] },
  { id: "stamp", name: "Kaşe", group: "stationery", size: { w: 40, h: 40, unit: "mm" } },
  { id: "email-signature", name: "E-posta imzası", group: "stationery", size: { w: 600, h: 160, unit: "px" }, defaultFor: ["service", "saas"] },
  // apparel
  { id: "tshirt", name: "Tişört", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, defaultFor: ALL },
  { id: "sweatshirt", name: "Sweatshirt", group: "apparel", size: { w: 300, h: 400, unit: "mm" } },
  { id: "hoodie", name: "Hoodie", group: "apparel", size: { w: 300, h: 400, unit: "mm" } },
  { id: "cap", name: "Şapka", group: "apparel", size: { w: 110, h: 55, unit: "mm" } },
  { id: "apron", name: "Önlük", group: "apparel", size: { w: 250, h: 250, unit: "mm" }, defaultFor: ["food-beverage"] },
  // merch
  { id: "mug", name: "Kupa", group: "merch", size: { w: 200, h: 85, unit: "mm" }, defaultFor: ["saas", "service"] },
  { id: "thermos", name: "Termos", group: "merch", size: { w: 220, h: 160, unit: "mm" } },
  { id: "tote-bag", name: "Bez çanta", group: "merch", size: { w: 300, h: 300, unit: "mm" }, defaultFor: ALL },
  { id: "paper-bag", name: "Kâğıt çanta", group: "merch", size: { w: 320, h: 410, unit: "mm" }, defaultFor: PHYSICAL },
  { id: "keychain", name: "Anahtarlık", group: "merch", size: { w: 40, h: 40, unit: "mm" } },
  { id: "sticker", name: "Sticker seti", group: "merch", size: { w: 60, h: 60, unit: "mm" }, bleed: 2, defaultFor: DIGITAL },
  { id: "pin", name: "Rozet", group: "merch", size: { w: 38, h: 38, unit: "mm" } },
  { id: "pen", name: "Kalem", group: "merch", size: { w: 50, h: 8, unit: "mm" } },
  { id: "phone-case", name: "Telefon kılıfı", group: "merch", size: { w: 75, h: 155, unit: "mm" } },
  { id: "wall-clock", name: "Duvar saati", group: "merch", size: { w: 300, h: 300, unit: "mm" } },
  // packaging
  { id: "box", name: "Kutu (dieline)", group: "packaging", defaultFor: PHYSICAL },
  { id: "label", name: "Etiket", group: "packaging", size: { w: 100, h: 60, unit: "mm" }, bleed: 2, defaultFor: PHYSICAL },
  { id: "bottle", name: "Şişe", group: "packaging", size: { w: 200, h: 80, unit: "mm" }, bleed: 2, defaultFor: ["food-beverage"] },
  { id: "coffee-cup", name: "Kahve bardağı", group: "packaging", size: { w: 260, h: 95, unit: "mm" }, defaultFor: ["food-beverage"] },
  { id: "pouch", name: "Poşet / doypack", group: "packaging", size: { w: 160, h: 230, unit: "mm" }, bleed: 3 },
  { id: "basket-tag", name: "Sepet / hediye etiketi", group: "packaging", size: { w: 50, h: 90, unit: "mm" }, bleed: 2 },
  // print
  { id: "poster-a3", name: "Afiş A3", group: "print", size: { w: 297, h: 420, unit: "mm" }, bleed: 3, defaultFor: ALL },
  { id: "poster-a2", name: "Afiş A2", group: "print", size: { w: 420, h: 594, unit: "mm" }, bleed: 3, defaultFor: ["event"] },
  { id: "flyer", name: "El ilanı A5", group: "print", size: { w: 148, h: 210, unit: "mm" }, bleed: 3 },
  { id: "rollup", name: "Roll-up banner", group: "print", size: { w: 850, h: 2000, unit: "mm" }, bleed: 5, defaultFor: ["event"] },
  { id: "booklet", name: "Broşür / kitapçık", group: "print", size: { w: 148, h: 210, unit: "mm" }, bleed: 3 },
  { id: "book-cover", name: "Kitap kapağı", group: "print", size: { w: 135, h: 210, unit: "mm" }, bleed: 3 },
  // digital
  { id: "landing-page", name: "Landing page", group: "digital", defaultFor: ALL },
  { id: "app-icon-set", name: "Uygulama ikon seti", group: "digital", size: { w: 1024, h: 1024, unit: "px" }, defaultFor: ["mobile-app", "saas"] },
  { id: "favicon", name: "Favicon", group: "digital", size: { w: 512, h: 512, unit: "px" }, defaultFor: ALL },
  { id: "og-image", name: "OG görseli", group: "digital", size: { w: 1200, h: 630, unit: "px" }, defaultFor: DIGITAL },
  { id: "social-post", name: "Sosyal medya şablonları", group: "digital", size: { w: 1080, h: 1350, unit: "px" }, defaultFor: ALL },
  { id: "social-story", name: "Story şablonu", group: "digital", size: { w: 1080, h: 1920, unit: "px" } },
  { id: "slide-deck", name: "Sunum şablonu", group: "digital", size: { w: 1920, h: 1080, unit: "px" }, defaultFor: ["saas", "service"] },
  { id: "ui-kit", name: "UI kit (tokens + komponentler)", group: "digital", defaultFor: ["saas", "mobile-app"] },
  // signage
  { id: "storefront", name: "Cephe tabelası", group: "signage", defaultFor: ["food-beverage"] },
  { id: "wayfinding", name: "İç mekân yönlendirme", group: "signage" },
  { id: "vehicle", name: "Araç giydirme", group: "signage" },
];

export function defaultApplications(type?: ProductType): string[] {
  if (!type) return APPLICATIONS.filter((a) => a.defaultFor?.length === ALL.length).map((a) => a.id);
  return APPLICATIONS.filter((a) => a.defaultFor?.includes(type)).map((a) => a.id);
}
