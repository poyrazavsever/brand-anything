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
  { id: "folder", name: "Sunum dosyası", prompt: "presentation folder", group: "stationery", size: { w: 220, h: 310, unit: "mm" }, bleed: 3, print: true },
  { id: "notepad", name: "Bloknot", prompt: "notepad", group: "stationery", size: { w: 148, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "certificate", name: "Sertifika", prompt: "certificate", group: "stationery", size: { w: 297, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "lanyard", name: "Boyun askısı", prompt: "lanyard strap", group: "stationery", size: { w: 450, h: 20, unit: "mm" }, print: true },
  { id: "envelope-c4", name: "Zarf C4", prompt: "large C4 envelope", group: "stationery", size: { w: 229, h: 324, unit: "mm" }, bleed: 3, print: true },
  { id: "spiral-notebook", name: "Spiralli defter", prompt: "spiral notebook", group: "stationery", size: { w: 148, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "sticky-notes", name: "Yapışkan not", prompt: "sticky note pad", group: "stationery", size: { w: 76, h: 76, unit: "mm" }, print: true },
  { id: "bookmark", name: "Kitap ayracı", prompt: "bookmark", group: "stationery", size: { w: 50, h: 180, unit: "mm" }, bleed: 2, print: true },
  { id: "thank-you-card", name: "Teşekkür kartı", prompt: "thank-you card", group: "stationery", size: { w: 105, h: 148, unit: "mm" }, bleed: 3, print: true },
  { id: "gift-card", name: "Hediye kartı", prompt: "plastic gift card", group: "stationery", size: { w: 86, h: 54, unit: "mm" }, bleed: 3, print: true },
  { id: "pencil", name: "Kurşun kalem", prompt: "wooden pencil", group: "stationery", size: { w: 170, h: 20, unit: "mm" }, print: true },
  { id: "marker", name: "Fosforlu kalem", prompt: "highlighter pen", group: "stationery", size: { w: 90, h: 28, unit: "mm" }, print: true },
  { id: "ruler", name: "Cetvel", prompt: "ruler", group: "stationery", size: { w: 310, h: 35, unit: "mm" }, print: true },
  { id: "email-signature", name: "E-posta imzası", prompt: "email signature", group: "digital", size: { w: 600, h: 160, unit: "px" }, defaultFor: ["service", "saas"] },
  // apparel
  { id: "tshirt", name: "Tişört", prompt: "t-shirt", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, defaultFor: ALL, print: true },
  { id: "polo", name: "Polo tişört", prompt: "polo shirt", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "long-sleeve", name: "Uzun kollu tişört", prompt: "long-sleeve t-shirt", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "tank-top", name: "Atlet", prompt: "tank top", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "sweatshirt", name: "Sweatshirt", prompt: "sweatshirt", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "hoodie", name: "Hoodie", prompt: "hoodie", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "varsity-jacket", name: "Kolej ceketi", prompt: "varsity jacket", group: "apparel", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "cap", name: "Şapka", prompt: "baseball cap", group: "apparel", size: { w: 110, h: 55, unit: "mm" }, print: true },
  { id: "bucket-hat", name: "Balıkçı şapka", prompt: "bucket hat", group: "apparel", size: { w: 100, h: 50, unit: "mm" }, print: true },
  { id: "apron", name: "Önlük", prompt: "apron", group: "apparel", size: { w: 250, h: 250, unit: "mm" }, defaultFor: ["food-beverage"], print: true },
  { id: "beanie", name: "Bere", prompt: "beanie", group: "apparel", size: { w: 90, h: 40, unit: "mm" }, print: true },
  { id: "socks", name: "Çorap", prompt: "pair of socks", group: "apparel", size: { w: 90, h: 180, unit: "mm" }, print: true },
  { id: "scarf", name: "Atkı", prompt: "knitted scarf", group: "apparel", size: { w: 250, h: 1600, unit: "mm" }, print: true },
  { id: "bandana", name: "Bandana", prompt: "bandana", group: "apparel", size: { w: 550, h: 550, unit: "mm" }, print: true },
  // merch
  { id: "mug", name: "Kupa", prompt: "mug", group: "merch", size: { w: 200, h: 85, unit: "mm" }, defaultFor: ["saas", "service"], print: true },
  { id: "espresso-cup", name: "Espresso fincanı", prompt: "espresso cup with saucer", group: "merch", size: { w: 150, h: 50, unit: "mm" }, print: true },
  { id: "enamel-mug", name: "Emaye kupa", prompt: "enamel camping mug", group: "merch", size: { w: 230, h: 70, unit: "mm" }, print: true },
  { id: "tumbler", name: "Pipetli bardak", prompt: "tumbler with a straw", group: "merch", size: { w: 250, h: 130, unit: "mm" }, print: true },
  { id: "thermos", name: "Termos", prompt: "thermos", group: "merch", size: { w: 220, h: 160, unit: "mm" }, print: true },
  { id: "water-bottle", name: "Matara", prompt: "metal water bottle", group: "merch", size: { w: 220, h: 150, unit: "mm" }, print: true },
  { id: "tote-bag", name: "Bez çanta", prompt: "canvas tote bag", group: "merch", size: { w: 300, h: 300, unit: "mm" }, defaultFor: ALL, print: true },
  { id: "paper-bag", name: "Kâğıt çanta", prompt: "paper shopping bag", group: "merch", size: { w: 320, h: 410, unit: "mm" }, defaultFor: PHYSICAL, print: true },
  { id: "backpack", name: "Sırt çantası", prompt: "backpack", group: "merch", size: { w: 200, h: 200, unit: "mm" }, print: true },
  { id: "drawstring-bag", name: "Büzgülü çanta", prompt: "drawstring bag", group: "merch", size: { w: 250, h: 300, unit: "mm" }, print: true },
  { id: "laptop-sleeve", name: "Laptop kılıfı", prompt: "laptop sleeve", group: "merch", size: { w: 260, h: 180, unit: "mm" }, print: true },
  { id: "card-holder", name: "Kartlık", prompt: "leather card holder", group: "merch", size: { w: 80, h: 55, unit: "mm" }, print: true },
  { id: "keychain", name: "Anahtarlık", prompt: "keychain", group: "merch", size: { w: 40, h: 40, unit: "mm" }, print: true },
  { id: "sticker", name: "Sticker seti", prompt: "sticker set", group: "merch", size: { w: 60, h: 60, unit: "mm" }, bleed: 2, defaultFor: DIGITAL, print: true },
  { id: "pin", name: "Rozet", prompt: "pin badge", group: "merch", size: { w: 38, h: 38, unit: "mm" }, print: true },
  { id: "pen", name: "Tükenmez kalem", prompt: "ballpoint pen", group: "merch", size: { w: 50, h: 8, unit: "mm" }, print: true },
  { id: "phone-case", name: "Telefon kılıfı", prompt: "phone case", group: "merch", size: { w: 75, h: 155, unit: "mm" }, print: true },
  { id: "earbuds-case", name: "Kulaklık kılıfı", prompt: "wireless earbuds case", group: "merch", size: { w: 60, h: 50, unit: "mm" }, print: true },
  { id: "powerbank", name: "Powerbank", prompt: "power bank", group: "merch", size: { w: 70, h: 140, unit: "mm" }, print: true },
  { id: "usb-stick", name: "USB bellek", prompt: "USB stick", group: "merch", size: { w: 50, h: 18, unit: "mm" }, print: true },
  { id: "lighter", name: "Çakmak", prompt: "lighter", group: "merch", size: { w: 50, h: 60, unit: "mm" }, print: true },
  { id: "wall-clock", name: "Duvar saati", prompt: "wall clock", group: "merch", size: { w: 300, h: 300, unit: "mm" }, print: true },
  { id: "umbrella", name: "Şemsiye", prompt: "umbrella", group: "merch", size: { w: 1000, h: 1000, unit: "mm" }, print: true },
  { id: "mousepad", name: "Mousepad", prompt: "mouse pad", group: "merch", size: { w: 240, h: 200, unit: "mm" }, bleed: 3, print: true },
  { id: "coaster", name: "Bardak altlığı", prompt: "round coaster", group: "merch", size: { w: 95, h: 95, unit: "mm" }, print: true },
  { id: "magnet", name: "Buzdolabı magneti", prompt: "fridge magnet", group: "merch", size: { w: 70, h: 50, unit: "mm" }, bleed: 2, print: true },
  { id: "cushion", name: "Kırlent", prompt: "cushion", group: "merch", size: { w: 450, h: 450, unit: "mm" }, print: true },
  { id: "towel", name: "Havlu", prompt: "towel", group: "merch", size: { w: 500, h: 1000, unit: "mm" }, print: true },
  { id: "candle", name: "Mum", prompt: "scented candle in a glass jar", group: "merch", size: { w: 180, h: 60, unit: "mm" }, print: true },
  { id: "playing-cards", name: "Oyun kartı", prompt: "playing cards", group: "merch", size: { w: 63, h: 88, unit: "mm" }, bleed: 3, print: true },
  { id: "skateboard", name: "Kaykay", prompt: "skateboard deck", group: "merch", size: { w: 200, h: 800, unit: "mm" }, print: true },
  { id: "frisbee", name: "Frizbi", prompt: "frisbee", group: "merch", size: { w: 230, h: 230, unit: "mm" }, print: true },
  { id: "yoga-mat", name: "Yoga matı", prompt: "yoga mat", group: "merch", size: { w: 610, h: 1730, unit: "mm" }, print: true },
  { id: "luggage-tag", name: "Bavul etiketi", prompt: "luggage tag", group: "merch", size: { w: 60, h: 100, unit: "mm" }, bleed: 2, print: true },
  // packaging
  { id: "box", name: "Kutu (dieline)", prompt: "product box", group: "packaging", size: { w: 252, h: 230, unit: "mm" }, defaultFor: PHYSICAL, print: true },
  { id: "label", name: "Etiket", prompt: "product label", group: "packaging", size: { w: 100, h: 60, unit: "mm" }, bleed: 2, defaultFor: PHYSICAL, print: true },
  { id: "bottle", name: "Şişe", prompt: "bottle", group: "packaging", size: { w: 200, h: 80, unit: "mm" }, bleed: 2, defaultFor: ["food-beverage"], print: true },
  { id: "coffee-cup", name: "Kahve bardağı", prompt: "takeaway coffee cup", group: "packaging", size: { w: 260, h: 95, unit: "mm" }, defaultFor: ["food-beverage"], print: true },
  { id: "pouch", name: "Poşet / doypack", prompt: "stand-up pouch", group: "packaging", size: { w: 160, h: 230, unit: "mm" }, bleed: 3, print: true },
  { id: "basket-tag", name: "Sepet / hediye etiketi", prompt: "gift tag", group: "packaging", size: { w: 50, h: 90, unit: "mm" }, bleed: 2, print: true },
  { id: "tape", name: "Koli bandı", prompt: "printed packing tape", group: "packaging", size: { w: 300, h: 50, unit: "mm" }, print: true },
  { id: "wrapping-paper", name: "Ambalaj kâğıdı", prompt: "wrapping paper", group: "packaging", size: { w: 500, h: 700, unit: "mm" }, print: true },
  { id: "can", name: "İçecek kutusu", prompt: "aluminium drink can", group: "packaging", size: { w: 210, h: 120, unit: "mm" }, print: true },
  { id: "tin", name: "Teneke kutu", prompt: "metal storage tin", group: "packaging", size: { w: 310, h: 110, unit: "mm" }, print: true },
  { id: "mailer-box", name: "Kargo kutusu", prompt: "mailer box", group: "packaging", size: { w: 300, h: 220, unit: "mm" }, print: true },
  { id: "pizza-box", name: "Pizza kutusu", prompt: "pizza box", group: "packaging", size: { w: 330, h: 330, unit: "mm" }, print: true },
  { id: "chocolate-bar", name: "Çikolata ambalajı", prompt: "chocolate bar wrapper", group: "packaging", size: { w: 90, h: 170, unit: "mm" }, bleed: 2, print: true },
  { id: "poly-mailer", name: "Kargo poşeti", prompt: "poly mailer bag", group: "packaging", size: { w: 300, h: 400, unit: "mm" }, print: true },
  { id: "napkin", name: "Peçete", prompt: "paper napkin", group: "packaging", size: { w: 165, h: 165, unit: "mm" }, print: true },
  // print
  { id: "poster-a3", name: "Afiş A3", prompt: "A3 poster", group: "print", size: { w: 297, h: 420, unit: "mm" }, bleed: 3, defaultFor: ALL, print: true },
  { id: "poster-a2", name: "Afiş A2", prompt: "A2 poster", group: "print", size: { w: 420, h: 594, unit: "mm" }, bleed: 3, defaultFor: ["event"], print: true },
  { id: "flyer", name: "El ilanı A5", prompt: "A5 flyer", group: "print", size: { w: 148, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "rollup", name: "Roll-up banner", prompt: "roll-up banner", group: "print", size: { w: 850, h: 2000, unit: "mm" }, bleed: 5, defaultFor: ["event"], print: true },
  { id: "booklet", name: "Broşür / kitapçık", prompt: "booklet", group: "print", size: { w: 148, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "book-cover", name: "Kitap kapağı", prompt: "book cover", group: "print", size: { w: 135, h: 210, unit: "mm" }, bleed: 3, print: true },
  { id: "invitation", name: "Davetiye", prompt: "invitation card", group: "print", size: { w: 148, h: 105, unit: "mm" }, bleed: 3, print: true },
  { id: "postcard", name: "Kartpostal", prompt: "postcard", group: "print", size: { w: 148, h: 105, unit: "mm" }, bleed: 3, print: true },
  { id: "ticket", name: "Bilet", prompt: "event ticket", group: "print", size: { w: 180, h: 70, unit: "mm" }, bleed: 3, print: true },
  { id: "menu", name: "Menü", prompt: "restaurant menu", group: "print", size: { w: 210, h: 297, unit: "mm" }, bleed: 3, print: true },
  { id: "placemat", name: "Amerikan servis", prompt: "paper placemat", group: "print", size: { w: 420, h: 297, unit: "mm" }, bleed: 3, print: true },
  { id: "door-hanger", name: "Kapı askısı", prompt: "door hanger", group: "print", size: { w: 90, h: 230, unit: "mm" }, bleed: 2, print: true },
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
  { id: "beach-flag", name: "Yelken bayrak", prompt: "beach flag", group: "signage", size: { w: 600, h: 2200, unit: "mm" }, print: true },
  { id: "billboard", name: "Billboard", prompt: "billboard", group: "signage", size: { w: 3000, h: 1500, unit: "mm" }, print: true },
  { id: "door-sign", name: "Kapı isimliği", prompt: "door sign", group: "signage", size: { w: 200, h: 100, unit: "mm" }, print: true },
  { id: "flag", name: "Bayrak", prompt: "flag", group: "signage", size: { w: 1500, h: 1000, unit: "mm" }, print: true },
  { id: "a-frame", name: "Kaldırım tabelası", prompt: "A-frame sidewalk sign", group: "signage", size: { w: 600, h: 900, unit: "mm" }, print: true },
  { id: "bus-stop", name: "Durak reklamı", prompt: "bus stop poster", group: "signage", size: { w: 1185, h: 1750, unit: "mm" }, print: true },
  { id: "table-tent", name: "Masa kartı", prompt: "table tent card", group: "signage", size: { w: 100, h: 150, unit: "mm" }, print: true },
  { id: "window-sticker", name: "Cam etiketi", prompt: "shop window sticker", group: "signage", size: { w: 500, h: 500, unit: "mm" }, print: true },
];

export function defaultApplications(type?: ProductType): string[] {
  if (!type) return APPLICATIONS.filter((a) => a.defaultFor?.length === ALL.length).map((a) => a.id);
  return APPLICATIONS.filter((a) => a.defaultFor?.includes(type)).map((a) => a.id);
}
