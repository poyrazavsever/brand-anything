# Brand Anything — Ürün ve Mimari Planı

> Bir fikri anlat, sorulara cevap ver, sonunda baskıya hazır, profesyonel bir brand kit al.
> Açık kaynak, local-first, agent-native (Claude Code / Codex / Antigravity) brand kit orkestratörü.

---

## 1. Ürün özeti

Kullanıcı markasını/ürününü anlatır (SaaS, mobil uygulama, fiziksel ürün, e-ticaret, hizmet, kişisel marka, etkinlik…).
Uygulama onu **çok sayıda görsel referansla** adım adım sorgular — "bunu mu hayal ediyorsun, bunu mu?" — ve
sonunda tek bir tutarlı sistem üretir:

- Renk paleti, tipografi, logo (SVG), maskot, uygulama ikonu
- UI kit (design tokens + komponent önizlemesi) ve örnek landing page
- Baskıya hazır dosyalar (kartvizit, afiş, antetli kâğıt, tişört, çanta, bardak, termos…)
- 3D/fotoğrafik mockup sahneleri ve brandbook (PDF/PPTX)

**Anti-slop ilkesi:** Kaliteyi model değil, **referans yoğunluğu ve soru kalitesi** belirler. Kullanıcı ne istediğini
bilmese bile, onlarca referans arasından seçim yaptırarak zevkini çıkarıyoruz. Her karar bir referansa ve
brief'e izlenebilir olmalı.

## 2. Kullanım yüzeyleri (aynı çekirdek, üç kapı)

| Yüzey | Kim için | Nasıl |
|---|---|---|
| **Web wizard** (`apps/web`) | Görsel seçim yapmak isteyen herkes | `pnpm dev` → localhost; kart tabanlı soru akışı, referans galerileri, kit görüntüleyici |
| **CLI** (`packages/cli`) | Terminal kullanıcıları, CI | `brand-anything init / ask / generate / export` |
| **Agent skill** (`skills/brand-anything`) | Claude Code, Codex, Antigravity | `SKILL.md` + `AGENTS.md`; agent aynı soru grafiğini sohbet içinde yürütür, aynı CLI'ı çağırır |

Üçü de aynı `brand.json` spesifikasyonunu okur/yazar → web'de başlayıp agent'la devam etmek mümkün.

## 3. Soru akışı (wizard adımları)

Her adım: kısa soru + büyük referans grid'i + "hiçbiri / karıştır / kendi referansımı yükle" + serbest not.

1. **Fikir** — serbest metin, ürün tipi, isim (yoksa isim önerisi), hedef kitle, rakipler.
2. **Kişilik eksenleri** — Sade↔Dışavurumcu, Geometrik↔Organik, Tanıdık↔Deneysel, Ciddi↔Oyuncu, Lüks↔Erişilebilir.
3. **Stil evreni** — 8–12 moodboard (Kurumsal Temiz, Oyuncu Maskot, Liquid Glass, Editoryal, Neo-Brutalist,
   Retro, Organik Zanaat, Karanlık Teknoloji, Gamification, Clay 3D…). Çoklu seçim + ağırlık.
4. **Palet** — seçilen stilden 3 deterministik palet önerisi (hex, roller, kontrast kontrolü).
5. **Tipografi** — 3 display/body çifti (Google Fonts), markanın kendi adıyla render.
6. **Logo tipi** — wordmark / lettermark / sembol / maskot / amblem → 3–6 aday (Recraft vector).
7. **Maskot** (opsiyonel) — karakter arketipi referansları → üretim → poz seti.
8. **Uygulama ikonu** — ikon stili referansları (flat, glassy, clay, gradient, pixel, line) → iOS/Android/favicon setleri.
9. **UI stili** — glassy / gamified / minimal / neo-brutal / skeuomorphic referansları + komponent (buton, kart, input) tercihleri.
10. **Uygulamalar** — 40+ öğelik kontrol listesi (aşağıda), ürün tipine göre önceden işaretli.
11. **Üret** — kit oluşturulur, kullanıcı tek tek revizyon isteyebilir ("sadece tişörtü yeniden").

Her onay `brand.json` içinde kalıcı tutulur; bir slot değişirse yalnızca ona bağlı çıktılar yeniden üretilir.

## 4. Çıktı kataloğu

