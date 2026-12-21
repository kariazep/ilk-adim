# SaaS Pivot Tasarım Kararları — teknik-mimari.md Uzlaştırması

**Tarih:** 2026-07-27 · **Durum:** Kullanıcı onaylı (brainstorming oturumu)
**Master doküman:** `teknik-mimari.md` (repo kökü) — tek doğru kaynak; bu spec yalnız
karar gerekçelerinin kaydıdır.

## Bağlam

Kullanıcı, ürünü tek okulluk mevcut uygulamadan (React 19 + Firestore + Express BFF,
ilkadim.netlify.app) çok kiracılı B2B SaaS'a taşıyan bir teknik mimari dokümanı yükledi
(React + Tailwind + Supabase + Netlify). Doküman mevcut durumla 7 noktada çelişiyordu;
her biri tek tek soruldu ve karara bağlandı. Revize doküman `teknik-mimari.md` olarak
yazıldı.

## Onaylı kararlar

| # | Soru | Karar | Gerekçe |
|---|---|---|---|
| 1 | Yeni ürün nerede yaşayacak? | **Aynı repo, monorepo** — `apps/web` + `packages/shared` + `supabase/`; eski uygulama kökte DONDURULDU (yalnız kritik bug fix), ilkadim sitesi yaşamaya devam eder; yeni ürün ayrı Netlify sitesine çıkar | Tarihçe/altyapı sürekliliği; ilk müşteri (kendi okul) kesintisiz |
| 2 | Tasarım sistemi? | **Görsel dil V3 sistemimizden** (natural-sage paleti, 5 tipografi ölçeği, Badge 5-tone, accent token'ları, design-guard) + **komponent mimarisi dokümandan** (Radix + cva + forwardRef + showcase + 5 grup envanteri). Font: Inter. Tema: MVP açık-tek; token'lar tema-hazır. `natural-accent` AA düzeltmesi yeni üründe doğuşta (ölçümle) | Aylarca rafine edilmiş kanıtlı kimlik + dokümanın disiplinli mimarisi |
| 3 | Kura modülü? | **MVP'ye dahil** — `applications`/`lottery_draws`/`lottery_results` tabloları, seed'li deterministik çekim (Edge Function, tek transaction), tutanak PDF, kayda dönüştürme. Başvuru girişi MVP'de personel; halka açık portal v1.1 | Ürün kimliği / satış demosu farkı (kullanıcı kararı; yalın-MVP önerisine karşı bilinçli tercih) |
| 4 | MVP kapsamı? | **Çekirdek + kura + aidat + Gemini AI asistanı** (~18 hafta). Aidat: `fee_plans`/`invoices`/`payments`, durum geçişleri Edge Function, gecikme `pg_cron`. AI: yalnız Edge Function proxy, geçmiş saklanmaz. QR kiosk → v1.1 | Aidat müdürün en büyük derdi; AI demo farkı. Netleştirme sorusuyla çelişkili multi-select düzeltildi |
| 5 | Push temposu? | **Aşama-sonu toplu push** — aşama boyunca yalnız yerel commit (SDD gereği ajan yerel commit ATAR — dokümanın "ajan commit atmaz" kuralı uyarlandı); aşama kapanışında push + dev'e PR (squash); main-merge yalnız MVP kilometre taşlarında + kullanıcı onayı. İstisna: açık "şimdi push et" | 2026-07-27 toplu-push politikası + tek-disk riski + PR kapıları dengesi |
| 6 | Domain/Resend? | **Ertelendi** — MVP boyunca Supabase yerleşik e-posta + test adresleri; domain satın alma + Resend (SPF/DKIM) Hafta-17 kullanıcı adımı; ardından davet-akışı regresyonu zorunlu | Kullanıcının domain'i henüz yok; riski kabul edilmiş ve planda işaretli |

## Dokümana eklenen başlıca revizyonlar

- §7.2a (aidat SQL) + §7.2b (kura SQL) + yetki matrisi satırları + ekran envanteri
  #24–29 + veri ihtiyaçları alt bölümleri
- §9 tamamen yeniden yazıldı (bizim token aileleri; hex kaynağı eski `src/index.css`;
  kategori-etiket vs durum-rozeti ilkesi; guard 1. günden `src/**`)
- §12–13 süreç kuralları aşama-sonu toplu push + SDD/orkestrasyon/frontend-design
  eşgüdümüyle uzlaştırıldı
- §14 MVP planı 18 haftaya revize (🔒 kullanıcı adımları işaretli)
- §19 karar kaydına 2026-07-27 satırları; YENİ §20 eski-uygulama dondurma politikası
  (2026-07-24 devamsızlık spec'i geçersiz ilan edildi)

## Sonraki adım

`writing-plans` ile Aşama 0–2'nin (kurulum + veri modeli) uygulama planı yazılacak;
CLAUDE.md yeniden yazımı Aşama 0 görevlerine dahil.
