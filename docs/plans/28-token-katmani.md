# 28 · G28 Adım 1 — Token katmanı planı (ONAYLI)

**Tarih:** 2026-08-18 · **Dal:** `feat/g28-tasarim-uygulama` (g27 üstüne) · **Görev kartı:** `docs/gorev-kartlari/G28-tasarim-uygulama.md`
**Kaynak rapor:** `docs/audit/10-tasarim-denetimi.md` §4 (üç yön) · **Kullanıcı kararları (2026-08-18):**

1. **Yön = Kompozisyon, B "Patika" taban.** B tüm ürünün token tabanı; üstüne A'nın
   (Mühürlü Defter) mono-rakam disiplini veri ekranlarında, C'nin (Avuç) dolu-blok dili
   yoklama yüzeyinde — A/C parçaları sonraki adımlarda bileşen olarak gelir, bu adım
   yalnız token zeminlerini hazırlar.
2. **Sidebar zemini çam `#1E5B3F`** (açık tema; koyu tema `#020617` korunur).
3. **İlkadım klon kararının üstüne yazma ONAYLI** — `app.css` başındaki "canlı İlkadım
   CSS'i birebir, AA düzeltmesi geri alındı" notu bu adımla bilinçli terk ediliyor;
   dosya başı yorumu buna göre güncellenmeli.
4. Bu oturumda YALNIZ Adım 1 (token katmanı). Bitince dur, raporla.

## Kapsam (bu dosyaların dışına ÇIKILMAZ)

- `apps/web/src/styles/app.css` — ana iş.
- `apps/web/tests/kontrast.test.ts` — değişen/yeni çiftlerin AA kanıtı.
- Showcase token tablosu (`/dev/showcase` sayfasını besleyen dosya) — yeni token'lar sergiye eklenir.
- `teknik-mimari.md` §9.2 — token listesi güncellemesi (tek doğru kaynak kuralı).
- Gerekirse design-guard testi (yalnız yeni token adlarını tanıması için).

## Değişiklikler

### A. Mevcut token DEĞERLERİ (adlar korunur — bileşenler kendiliğinden düzelir)

| Token | Eski (açık) | Yeni (açık) | Rol |
|---|---|---|---|
| `--color-natural-text-strong` | `#16241C` | `#1E5B3F` (çam) | başlık/koyu metin |
| `--color-natural-surface` | `#F4FAF6` | `#FBF9F4` (süt) | sayfa zemini — yeşilimsiden sıcağa |
| `--color-natural-border` | `#DCEAE0` | `#E7DFCF` (kum) | kenarlık |
| `--color-natural-border-subtle` | `#DCEAE0` | kum türevi (implementer ölçer) | ince ayraç |
| `--color-natural-gold` | `#DF9A28` | `#E3A72F` (bal) | vurgu altını |
| `--color-sidebar` | `#12A150` | `#1E5B3F` (çam) | sidebar zemini (açık tema) |

- `--color-sidebar-item-active` `#586B4D` **çam zemine göre yeniden türetilir**
  (eski değer #12A150'ye ayarlıydı) — kontrast kanıtıyla.
- `natural-sage` `#12A150`, `natural-accent` `#059669` ve eylem dili **DEĞİŞMEZ**.
- Koyu tema (`.dark`) değerleri: değişen açık token'ların koyu karşılıkları yalnız
  (a) mevcut AA çifti bozulursa veya (b) yeni token'ın koyu karşılığı yoksa güncellenir;
  her ayar ölçümle (kontrast.test.ts) kanıtlanır. Koyu yüzey merdiveni (G17) bozulmaz.

### B. Yeni token aileleri (bu adımda ekran DEĞİŞTİRMEZ, sonraki adımların zemini)

1. **Patika ailesi** — adım-durum rolleri: filiz `#46C97D` (tamamlanan), bal `#E3A72F`
   (sıradaki), gök `#5B9BD0` (bilgi/veli yüzeyi), kum `#E7DFCF` (pasif). Adlandırma mevcut
   token diliyle uyumlu olsun (İngilizce kalıp serbest, implementer önerir, Opus onaylar).
2. **Yoklama blok renkleri (C)** — geldi `#1B9E4B` / gelmedi `#C0392B` / geç `#D98E04` /
   izinli `#2E6FBF` — dolu-blok seçici (Adım 2/4) için. Her birinin koyu karşılığı + AA.
3. **Veri-rakam utility'si (A)** — mono (`JetBrains Mono`) + `tabular-nums` tek `@utility`
   (örn. tutar/tarih kolonları için); bu adımda hiçbir bileşene UYGULANMAZ.

### C. Tipografi

- `h1–h6` taban ağırlığı **700** (`@layer base`) — Nunito sahiplenilir; 449 `font-semibold`
  tekdüzeliğinin ilacı.
- Boyut ölçeği (`--text-*`) bu adımda **DEĞİŞMEZ** (yerleşim riski — ekran adımının işi).

### D. Değişmeyen

Boşluk, köşe, gölge token'ları; semantic/accent/class aileleri; `natural-on-accent`/
`natural-overlay`/`danger-solid` tema-bağımsız kalıpları.

## Kalite kapıları (hepsi zorunlu)

- [ ] Değişen/yeni her token'ın `.dark` durumu bilinçli (override VAR ya da "bilinçli yok" yorumu)
- [ ] kontrast.test.ts: çam/süt, çam-sidebar/foreground, item-active, bal, yoklama blokları (beyaz etiketle) AA çiftleri
- [ ] `npm run build` hatasız; vitest (design-guard dahil) yeşil
- [ ] Bundle boyutu ölçülüp raporlanır (JS bütçesi 260 KB, boşluk 0.44 KB — CSS etkisi ayrıca not edilir)
- [ ] teknik-mimari.md §9.2 güncel
- [ ] app.css baş yorumu klon-üstüne-yazma kararını kaydeder

## Adım 1.5 eki (kullanıcı onayı 2026-08-18, Opus önerisi)

Sıcak zemine geçiş sonrası `natural-cream` süt ile 1.01:1 (ayırt edilemez), `natural-hover`
yeşilimsi kaldı. Onaylı düzeltme: cream `#FAF8F5` → `#F7F2E8` (süt ile 1.06), hover
`#E8EFEA` → `#F3EDE0` (1.11). Koyu karşılıkları DOKUNULMAZ. Sonuç: süt 1.00 → cream 1.06 →
hover 1.11 → border-subtle 1.17 → border 1.26 monoton sıcak merdiveni.

## Yapma

- İş mantığı / bileşen davranışı değişikliği YOK.
- Yeni npm paketi YOK. Yeni font YOK (üç aile zaten yüklü).
- Boyut ölçeği, boşluk, köşe, gölge değişikliği YOK.
- Adım 2+ işleri (patika bileşeni, mühür-rozet, dolu-blok seçici, mono kolon uygulaması) YOK.
