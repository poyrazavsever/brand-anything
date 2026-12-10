/**
 * Reference library.
 *
 * Third-party images (Collect UI, Dribbble, Behance…) are never redistributed —
 * a card only stores tags, a CSS-renderable "swatch" preview and, optionally,
 * an outbound `inspiration` link. Bundled preview images must be original work
 * generated for this repo (see /references/README.md).
 */

export type ReferenceCategory =
  | "style-universe"
  | "logo-type"
  | "mascot"
  | "app-icon"
  | "ui-style";

export interface ReferenceCard {
  id: string;
  category: ReferenceCategory;
  title: string;
  blurb: string;
  /** English description used in generation prompts (title/blurb are UI copy). */
  prompt: string;
  tags: string[];
  /** Colors used to render the in-app preview tile. */
  swatch: string[];
  /** Preview treatment the UI knows how to draw. */
  look?: "flat" | "glass" | "clay" | "line" | "pixel" | "gradient" | "mono" | "paper";
  /** Optional emoji-free glyph hint rendered as text in the preview. */
  glyph?: string;
  image?: string;
  inspiration?: string;
}

/** Ids that were renamed; old brand.json files are read with the new ones. */
export const RENAMED_IDS: Record<string, string> = {
  "ms-cat": "ms-animal",
  "ms-blob": "ms-abstract",
  "ms-robot": "ms-tech",
  "ms-ghost": "ms-fantasy",
};

