/** Landing page copy, Turkish and English. Same shape, so a missing line is a type error. */

export type Lang = "tr" | "en";

export const REPO = "https://github.com/poyrazavsever/brand-anything";
export const INSTALL = "npx skills add poyrazavsever/brand-anything";

const tr = {
  nav: { how: "Nasıl çalışır", examples: "Örnekler", faq: "Sorular", studio: "Stüdyo", install: "Skill'i kur" },
  hero: {
    a: "Fikrini anlat,",
    b: "markan hazır olsun",
    sub: "Kodlama ajanın için bir marka skill'i. Projeni okur, soruları sorar, logodan baskı dosyasına bütün kiti çıkarır.",
  },
  copy: "Kopyala",
  copied: "Kopyalandı",
  cards: {
    brief: { eyebrow: "Marka özeti", title: "Projeden okundu" },
    briefRows: [
      ["Palet", "Keten, terrakota, zeytin"],
      ["Yazı", "Fraunces + DM Sans"],
      ["Kitle", "Mahalleli, 25-55 yaş"],
    ],
    ask: { eyebrow: "Logo adayı hazır", title: "Kiti oluştur", you: "Sen", say: "Fırınım için marka kiti yap", gets: "Logo", button: "Onayla ve üret" },
    shots: { eyebrow: "Yeni", title: "Son mockup'lar", done: "Hazır", busy: "Üretiliyor" },
    items: ["Bez çanta", "Kahve bardağı", "Önlük"],
  },
  three: {
    a: "Ürünün her yerde görünecek.",
    b: "Markan da hazır olsun.",
    cols: [
      { tag: "Sor", strong: "Boş sayfayla başlamazsın.", rest: "Ajanın README'ni ve kodunu okuyup özeti kendi doldurur, sen düzeltirsin." },
      { tag: "Seç", strong: "Son söz sende.", rest: "Logo adaylarını yan yana görür, birini seçersin. Logon hazırsa kit onun üzerine kurulur." },
      { tag: "Üret", strong: "Tek komutla bütün kit.", rest: "Baskı dosyaları, mockup'lar, dijital dosyalar ve marka kılavuzu projendeki klasöre iner." },
    ],
  },
  kit: {
    eyebrow: "Kit",
    a: "Bir özetten",
    b: "bütün markaya.",
    side: "Tek bir özet dosyası her şeyi besler. Rengi değiştir, ona bağlı dosyalar yenilensin; gerisi olduğu gibi kalsın.",
    flow: { title: "Bir özet girer, bütün kit çıkar.", body: "Özet, stil ve logo aynı dosyada durur. Stüdyo, terminal ve ajanın aynı kit üzerinde çalışır.", nodes: ["Özet", "Stil", "Logo"], vals: ["brand.json", "84 referans", "SVG"] },
    globe: { title: "Aynı marka, her ürünün üstünde.", body: "Kartvizitten kapüşonluya kadar her ürün aynı logo, palet ve desenlerle çizilir." },
    small: [
      { title: "Baskıya hazır dosyalar.", sub: "Matbaaya olduğu gibi gönder.", body: "Gerçek ölçüde PDF ve SVG. Taşma payı var, yazılar eğriye çevrili." },
      { title: "Logona ait desenler.", sub: "Her ürüne altı tasarım.", body: "14 desen kendi işaretinden ve renklerinden çizilir. Beğenmediğini stüdyoda değiştirirsin." },
      { title: "Kendini güncelleyen kılavuz.", sub: "PDF olarak, kitle birlikte.", body: "Logo kullanımı, renkler, yazılar ve ürünler. Kit büyüdükçe kılavuz da büyür." },
    ],
  },
  gallery: {
    eyebrow: "Örnekler",
    a: "İki marka,",
    b: "aynı skill.",
    somun: "Hayali bir fırın. Logosuyla birlikte sıfırdan tasarlandı.",
    ostim: "Üniversitenin mevcut logosu üzerine kuruldu. Resmî olmayan örnek çalışma.",
    all: "Bütün mockup'lar",
  },
  agent: {
    eyebrow: "Ajanınla",
    a: "Kur, iste,",
    b: "onayla.",
    steps: [
      ["Skill'i kur", "Tek komut. Claude Code, Codex ve Antigravity ile çalışır."],
      ["Projende marka kiti iste", "Ajan soruları projenden cevaplar ve nereden bildiğini söyler."],
      ["Fiyatı gör, onayla", "Sen evet demeden kredi harcanmaz. Logoyu da sen seçersin."],
    ],
    chat: [
      ["you", "Bu proje için marka kiti yap"],
      ["bot", "README'ni okudum. Mahalle fırını, ekşi mayalı ekmek, sıcak bir dil. Logon hazır mı, birlikte mi oluşturalım?"],
      ["you", "Birlikte oluşturalım"],
      ["bot", "3 logo adayı üretirim. Önce tahmini maliyeti göstereyim, onaylarsan başlarım."],
      ["you", "Onaylıyorum"],
    ],
    ready: "Kit hazır",
    path: "brand/somun",
  },
  faq: {
    a: "Merak edilenler",
    items: [
      ["Ücretli mi?", "Brand Anything ücretsiz ve açık kaynak. Baskı dosyaları, dijital dosyalar ve kılavuz bilgisayarında çizilir, para harcamaz. Logo, maskot, ikon ve mockup'lar için kendi Higgsfield, fal ya da Replicate hesabın kullanılır; fiyat önce gösterilir."],
      ["Logom var, onu kullanabilir miyim?", "Evet. SVG ya da PNG ver; kit senin logonla ve onun renkleriyle kurulur, yeni logo üretilmez."],
      ["Kod bilmem gerekiyor mu?", "Kurulum için terminalde birkaç komut gerekir. Sonrasında ajanla konuşarak ya da tarayıcıdaki stüdyoda tıklayarak ilerlersin."],
      ["Dosyalarım nereye gidiyor?", "Kit kendi bilgisayarında, projenin içinde durur. Görsel üretmek için tarif ve tasarım görselleri seçtiğin sağlayıcıya gönderilir."],
    ],
  },
  end: { a: "Markanı bugün kur.", b: "Skill'i ekle, gerisini ajanın sorsun." },
  footer: { line: "Fikirden marka kitine.", guide: "Rehber", license: "MIT lisansı", studio: "Stüdyo" },
};

