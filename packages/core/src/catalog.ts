import type { ProductType } from "./spec";

export type ApplicationGroup =
  | "stationery"
  | "apparel"
  | "merch"
  | "packaging"
  | "print"
  | "digital"
  | "signage"
  | "presentation";

export interface Application {
  id: string;
  name: string;
  /** English noun used in generation prompts. */
  prompt: string;
  group: ApplicationGroup;
  /** Trim size in millimetres (print) or pixels (digital). */
  size?: { w: number; h: number; unit: "mm" | "px" };
  /** Bleed in mm for print items. */
  bleed?: number;
  /** Product types that get this item pre-selected. */
  defaultFor?: ProductType[];
  /** Has a print template (packages/renderers): print files, and a mockup made from them. */
  print?: true;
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
  presentation: "Sunum",
};

export const APPLICATIONS: Application[] = [
  // presentation: a bento board of the whole identity, and a 3D render of it
  { id: "showcase-3d", name: "3D sunum grid'i", prompt: "3D brand showcase grid", group: "presentation", size: { w: 320, h: 240, unit: "mm" }, defaultFor: ALL, print: true },
  // stationery
  { id: "business-card", name: "Kartvizit", prompt: "business card", group: "stationery", size: { w: 85, h: 55, unit: "mm" }, bleed: 3, defaultFor: ALL, print: true },
  { id: "letterhead", name: "Antetli kâğıt A4", prompt: "A4 letterhead", group: "stationery", size: { w: 210, h: 297, unit: "mm" }, bleed: 3, defaultFor: ["service", "nonprofit"], print: true },
  { id: "envelope-dl", name: "Zarf DL", prompt: "DL envelope", group: "stationery", size: { w: 220, h: 110, unit: "mm" }, bleed: 3, print: true },
  { id: "notebook", name: "Not defteri", prompt: "notebook", group: "stationery", size: { w: 148, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "id-badge", name: "Yaka kartı + askı", prompt: "ID badge with lanyard", group: "stationery", size: { w: 54, h: 86, unit: "mm" }, bleed: 2, defaultFor: ["event"], print: true },
  { id: "stamp", name: "Kaşe", prompt: "rubber stamp", group: "stationery", size: { w: 40, h: 40, unit: "mm" }, print: true },
  { id: "email-signature", name: "E-posta imzası", prompt: "email signature", group: "digital", size: { w: 600, h: 160, unit: "px" }, defaultFor: ["service", "saas"] },
  // apparel
  { id: "tshirt", name: "Tişört", prompt: "t-shirt", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, defaultFor: ALL, print: true },
  { id: "sweatshirt", name: "Sweatshirt", prompt: "sweatshirt", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "hoodie", name: "Hoodie", prompt: "hoodie", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "cap", name: "Şapka", prompt: "baseball cap", group: "apparel", size: { w: 110, h: 55, unit: "mm" }, print: true },
  { id: "apron", name: "Önlük", prompt: "apron", group: "apparel", size: { w: 250, h: 250, unit: "mm" }, defaultFor: ["food-beverage"], print: true },
  // merch
  { id: "mug", name: "Kupa", prompt: "mug", group: "merch", size: { w: 200, h: 85, unit: "mm" }, defaultFor: ["saas", "service"], print: true },
  { id: "thermos", name: "Termos", prompt: "thermos", group: "merch", size: { w: 220, h: 160, unit: "mm" }, print: true },
  { id: "tote-bag", name: "Bez çanta", prompt: "canvas tote bag", group: "merch", size: { w: 300, h: 300, unit: "mm" }, defaultFor: ALL, print: true },
  { id: "paper-bag", name: "Kâğıt çanta", prompt: "paper shopping bag", group: "merch", size: { w: 320, h: 410, unit: "mm" }, defaultFor: PHYSICAL, print: true },
  { id: "keychain", name: "Anahtarlık", prompt: "keychain", group: "merch", size: { w: 40, h: 40, unit: "mm" }, print: true },
  { id: "sticker", name: "Sticker seti", prompt: "sticker set", group: "merch", size: { w: 60, h: 60, unit: "mm" }, bleed: 2, defaultFor: DIGITAL, print: true },
  { id: "pin", name: "Rozet", prompt: "pin badge", group: "merch", size: { w: 38, h: 38, unit: "mm" }, print: true },
  { id: "pen", name: "Kalem", prompt: "pen", group: "merch", size: { w: 50, h: 8, unit: "mm" }, print: true },
  { id: "phone-case", name: "Telefon kılıfı", prompt: "phone case", group: "merch", size: { w: 75, h: 155, unit: "mm" }, print: true },
  { id: "wall-clock", name: "Duvar saati", prompt: "wall clock", group: "merch", size: { w: 300, h: 300, unit: "mm" }, print: true },
  // packaging
  { id: "box", name: "Kutu (dieline)", prompt: "product box", group: "packaging", size: { w: 252, h: 230, unit: "mm" }, defaultFor: PHYSICAL, print: true },
  { id: "label", name: "Etiket", prompt: "product label", group: "packaging", size: { w: 100, h: 60, unit: "mm" }, bleed: 2, defaultFor: PHYSICAL, print: true },
  { id: "bottle", name: "Şişe", prompt: "bottle", group: "packaging", size: { w: 200, h: 80, unit: "mm" }, bleed: 2, defaultFor: ["food-beverage"], print: true },
  { id: "coffee-cup", name: "Kahve bardağı", prompt: "takeaway coffee cup", group: "packaging", size: { w: 260, h: 95, unit: "mm" }, defaultFor: ["food-beverage"], print: true },
  { id: "pouch", name: "Poşet / doypack", prompt: "stand-up pouch", group: "packaging", size: { w: 160, h: 230, unit: "mm" }, bleed: 3, print: true },
  { id: "basket-tag", name: "Sepet / hediye etiketi", prompt: "gift tag", group: "packaging", size: { w: 50, h: 90, unit: "mm" }, bleed: 2, print: true },
  // print
  { id: "poster-a3", name: "Afiş A3", prompt: "A3 poster", group: "print", size: { w: 297, h: 420, unit: "mm" }, bleed: 3, defaultFor: ALL, print: true },
  { id: "poster-a2", name: "Afiş A2", prompt: "A2 poster", group: "print", size: { w: 420, h: 594, unit: "mm" }, bleed: 3, defaultFor: ["event"], print: true },
  { id: "flyer", name: "El ilanı A5", prompt: "A5 flyer", group: "print", size: { w: 148, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "rollup", name: "Roll-up banner", prompt: "roll-up banner", group: "print", size: { w: 850, h: 2000, unit: "mm" }, bleed: 5, defaultFor: ["event"], print: true },
  { id: "booklet", name: "Broşür / kitapçık", prompt: "booklet", group: "print", size: { w: 148, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "book-cover", name: "Kitap kapağı", prompt: "book cover", group: "print", size: { w: 135, h: 210, unit: "mm" }, bleed: 3, print: true },
  // digital
  { id: "app-icon-set", name: "Uygulama ikon seti", prompt: "app icon set", group: "digital", size: { w: 1024, h: 1024, unit: "px" }, defaultFor: ["mobile-app", "saas"] },
  { id: "favicon", name: "Favicon", prompt: "favicon", group: "digital", size: { w: 512, h: 512, unit: "px" }, defaultFor: ALL },
  { id: "og-image", name: "OG görseli", prompt: "OG image", group: "digital", size: { w: 1200, h: 630, unit: "px" }, defaultFor: DIGITAL },
  { id: "social-post", name: "Sosyal medya şablonları", prompt: "social media post", group: "digital", size: { w: 1080, h: 1350, unit: "px" }, defaultFor: ALL },
  { id: "social-story", name: "Story şablonu", prompt: "social story", group: "digital", size: { w: 1080, h: 1920, unit: "px" } },
  { id: "slide-deck", name: "Sunum şablonu", prompt: "slide deck", group: "digital", size: { w: 1920, h: 1080, unit: "px" }, defaultFor: ["saas", "service"] },
  { id: "ui-kit", name: "UI kit (tokens + komponentler)", prompt: "UI kit", group: "digital", defaultFor: ["saas", "mobile-app"] },
  // signage
  { id: "storefront", name: "Cephe tabelası", prompt: "storefront sign", group: "signage", size: { w: 3000, h: 600, unit: "mm" }, defaultFor: ["food-beverage"], print: true },
  { id: "wayfinding", name: "İç mekân yönlendirme", prompt: "indoor wayfinding signage", group: "signage", size: { w: 400, h: 600, unit: "mm" }, print: true },
  { id: "vehicle", name: "Araç giydirme", prompt: "vehicle wrap", group: "signage", size: { w: 2400, h: 900, unit: "mm" }, print: true },
];

export function defaultApplications(type?: ProductType): string[] {
  if (!type) return APPLICATIONS.filter((a) => a.defaultFor?.length === ALL.length).map((a) => a.id);
  return APPLICATIONS.filter((a) => a.defaultFor?.includes(type)).map((a) => a.id);
}