export const REFERENCES: ReferenceCard[] = [
  // ── Style universes ────────────────────────────────────────────────
  { id: "su-corporate-clean", category: "style-universe", title: "Kurumsal Temiz", blurb: "Bol beyaz alan, tek vurgu rengi, net grid.", prompt: "corporate clean: generous white space, one accent color, strict grid", tags: ["restrained", "geometric", "familiar"], swatch: ["#FFFFFF", "#0F172A", "#2563EB"], look: "flat" },
  { id: "su-playful-mascot", category: "style-universe", title: "Oyuncu Maskot", blurb: "Karakter odaklı, sıcak, sticker'a dönüşebilen.", prompt: "playful mascot: character-led, warm, sticker-ready", tags: ["expressive", "organic", "playful"], swatch: ["#FFF7E8", "#1B1A17", "#FF4B3E", "#FFC93C"], look: "flat", glyph: "◕‿◕" },
  { id: "su-liquid-glass", category: "style-universe", title: "Liquid Glass", blurb: "Yarı saydam katmanlar, ışık, derinlik.", prompt: "liquid glass: translucent layers, light and depth", tags: ["expressive", "digital", "premium"], swatch: ["#12103A", "#7B5CFF", "#3FE0D0", "#EEF0FF"], look: "glass" },
  { id: "su-editorial", category: "style-universe", title: "Editoryal", blurb: "Serif başlıklar, dergi ritmi, sakin palet.", prompt: "editorial: serif headlines, magazine rhythm, calm palette", tags: ["restrained", "crafted", "premium"], swatch: ["#F6F1E7", "#1E1B16", "#9B3D2E"], look: "paper", glyph: "Aa" },
  { id: "su-neo-brutal", category: "style-universe", title: "Neo-Brutalist", blurb: "Kalın kontur, sert gölge, ham renkler.", prompt: "neo-brutalist: thick outlines, hard offset shadows, raw colors", tags: ["expressive", "geometric", "experimental"], swatch: ["#FFFDF2", "#000000", "#FFE14D", "#FF6BCB"], look: "flat" },
  { id: "su-retro", category: "style-universe", title: "Retro / Y2K", blurb: "Nostaljik tipografi, krom, piksel.", prompt: "retro Y2K: nostalgic type, chrome, pixels", tags: ["expressive", "experimental", "playful"], swatch: ["#1A1033", "#FF7AC6", "#7CF5FF", "#FFE66D"], look: "pixel" },
  { id: "su-organic-craft", category: "style-universe", title: "Organik Zanaat", blurb: "Elle çizim, doğal tonlar, kâğıt dokusu.", prompt: "organic craft: hand-drawn, natural tones, paper texture", tags: ["organic", "crafted", "warm"], swatch: ["#F3EBDD", "#3B3024", "#C46A3A", "#7A8B5A"], look: "paper" },
  { id: "su-dark-tech", category: "style-universe", title: "Karanlık Teknoloji", blurb: "Koyu zemin, neon vurgu, mono detay.", prompt: "dark tech: dark ground, neon accents, monospace details", tags: ["technical", "digital", "precise"], swatch: ["#0A0A0B", "#EDEDED", "#22D3EE", "#A3E635"], look: "mono", glyph: "</>" },
  { id: "su-gamified", category: "style-universe", title: "Gamification", blurb: "Rozetler, ilerleme, parlak ve tatlı.", prompt: "gamified: badges, progress, bright and friendly", tags: ["playful", "expressive", "digital"], swatch: ["#58CC02", "#FFFFFF", "#1CB0F6", "#FFC800"], look: "clay" },
  { id: "su-clay-3d", category: "style-universe", title: "Clay 3D", blurb: "Yumuşak hacim, tombul formlar.", prompt: "clay 3D: soft volume, chubby rounded forms", tags: ["organic", "playful", "tactile"], swatch: ["#F7E9DF", "#2B2B2B", "#F28C6A", "#8EC5FF"], look: "clay" },
  { id: "su-swiss", category: "style-universe", title: "Swiss Grid", blurb: "Sıkı tipografi, asimetrik grid, kırmızı.", prompt: "Swiss grid: tight typography, asymmetric grid, red", tags: ["restrained", "geometric", "precise"], swatch: ["#FFFFFF", "#111111", "#E30613"], look: "flat", glyph: "+" },
  { id: "su-luxury-mono", category: "style-universe", title: "Lüks Monokrom", blurb: "Siyah-beyaz, ince serif, sessiz güç.", prompt: "luxury monochrome: black and white, fine serif, quiet confidence", tags: ["restrained", "premium", "familiar"], swatch: ["#0B0B0B", "#F5F2EC", "#8C7A5B"], look: "mono", glyph: "Ⅱ" },

  // ── Logo types ─────────────────────────────────────────────────────
  { id: "lt-wordmark", category: "logo-type", title: "Wordmark", blurb: "Sadece isim, özel tipografi.", prompt: "wordmark", tags: ["typographic"], swatch: ["#F4F1EA", "#111111"], look: "flat", glyph: "name" },
  { id: "lt-lettermark", category: "logo-type", title: "Lettermark", blurb: "Baş harflerden kurulmuş monogram.", prompt: "lettermark monogram", tags: ["typographic"], swatch: ["#111111", "#F4F1EA"], look: "flat", glyph: "BA" },
  { id: "lt-combination", category: "logo-type", title: "Sembol + isim", blurb: "İşaret ve isim yan yana; en çok kullanılan düzen.", prompt: "combination mark: a symbol paired with the brand name", tags: ["symbol", "typographic"], swatch: ["#F4F1EA", "#111111", "#FF5B1F"], look: "flat", glyph: "◐ ab" },
  { id: "lt-symbol", category: "logo-type", title: "Soyut sembol", blurb: "Geometrik, soyut bir işaret.", prompt: "abstract geometric symbol", tags: ["symbol"], swatch: ["#F4F1EA", "#FF5B1F"], look: "flat", glyph: "◐" },
  { id: "lt-pictorial", category: "logo-type", title: "Resimsel ikon", blurb: "Gerçek bir nesneden sadeleştirilmiş işaret.", prompt: "pictorial mark: a simplified real-world object tied to the product", tags: ["symbol"], swatch: ["#F4F1EA", "#111111"], look: "flat", glyph: "cup" },
  { id: "lt-negative-space", category: "logo-type", title: "Negatif alan", blurb: "Boşluğun içinde saklı ikinci bir anlam.", prompt: "negative-space mark with a hidden second shape", tags: ["symbol", "clever"], swatch: ["#111111", "#F4F1EA"], look: "flat", glyph: "◑" },
  { id: "lt-monoline", category: "logo-type", title: "Tek çizgi", blurb: "Kesintisiz, eşit kalınlıkta tek bir çizgi.", prompt: "monoline mark drawn with one continuous stroke of even weight", tags: ["symbol", "minimal"], swatch: ["#F4F1EA", "#111111"], look: "line", glyph: "∿" },
  { id: "lt-signature", category: "logo-type", title: "El yazısı / imza", blurb: "Kalemle ya da fırçayla yazılmış isim.", prompt: "signature script logo", tags: ["typographic", "crafted"], swatch: ["#F6F1E7", "#1E1B16"], look: "paper", glyph: "Sig" },
  { id: "lt-mascot", category: "logo-type", title: "Maskot", blurb: "Karakter = logo.", prompt: "mascot", tags: ["character"], swatch: ["#FFF7E8", "#1B1A17"], look: "flat", glyph: "•ᴥ•" },
  { id: "lt-emblem", category: "logo-type", title: "Amblem", blurb: "Rozet/mühür çerçevesi içinde.", prompt: "emblem inside a badge or seal frame", tags: ["heritage"], swatch: ["#1E3A2F", "#E9DFC6"], look: "flat", glyph: "✦" },
  { id: "lt-app-tile", category: "logo-type", title: "App ikon karosu", blurb: "Logo doğrudan kare ikon olarak tasarlanır.", prompt: "app-icon tile", tags: ["app", "icon"], swatch: ["#111111", "#F4F1EA", "#FF5B1F"], look: "glass", glyph: "▢" },

  // ── Mascot kinds (general categories; the species/form is chosen in generation) ──
  { id: "ms-animal", category: "mascot", title: "Hayvan", blurb: "Kedi, köpek, tilki, kuş… markana uyan bir hayvan.", prompt: "animal character, species chosen to fit the brand", tags: ["animal"], swatch: ["#FFE7C2", "#1B1A17"], look: "flat", glyph: "•ᴥ•" },
  { id: "ms-human", category: "mascot", title: "İnsan karakter", blurb: "Stilize bir kişi: rehber, kahraman ya da usta.", prompt: "stylized human character: a guide, hero or maker", tags: ["human"], swatch: ["#DCEBFF", "#1B1A17"], look: "flat", glyph: "☺" },
  { id: "ms-abstract", category: "mascot", title: "Soyut form", blurb: "Biçimsiz, sevimli, her şeye dönüşebilen.", prompt: "abstract blob-like character: shapeless, cute, can morph", tags: ["abstract"], swatch: ["#7B5CFF", "#EEF0FF"], look: "glass", glyph: "• •" },
  { id: "ms-tech", category: "mascot", title: "Teknolojik", blurb: "Robot, yapay zekâ asistanı, makine.", prompt: "tech character: robot, AI assistant or friendly machine", tags: ["tech"], swatch: ["#1CB0F6", "#FFFFFF"], look: "clay", glyph: "[•_•]" },
  { id: "ms-object", category: "mascot", title: "Canlı nesne", blurb: "Ürünün kendisi karaktere dönüşür.", prompt: "living object: the product itself as a character", tags: ["product"], swatch: ["#FFC93C", "#1B1A17"], look: "flat", glyph: "◔◔" },
  { id: "ms-nature", category: "mascot", title: "Doğa öğesi", blurb: "Yaprak, çiçek, bulut, güneş… canlanan doğa.", prompt: "nature character: a plant, flower, cloud or sun come to life", tags: ["nature"], swatch: ["#E3F4E1", "#1B1A17"], look: "flat", glyph: "✿" },
  { id: "ms-fantasy", category: "mascot", title: "Fantastik yaratık", blurb: "Hayalet, ejderha, canavar; hayal ürünü.", prompt: "fantasy creature: ghost, dragon or friendly monster", tags: ["fantasy"], swatch: ["#1A1033", "#FFD6F5"], look: "glass", glyph: "◡◡" },
  { id: "ms-pixel", category: "mascot", title: "Piksel / retro", blurb: "8-bit, oyunsu, nostaljik.", prompt: "pixel-art character: 8-bit, game-like", tags: ["retro"], swatch: ["#FF2D87", "#FFFFFF"], look: "pixel", glyph: "▚▞" },
  { id: "ms-none", category: "mascot", title: "Maskot istemiyorum", blurb: "Sadece logo ve sistem.", prompt: "none", tags: [], swatch: ["#E9E5DC", "#6B6B6B"], look: "flat", glyph: "—" },

  // ── App icon styles ────────────────────────────────────────────────
  { id: "ai-flat", category: "app-icon", title: "Flat", blurb: "Düz renk, net siluet.", prompt: "flat: solid colors, crisp silhouette", tags: [], swatch: ["#FF5B1F", "#111111"], look: "flat" },
  { id: "ai-glossy", category: "app-icon", title: "Glossy / Glass", blurb: "Parlak yüzey, iç ışık.", prompt: "glossy glass: shiny surface, inner light", tags: [], swatch: ["#3B82F6", "#E0F2FE"], look: "glass" },
  { id: "ai-clay", category: "app-icon", title: "Clay 3D", blurb: "Yumuşak hacimli objeler.", prompt: "clay 3D: soft volumetric objects", tags: [], swatch: ["#F28C6A", "#FDF2EC"], look: "clay" },
  { id: "ai-gradient", category: "app-icon", title: "Gradient", blurb: "Canlı geçişler.", prompt: "gradient: vivid color transitions", tags: [], swatch: ["#FF6FB5", "#7B5CFF"], look: "gradient" },
  { id: "ai-line", category: "app-icon", title: "Line art", blurb: "Kalın monoline çizim.", prompt: "line art: bold monoline drawing", tags: [], swatch: ["#F4F1EA", "#111111"], look: "line" },
  { id: "ai-pixel", category: "app-icon", title: "Pixel", blurb: "Retro bitmap.", prompt: "pixel: retro bitmap", tags: [], swatch: ["#FF2D87", "#FFFFFF"], look: "pixel" },
  { id: "ai-paper", category: "app-icon", title: "Kâğıt / sticker", blurb: "Kesik kenar, kıvrık köşe.", prompt: "paper sticker: die-cut edge, curled corner", tags: [], swatch: ["#F4F1EA", "#FF5B1F"], look: "paper" },

  // ── UI styles ──────────────────────────────────────────────────────
  { id: "ui-minimal", category: "ui-style", title: "Minimal", blurb: "Sessiz yüzeyler, ince çizgiler.", prompt: "minimal: quiet surfaces, thin lines", tags: [], swatch: ["#FFFFFF", "#111111", "#E5E5E5"], look: "flat" },
  { id: "ui-glassy", category: "ui-style", title: "Glassy", blurb: "Bulanık arka plan, saydam kartlar.", prompt: "glassy: blurred backdrop, translucent cards", tags: [], swatch: ["#12103A", "#7B5CFF", "#EEF0FF"], look: "glass" },
  { id: "ui-gamified", category: "ui-style", title: "Gamified", blurb: "Kalın 3D butonlar, rozetler, XP.", prompt: "gamified: chunky 3D buttons, badges, XP", tags: [], swatch: ["#58CC02", "#FFFFFF", "#FFC800"], look: "clay" },
  { id: "ui-neo-brutal", category: "ui-style", title: "Neo-brutal", blurb: "Siyah kontur, sert gölge.", prompt: "neo-brutal: black outlines, hard shadows", tags: [], swatch: ["#FFFDF2", "#000000", "#FFE14D"], look: "flat" },
  { id: "ui-skeuo", category: "ui-style", title: "Soft skeuo", blurb: "Gerçek malzeme hissi, yumuşak gölge.", prompt: "soft skeuomorphic: real material feel, soft shadows", tags: [], swatch: ["#EDE7DF", "#2B2B2B", "#C8B8A6"], look: "clay" },
  { id: "ui-dark-pro", category: "ui-style", title: "Dark pro", blurb: "Yoğun veri, koyu tema, mono.", prompt: "dark pro: dense data, dark theme, monospace", tags: [], swatch: ["#0A0A0B", "#EDEDED", "#22D3EE"], look: "mono" },
];

export function referencesFor(category: ReferenceCategory): ReferenceCard[] {
  return REFERENCES.filter((r) => r.category === category);
}