const en: typeof tr = {
  nav: { how: "How it works", examples: "Examples", faq: "Questions", studio: "Studio", install: "Get the skill" },
  hero: {
    a: "Describe the idea,",
    b: "get the whole brand",
    sub: "A brand skill for your coding agent. It reads your project, asks the questions, and builds the kit, from logo to print files.",
  },
  copy: "Copy",
  copied: "Copied",
  cards: {
    brief: { eyebrow: "Brand brief", title: "Read from the project" },
    briefRows: [
      ["Palette", "Linen, terracotta, olive"],
      ["Type", "Fraunces + DM Sans"],
      ["For", "Neighbours, 25 to 55"],
    ],
    ask: { eyebrow: "Logo candidate ready", title: "Build the kit", you: "You", say: "Make a brand kit for my bakery", gets: "Logo", button: "Approve and build" },
    shots: { eyebrow: "New", title: "Latest mockups", done: "Ready", busy: "Rendering" },
    items: ["Tote bag", "Coffee cup", "Apron"],
  },
  three: {
    a: "Your product will show up everywhere.",
    b: "Have the brand ready.",
    cols: [
      { tag: "Ask", strong: "No blank page.", rest: "Your agent reads the README and the code, fills in the brief itself, and you correct it." },
      { tag: "Pick", strong: "You have the last word.", rest: "See the logo candidates side by side and pick one. Already have a logo? The kit is built on it." },
      { tag: "Build", strong: "One command, the whole kit.", rest: "Print files, mockups, digital files and a brand book land in a folder in your project." },
    ],
  },
  kit: {
    eyebrow: "The kit",
    a: "From one brief",
    b: "to the whole brand.",
    side: "One brief file feeds everything. Change a color and the files that use it are redone; the rest stays as it is.",
    flow: { title: "One brief in, the whole kit out.", body: "Brief, style and logo live in one file. The studio, the terminal and your agent all work on the same kit.", nodes: ["Brief", "Style", "Logo"], vals: ["brand.json", "84 references", "SVG"] },
    globe: { title: "One brand, on every product.", body: "From business card to hoodie, each product is drawn with the same logo, palette and patterns." },
    small: [
      { title: "Files ready for print.", sub: "Send them to the printer as they are.", body: "PDF and SVG in real sizes, with bleed and outlined text." },
      { title: "Patterns made from your logo.", sub: "Up to six designs per product.", body: "14 patterns drawn from your own mark and colors. Change any of them in the studio." },
      { title: "A brand book that keeps up.", sub: "A PDF, part of the kit.", body: "Logo use, colors, type and products. As the kit grows, the book grows with it." },
    ],
  },
  gallery: {
    eyebrow: "Examples",
    a: "Two brands,",
    b: "one skill.",
    somun: "A made-up bakery, designed from scratch, logo included.",
    ostim: "Built on the logo the university already has. An unofficial demo.",
    all: "See every mockup",
  },
  agent: {
    eyebrow: "With your agent",
    a: "Install, ask,",
    b: "approve.",
    steps: [
      ["Install the skill", "One command. Works with Claude Code, Codex and Antigravity."],
      ["Ask for a brand kit in your project", "The agent answers the brief from your project and says where each answer came from."],
      ["See the price, then approve", "No credits are spent until you say yes. You pick the logo, too."],
    ],
    chat: [
      ["you", "Make a brand kit for this project"],
      ["bot", "I read the README. A neighbourhood bakery, sourdough, a warm voice. Is your logo ready, or shall we make one?"],
      ["you", "Let's make one"],
      ["bot", "I'll make 3 logo candidates. First the estimated cost; I start once you approve it."],
      ["you", "Approved"],
    ],
    ready: "Kit ready",
    path: "brand/somun",
  },
  faq: {
    a: "Good to know",
    items: [
      ["Is it free?", "Brand Anything is free and open source. Print files, digital files and the brand book are drawn on your computer and cost nothing. Logos, mascots, icons and mockups use your own Higgsfield, fal or Replicate account, and the price is shown first."],
      ["Can I use the logo I already have?", "Yes. Give it an SVG or PNG and the kit is built on your logo, in its own colors. No new logo is made."],
      ["Do I need to code?", "Setup takes a few commands in the terminal. After that you talk to your agent, or click through the studio in your browser (in Turkish for now)."],
      ["Where do my files go?", "The kit stays on your computer, inside your project. To make pictures, the descriptions and design images are sent to the provider you choose."],
    ],
  },
  end: { a: "Build your brand today.", b: "Add the skill and let your agent ask the rest." },
  footer: { line: "Idea in, brand kit out.", guide: "Guide", license: "MIT license", studio: "Studio" },
};

export const COPY: Record<Lang, typeof tr> = { tr, en };
