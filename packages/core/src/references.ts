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
  { id: "su-japandi", category: "style-universe", title: "Japandi", blurb: "Sade ahşap, kırık beyaz, sakin denge.", prompt: "japandi: pared-back wood tones, off-white, calm balance", tags: ["restrained", "organic", "crafted"], swatch: ["#F2EEE6", "#2E2A25", "#A58B6F", "#6E7B6B"], look: "paper" },
  { id: "su-memphis", category: "style-universe", title: "Memphis", blurb: "Zikzak, noktalar, cesur 80'ler renkleri.", prompt: "Memphis design: zigzags, dots, bold eighties colors", tags: ["expressive", "playful", "geometric"], swatch: ["#FFF6E9", "#111111", "#FF5DA2", "#2EC4B6", "#FFD23F"], look: "flat" },
  { id: "su-bauhaus", category: "style-universe", title: "Bauhaus", blurb: "Daire, kare, üçgen; ana renkler.", prompt: "Bauhaus: circle, square and triangle in primary colors", tags: ["geometric", "precise", "familiar"], swatch: ["#F1E9DA", "#1A1A1A", "#D7263D", "#1B4DB1", "#F4B400"], look: "flat" },
  { id: "su-art-deco", category: "style-universe", title: "Art Deco", blurb: "Altın çizgiler, simetri, zarafet.", prompt: "art deco: gold linework, symmetry, glamour", tags: ["premium", "geometric", "crafted"], swatch: ["#0F1B2D", "#E8D9B5", "#C9A227"], look: "line" },
  { id: "su-scandi", category: "style-universe", title: "İskandinav", blurb: "Açık tonlar, yumuşak geometri, sıcak sadelik.", prompt: "Scandinavian: light tones, soft geometry, warm simplicity", tags: ["restrained", "warm", "familiar"], swatch: ["#FAF7F2", "#2B2B2B", "#E8B4A0", "#9DB5B2"], look: "flat" },
  { id: "su-vaporwave", category: "style-universe", title: "Vaporwave", blurb: "Pembe-mor gradyan, ızgara, gün batımı.", prompt: "vaporwave: pink to purple gradients, grid floor, sunset", tags: ["experimental", "expressive", "digital"], swatch: ["#1B0B3A", "#FF71CE", "#01CDFE", "#B967FF"], look: "gradient" },
  { id: "su-cyberpunk", category: "style-universe", title: "Cyberpunk", blurb: "Neon, glitch, gece şehri.", prompt: "cyberpunk: neon, glitch, night city", tags: ["technical", "experimental", "expressive"], swatch: ["#07070F", "#F7F052", "#FF2A6D", "#05D9E8"], look: "mono" },
  { id: "su-botanical", category: "style-universe", title: "Botanik", blurb: "Yapraklar, illüstrasyon, yeşil tonlar.", prompt: "botanical: leaves, illustration, layered greens", tags: ["organic", "crafted", "warm"], swatch: ["#F4F1E8", "#1F3326", "#4F7942", "#D9A441"], look: "paper" },
  { id: "su-kawaii", category: "style-universe", title: "Kawaii", blurb: "Pastel, yuvarlak yüzler, tatlılık.", prompt: "kawaii: pastels, round faces, sweetness", tags: ["playful", "organic", "expressive"], swatch: ["#FFF3F8", "#3A2E39", "#FFB5D8", "#B5E4FF"], look: "clay", glyph: "◕ᴗ◕" },
  { id: "su-sport", category: "style-universe", title: "Spor / Enerji", blurb: "Eğik tipografi, hız çizgileri, yüksek kontrast.", prompt: "sport energy: italic type, speed lines, high contrast", tags: ["expressive", "geometric", "digital"], swatch: ["#0B0B0B", "#FFFFFF", "#E10600", "#00E0A4"], look: "flat" },
  { id: "su-eco", category: "style-universe", title: "Ekolojik", blurb: "Geri dönüştürülmüş kâğıt, toprak ve yeşil.", prompt: "eco: recycled paper feel, earth and green", tags: ["organic", "warm", "familiar"], swatch: ["#EFE9DC", "#2F3A2F", "#5E8C61", "#C9A66B"], look: "paper" },
  { id: "su-kids-edu", category: "style-universe", title: "Çocuk / Eğitim", blurb: "Bloklar, büyük harfler, neşeli renkler.", prompt: "kids education: building blocks, big letters, cheerful colors", tags: ["playful", "familiar", "organic"], swatch: ["#FFFDF5", "#22313F", "#FF6B4A", "#3BB273", "#FFC23C"], look: "clay" },
  { id: "su-medical", category: "style-universe", title: "Sağlık / Klinik", blurb: "Temiz beyaz, güven veren mavi-yeşil.", prompt: "clinical health: clean white, reassuring teal and blue", tags: ["restrained", "precise", "familiar"], swatch: ["#FFFFFF", "#10303F", "#1BA39C", "#D6F1EE"], look: "flat" },
  { id: "su-fintech", category: "style-universe", title: "Fintech", blurb: "Koyu lacivert, keskin grafikler, güven.", prompt: "fintech: deep navy, crisp charts, trust", tags: ["precise", "digital", "premium"], swatch: ["#0B1426", "#E8EEF9", "#4C6FFF", "#2BD9A1"], look: "glass" },
  { id: "su-craft-beer", category: "style-universe", title: "Zanaat / Atölye", blurb: "Mühürler, gravür, el yapımı his.", prompt: "craft workshop: stamps, engraving, handmade feel", tags: ["crafted", "warm", "familiar"], swatch: ["#F1E4CC", "#2A1E14", "#B5532B", "#3E5641"], look: "paper" },
  { id: "su-gradient-mesh", category: "style-universe", title: "Mesh Gradyan", blurb: "Akışkan renk bulutları, modern SaaS.", prompt: "mesh gradient: flowing color clouds, modern SaaS", tags: ["digital", "expressive", "premium"], swatch: ["#F7F5FF", "#12122B", "#7C5CFF", "#FF8FB1", "#5CE1E6"], look: "gradient" },
  { id: "su-mono-line", category: "style-universe", title: "Çizgisel", blurb: "İnce çizgi illüstrasyon, bol boşluk.", prompt: "line art: fine line illustrations, plenty of air", tags: ["restrained", "precise", "crafted"], swatch: ["#FBFAF7", "#161616", "#E2DED5"], look: "line" },
  { id: "su-pixel", category: "style-universe", title: "Piksel Oyun", blurb: "8-bit karakterler, oyun arayüzü.", prompt: "pixel game: 8-bit sprites, game interface", tags: ["playful", "experimental", "digital"], swatch: ["#1D1B2F", "#F7F7F7", "#FF4F79", "#3DDC97"], look: "pixel" },
  { id: "su-mediterranean", category: "style-universe", title: "Akdeniz", blurb: "Beyaz badana, çini mavisi, güneş.", prompt: "Mediterranean: whitewash, tile blue, sunlight", tags: ["warm", "organic", "familiar"], swatch: ["#FBF8F1", "#16324F", "#2E6FB7", "#F2B134"], look: "paper" },
  { id: "su-anatolian", category: "style-universe", title: "Anadolu Motifleri", blurb: "Kilim desenleri, kök boyalar.", prompt: "Anatolian kilim patterns and natural dyes", tags: ["crafted", "warm", "expressive"], swatch: ["#F3E6D3", "#2B1B17", "#A4302A", "#1F5A6B", "#D8A13A"], look: "paper" },
  { id: "su-industrial", category: "style-universe", title: "Endüstriyel", blurb: "Beton, çelik, uyarı sarısı.", prompt: "industrial: concrete, steel, safety yellow", tags: ["technical", "precise", "restrained"], swatch: ["#E4E2DD", "#1C1C1C", "#FFC400", "#7B7F84"], look: "mono" },
  { id: "su-holographic", category: "style-universe", title: "Holografik", blurb: "Gökkuşağı yansımaları, folyo parıltı.", prompt: "holographic: iridescent foil, rainbow sheen", tags: ["expressive", "experimental", "premium"], swatch: ["#F2F0FF", "#191826", "#B8F3FF", "#FFC6F1", "#D3FF9E"], look: "glass" },
  { id: "su-newspaper", category: "style-universe", title: "Gazete", blurb: "Siyah-beyaz baskı, sütunlar, manşet.", prompt: "newspaper: black and white print, columns, headlines", tags: ["restrained", "familiar", "crafted"], swatch: ["#F4F1E8", "#111111", "#8C8C8C"], look: "paper" },
  { id: "su-sticker-bomb", category: "style-universe", title: "Sticker Bomb", blurb: "Üst üste etiketler, kalın kontur, kaos.", prompt: "sticker bomb: layered stickers, thick outlines, joyful chaos", tags: ["playful", "expressive", "experimental"], swatch: ["#FFFFFF", "#111111", "#FF3D7F", "#3D5AFE", "#FFEA00"], look: "flat" },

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
  { id: "lt-stacked", category: "logo-type", title: "İsim üst üste", blurb: "İsim iki satırda, sıkı blok halinde.", prompt: "stacked wordmark set in a tight two-line block", tags: ["typographic"], swatch: ["#F4F1EA", "#111111"], look: "flat", glyph: "AB" },
  { id: "lt-letter-shape", category: "logo-type", title: "Harf + şekil", blurb: "Baş harf bir daire, kare ya da kalkan içinde.", prompt: "initial letter inside a simple container shape", tags: ["typographic", "symbol"], swatch: ["#111111", "#FFC93C"], look: "flat", glyph: "Ⓑ" },
  { id: "lt-stencil", category: "logo-type", title: "Stencil", blurb: "Kesik harfler, sprey boya hissi.", prompt: "stencil lettering with bridged cuts", tags: ["typographic", "heritage"], swatch: ["#E9E3D3", "#1F1F1F"], look: "flat", glyph: "ST" },
  { id: "lt-hand-drawn", category: "logo-type", title: "Elle çizilmiş sembol", blurb: "Fırça ya da kalemle çizilmiş sıcak bir işaret.", prompt: "hand-drawn symbol with a brush or pen line", tags: ["symbol", "crafted"], swatch: ["#F6F1E7", "#1E1B16"], look: "paper", glyph: "✎" },
  { id: "lt-gradient-mark", category: "logo-type", title: "Gradyan işaret", blurb: "Renk geçişli, modern dijital sembol.", prompt: "modern digital symbol filled with a smooth gradient", tags: ["symbol", "digital"], swatch: ["#7B5CFF", "#FF6FB5"], look: "gradient", glyph: "◆" },
  { id: "lt-dynamic", category: "logo-type", title: "Dinamik sistem", blurb: "Bağlama göre değişen modüler işaret.", prompt: "modular dynamic mark built from repeatable parts", tags: ["symbol", "system"], swatch: ["#111111", "#2EC4B6", "#FF5B1F"], look: "flat", glyph: "▦" },

  // ── Mascot kinds (general categories; the species/form is chosen in generation) ──
  { id: "ms-animal", category: "mascot", title: "Hayvan", blurb: "Kedi, köpek, tilki, kuş… markana uyan bir hayvan.", prompt: "animal character, species chosen to fit the brand", tags: ["animal"], swatch: ["#FFE7C2", "#1B1A17"], look: "flat", glyph: "•ᴥ•" },
  { id: "ms-human", category: "mascot", title: "İnsan karakter", blurb: "Stilize bir kişi: rehber, kahraman ya da usta.", prompt: "stylized human character: a guide, hero or maker", tags: ["human"], swatch: ["#DCEBFF", "#1B1A17"], look: "flat", glyph: "☺" },
  { id: "ms-abstract", category: "mascot", title: "Soyut form", blurb: "Biçimsiz, sevimli, her şeye dönüşebilen.", prompt: "abstract blob-like character: shapeless, cute, can morph", tags: ["abstract"], swatch: ["#7B5CFF", "#EEF0FF"], look: "glass", glyph: "• •" },
  { id: "ms-tech", category: "mascot", title: "Teknolojik", blurb: "Robot, yapay zekâ asistanı, makine.", prompt: "tech character: robot, AI assistant or friendly machine", tags: ["tech"], swatch: ["#1CB0F6", "#FFFFFF"], look: "clay", glyph: "[•_•]" },
  { id: "ms-object", category: "mascot", title: "Canlı nesne", blurb: "Ürünün kendisi karaktere dönüşür.", prompt: "living object: the product itself as a character", tags: ["product"], swatch: ["#FFC93C", "#1B1A17"], look: "flat", glyph: "◔◔" },
  { id: "ms-nature", category: "mascot", title: "Doğa öğesi", blurb: "Yaprak, çiçek, bulut, güneş… canlanan doğa.", prompt: "nature character: a plant, flower, cloud or sun come to life", tags: ["nature"], swatch: ["#E3F4E1", "#1B1A17"], look: "flat", glyph: "✿" },
  { id: "ms-fantasy", category: "mascot", title: "Fantastik yaratık", blurb: "Hayalet, ejderha, canavar; hayal ürünü.", prompt: "fantasy creature: ghost, dragon or friendly monster", tags: ["fantasy"], swatch: ["#1A1033", "#FFD6F5"], look: "glass", glyph: "◡◡" },
  { id: "ms-pixel", category: "mascot", title: "Piksel / retro", blurb: "8-bit, oyunsu, nostaljik.", prompt: "pixel-art character: 8-bit, game-like", tags: ["retro"], swatch: ["#FF2D87", "#FFFFFF"], look: "pixel", glyph: "▚▞" },
  { id: "ms-food", category: "mascot", title: "Yiyecek", blurb: "Donut, kurabiye, meyve… lezzetli bir karakter.", prompt: "food character: a donut, cookie or fruit come to life", tags: ["food"], swatch: ["#FFE1C7", "#3B2416"], look: "flat", glyph: "◡" },
  { id: "ms-letter", category: "mascot", title: "Harf karakter", blurb: "Markanın baş harfi kollar ve gözlerle canlanır.", prompt: "the brand's initial letter as a character with eyes and limbs", tags: ["typographic"], swatch: ["#111111", "#FFC93C"], look: "flat", glyph: "A" },
  { id: "ms-geometric", category: "mascot", title: "Geometrik", blurb: "Daire, üçgen, kare gibi basit şekillerden karakter.", prompt: "character built from simple geometric shapes", tags: ["abstract"], swatch: ["#2F5BFF", "#FFF7E8"], look: "flat", glyph: "▲" },
  { id: "ms-space", category: "mascot", title: "Uzay", blurb: "Astronot, uzaylı ya da sevimli bir gezegen.", prompt: "space character: astronaut, alien or a cute planet", tags: ["space"], swatch: ["#14123A", "#B8F3FF"], look: "glass", glyph: "✶" },
  { id: "ms-vehicle", category: "mascot", title: "Araç", blurb: "Araba, roket, bisiklet; hareketin kendisi.", prompt: "vehicle character: car, rocket or bike with a face", tags: ["vehicle"], swatch: ["#FF4B3E", "#FFFFFF"], look: "clay", glyph: "⊙⊙" },
  { id: "ms-plush", category: "mascot", title: "Peluş oyuncak", blurb: "Yumuşak, dikişli, sarılası bir oyuncak.", prompt: "plush toy character: soft, stitched, huggable", tags: ["toy"], swatch: ["#FDE2E4", "#4A3B3C"], look: "clay", glyph: "ʕ•ᴥ•ʔ" },
  { id: "ms-none", category: "mascot", title: "Maskot istemiyorum", blurb: "Sadece logo ve sistem.", prompt: "none", tags: [], swatch: ["#E9E5DC", "#6B6B6B"], look: "flat", glyph: "—" },

  // ── App icon styles ────────────────────────────────────────────────
  { id: "ai-flat", category: "app-icon", title: "Flat", blurb: "Düz renk, net siluet.", prompt: "flat: solid colors, crisp silhouette", tags: [], swatch: ["#FF5B1F", "#111111"], look: "flat" },
  { id: "ai-glossy", category: "app-icon", title: "Glossy / Glass", blurb: "Parlak yüzey, iç ışık.", prompt: "glossy glass: shiny surface, inner light", tags: [], swatch: ["#3B82F6", "#E0F2FE"], look: "glass" },
  { id: "ai-clay", category: "app-icon", title: "Clay 3D", blurb: "Yumuşak hacimli objeler.", prompt: "clay 3D: soft volumetric objects", tags: [], swatch: ["#F28C6A", "#FDF2EC"], look: "clay" },
  { id: "ai-gradient", category: "app-icon", title: "Gradient", blurb: "Canlı geçişler.", prompt: "gradient: vivid color transitions", tags: [], swatch: ["#FF6FB5", "#7B5CFF"], look: "gradient" },
  { id: "ai-line", category: "app-icon", title: "Line art", blurb: "Kalın monoline çizim.", prompt: "line art: bold monoline drawing", tags: [], swatch: ["#F4F1EA", "#111111"], look: "line" },
  { id: "ai-pixel", category: "app-icon", title: "Pixel", blurb: "Retro bitmap.", prompt: "pixel: retro bitmap", tags: [], swatch: ["#FF2D87", "#FFFFFF"], look: "pixel" },
  { id: "ai-paper", category: "app-icon", title: "Kâğıt / sticker", blurb: "Kesik kenar, kıvrık köşe.", prompt: "paper sticker: die-cut edge, curled corner", tags: [], swatch: ["#F4F1EA", "#FF5B1F"], look: "paper" },
  { id: "ai-skeuo", category: "app-icon", title: "Skeuomorfik", blurb: "Gerçek malzeme, doku ve ışık.", prompt: "skeuomorphic: real materials, texture and light", tags: [], swatch: ["#C8B8A6", "#2B2B2B"], look: "clay" },
  { id: "ai-isometric", category: "app-icon", title: "İzometrik", blurb: "Üstten açılı küçük bir 3D sahne.", prompt: "isometric: a small 3D scene from above", tags: [], swatch: ["#7B5CFF", "#EEF0FF"], look: "clay" },
  { id: "ai-neon", category: "app-icon", title: "Neon", blurb: "Koyu zeminde parlayan çizgiler.", prompt: "neon: glowing strokes on a dark ground", tags: [], swatch: ["#0A0A0B", "#22D3EE"], look: "mono" },
  { id: "ai-duotone", category: "app-icon", title: "Duotone", blurb: "İki renk, keskin katmanlar.", prompt: "duotone: two colors, crisp overlapping layers", tags: [], swatch: ["#FF5B1F", "#111111"], look: "flat" },
  { id: "ai-emboss", category: "app-icon", title: "Kabartma", blurb: "Tek renk yüzeyde basılı işaret.", prompt: "embossed: the mark pressed into a single-color surface", tags: [], swatch: ["#E9E5DC", "#BDB6A8"], look: "clay" },
  { id: "ai-mascot-face", category: "app-icon", title: "Maskot yüzü", blurb: "Karakterin yüzü kareye yakından.", prompt: "mascot face: a close-up of the character filling the tile", tags: [], swatch: ["#FFC93C", "#1B1A17"], look: "flat", glyph: "•ᴥ•" },
  { id: "ai-letter", category: "app-icon", title: "Harf", blurb: "Tek bir güçlü harf.", prompt: "single bold letter", tags: [], swatch: ["#111111", "#F4F1EA"], look: "flat", glyph: "B" },
  { id: "ai-mesh", category: "app-icon", title: "Mesh gradyan", blurb: "Yumuşak renk bulutları üstünde sembol.", prompt: "mesh gradient: the symbol on soft color clouds", tags: [], swatch: ["#FF8FB1", "#5CE1E6"], look: "gradient" },
  { id: "ai-mono", category: "app-icon", title: "Tek renk", blurb: "Siyah ya da beyaz, en sade hâli.", prompt: "monochrome: black or white, the plainest form", tags: [], swatch: ["#111111", "#FFFFFF"], look: "flat" },

  // ── UI styles ──────────────────────────────────────────────────────
  { id: "ui-minimal", category: "ui-style", title: "Minimal", blurb: "Sessiz yüzeyler, ince çizgiler.", prompt: "minimal: quiet surfaces, thin lines", tags: [], swatch: ["#FFFFFF", "#111111", "#E5E5E5"], look: "flat" },
  { id: "ui-glassy", category: "ui-style", title: "Glassy", blurb: "Bulanık arka plan, saydam kartlar.", prompt: "glassy: blurred backdrop, translucent cards", tags: [], swatch: ["#12103A", "#7B5CFF", "#EEF0FF"], look: "glass" },
  { id: "ui-gamified", category: "ui-style", title: "Gamified", blurb: "Kalın 3D butonlar, rozetler, XP.", prompt: "gamified: chunky 3D buttons, badges, XP", tags: [], swatch: ["#58CC02", "#FFFFFF", "#FFC800"], look: "clay" },
  { id: "ui-neo-brutal", category: "ui-style", title: "Neo-brutal", blurb: "Siyah kontur, sert gölge.", prompt: "neo-brutal: black outlines, hard shadows", tags: [], swatch: ["#FFFDF2", "#000000", "#FFE14D"], look: "flat" },
  { id: "ui-skeuo", category: "ui-style", title: "Soft skeuo", blurb: "Gerçek malzeme hissi, yumuşak gölge.", prompt: "soft skeuomorphic: real material feel, soft shadows", tags: [], swatch: ["#EDE7DF", "#2B2B2B", "#C8B8A6"], look: "clay" },
  { id: "ui-dark-pro", category: "ui-style", title: "Dark pro", blurb: "Yoğun veri, koyu tema, mono.", prompt: "dark pro: dense data, dark theme, monospace", tags: [], swatch: ["#0A0A0B", "#EDEDED", "#22D3EE"], look: "mono" },
  { id: "ui-editorial", category: "ui-style", title: "Editoryal", blurb: "Serif başlıklar, dergi düzeni.", prompt: "editorial: serif headlines, magazine layout", tags: [], swatch: ["#F6F1E7", "#1E1B16", "#9B3D2E"], look: "paper" },
  { id: "ui-bento", category: "ui-style", title: "Bento", blurb: "Farklı boyda kartlardan oluşan ızgara.", prompt: "bento: a grid of differently sized cards", tags: [], swatch: ["#F4F4F2", "#111111", "#FF5B1F"], look: "flat" },
  { id: "ui-playful", category: "ui-style", title: "Oyuncu", blurb: "Yuvarlak köşeler, canlı renkler, emoji.", prompt: "playful: round corners, lively colors, friendly icons", tags: [], swatch: ["#FFF7E8", "#1B1A17", "#FF4B3E"], look: "clay" },
  { id: "ui-retro-os", category: "ui-style", title: "Retro OS", blurb: "Pencereler, piksel çerçeveler, 90'lar.", prompt: "retro OS: windows, pixel bevels, nineties desktop", tags: [], swatch: ["#C0C0C0", "#000000", "#000080"], look: "pixel" },
  { id: "ui-material", category: "ui-style", title: "Material", blurb: "Yükseltilmiş yüzeyler, net hiyerarşi.", prompt: "material: elevated surfaces, clear hierarchy", tags: [], swatch: ["#FAFAFA", "#1F1F1F", "#6750A4"], look: "flat" },
  { id: "ui-swiss", category: "ui-style", title: "Swiss", blurb: "Sıkı grid, büyük tipografi, kırmızı.", prompt: "Swiss: strict grid, big type, red accent", tags: [], swatch: ["#FFFFFF", "#111111", "#E30613"], look: "flat" },
  { id: "ui-luxury", category: "ui-style", title: "Lüks", blurb: "Siyah, altın ince çizgiler, bol boşluk.", prompt: "luxury: black, fine gold lines, generous space", tags: [], swatch: ["#0E0E0E", "#EDE6D6", "#C9A227"], look: "line" },
  { id: "ui-pastel", category: "ui-style", title: "Pastel", blurb: "Yumuşak tonlar, yuvarlak formlar.", prompt: "pastel: soft tones, rounded shapes", tags: [], swatch: ["#FFF5FA", "#3A2E39", "#B5E4FF"], look: "clay" },
];

/** Turkish labels for the style tags the studio filters by (UI copy, never in prompts). */
export const TAG_LABELS: Record<string, string> = {
  restrained: "Sade",
  expressive: "Dışavurumcu",
  geometric: "Geometrik",
  organic: "Organik",
  playful: "Oyuncu",
  familiar: "Tanıdık",
  experimental: "Deneysel",
  digital: "Dijital",
  premium: "Premium",
  crafted: "Zanaat",
  warm: "Sıcak",
  technical: "Teknik",
  precise: "Keskin",
  tactile: "Dokunsal",
};

export function referencesFor(category: ReferenceCategory): ReferenceCard[] {
  return REFERENCES.filter((r) => r.category === category);
}