- **Kırtasiye:** kartvizit (85×55 mm, 3 mm taşma), antetli kâğıt A4, zarf DL, not defteri, yaka kartı + askı, kaşe, e-posta imzası
- **Giyim:** tişört (ön/arka baskı alanı), sweatshirt, hoodie, şapka, önlük
- **Merch:** kupa (wrap), termos, bez çanta, kâğıt çanta, anahtarlık, sticker, rozet, kalem, USB, telefon kılıfı, masa saati
- **Ambalaj:** kutu (dieline), etiket, şişe, kahve bardağı, poşet, sepet/kutu etiketi
- **Basılı:** afiş A3/A2, el ilanı, roll-up, broşür/kitapçık, kitap kapağı
- **Dijital:** landing page (HTML), uygulama ikon seti, sosyal medya şablonları, OG görseli, sunum, favicon
- **Yönlendirme:** cephe tabelası, iç mekân yönlendirme, araç giydirme

Her öğe iki biçimde: **(a) baskıya hazır vektör/PDF** (deterministik şablon, gerçek ölçü + taşma + güvenli alan),
**(b) mockup sahnesi** (görsel model ile fotoğrafik / 3D sunum).

## 5. Mimari

```
brand-anything/
├─ apps/web/                 Next.js (App Router) + Tailwind — wizard + kit görüntüleyici
├─ packages/core/            brand.json şeması (zod), soru grafiği, durum/bağımlılık motoru, prompt kurucular
├─ packages/references/      referans kataloğu (JSON + etiketler) ve görseller
├─ packages/providers/       görsel üretici adaptörleri: higgsfield (ilk), fal, replicate (sonra)
├─ packages/renderers/       deterministik SVG/PDF şablonları (kartvizit, afiş, tişört, kupa…) + landing şablonu
├─ packages/vectorize/       raster → SVG (vtracer/potrace), palete göre yeniden renklendirme
├─ packages/cli/             `brand-anything` CLI
├─ skills/brand-anything/    SKILL.md (Claude) + AGENTS.md (Codex/Antigravity)
└─ brandkit/                 Brand Anything'in kendi brand kit'i (dogfooding)
```

**Provider arayüzü** (`packages/providers`):
`generateVector(prompt, colors)` → SVG · `generateImage(prompt, refs)` → PNG · `generateMockup(asset, scene)` → PNG.
İlk sürüm Higgsfield CLI'ı alt süreç olarak çağırır (kullanıcı zaten `higgsfield auth login` yapmış olur; API anahtarı
dosyaya yazılmaz). Model eşlemesi: logo/ikon → Recraft V4.1 vector, fotoğrafik mockup → Seedream, metinli detay → GPT Image 2.

**Referans kütüphanesi:** Her kart `{id, kategori, stil etiketleri, renk, kaynak URL, lisans}`. Üçüncü taraf
görselleri (Collect UI, Dribbble, Behance) **yeniden dağıtmıyoruz** — yalnızca link + etiket tutuyoruz; repoda duran
önizlemeler bizim Higgsfield ile ürettiğimiz özgün örnekler olur. Kullanıcı kendi referansını yükleyebilir veya URL
yapıştırabilir.

**Vectorize pipeline:** üretilen/yüklenen raster logo → arka plan temizleme → vtracer ile SVG → renkleri en yakın palet
rengine eşleme → sadeleştirme → tek renk / negatif / ikon varyantları.

## 6. Yol haritası

| Faz | Kapsam |
|---|---|
| **0 — Kimlik** | Brand Anything'in kendi logosu, paleti, tipografisi, README, repo açıklaması/etiketleri |
| **1 — İskelet** | Monorepo, `brand.json` şeması, wizard'ın 11 adımı (mock verilerle), kit görüntüleyici |
| **2 — Üretim** | Higgsfield adaptörü, palet/tipografi deterministik, logo üretimi, vectorize |
| **3 — Baskı** | Kartvizit, afiş, antet, tişört, çanta, kupa şablonları → PDF/SVG; zip export |
| **4 — Sunum** | Mockup sahneleri, 3D grid sunumu, landing page şablonu, brandbook |
| **5 — Agent** | CLI + SKILL.md/AGENTS.md, referans kütüphanesinin büyütülmesi, ek provider'lar |
