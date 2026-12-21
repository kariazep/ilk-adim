# 80 — G80 A6 / B2.13 Karar Kalemleri (Envanter Rev. 2) — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g80-karar-kalemleri.md` (`ed57c5ea`) ·
**Üst belge:** `docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md` §A6, §B2.13 · **Dal:** `dev` (canlı `aa9b3fed`; bu iş yerel
commit'lerde, push YOK) · **Yöntem:** brainstorming (bounded; 13 kalem kod/raporlara karşı doğrulandı, kullanıcı "Önerileri kabul") →
`fable-opus-sonnet` × 2 koşu (`wf_be43e049` Dalga A kabul tur 1 · `wf_4b040a52` D-1 kabul tur 0).

## §1 Özet

Envanter Rev. 2'nin karar bekleyen 13 kalemi kapandı: 4'ü bayat (kod zaten yapmış), 4'ü kodla kapatıldı, 5'i kararla kapatıldı/ertelendi.
**Kodla kapananlar:** (K5) storage politikalarında öğretmen/veli dalı artık yolun okul segmentini çocuk id'siyle bağlıyor — öğretmen kendi
çocuğunun id'siyle başka okulun klasörüne yazamaz/okuyamaz (DEFINER yardımcı `yol_cocuk_org_uyumlu`, 5 politika, 4 negatif pgTAP);
(K6) `egitim_yili(date)` G67'nin tek kuralı Ağustos'a hizalandı (devamsızlık uyarıları + evrak matrisi yılı artık Ağustos'ta değişir),
istemcideki bağımsız Eylül kopyası `use-dagitim.ts` tek kaynağa bağlandı; **veli portalı aidat kartı kullanıcı kararıyla BİLİNÇLİ İSTİSNA**
(Eylül–Ağustos ızgara, yıl sınırı 1 Eylül — D-1); (K7) yıl devri sihirbazında "son devir N gün önce uygulandı" uyarısı (engel değil);
(K8) `/guardians` ekranında veli telefonu/e-postası ve diğer kişi telefonu çocuk listesiyle aynı maskeli + `pii.viewed` izli gösterime geçti
(`log_pii_view` kataloğu `guardian × phone/email`, `child × contact_phone`).

## §2 Karar tablosu (plan §0 K1-K14 + D-1)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | U10 `admin-reset` aal2 | BAYAT — `manage-mfa/index.ts:402` açık `decodeJwtAal !== 'aal2'` (G38) |
| K2 | `guardians_select` `deleted_at` | BAYAT — G79 K5 |
| K3 | Tek kampüs bağsız veli sayımı | BAYAT — G58 D4/D6 (`ozet/veli.tsx`) |
| K4 | B2.13 toplam sayaç | BAYAT — G68 F2 sekme başlığı `veliSayisi` |
| K5 | Storage yol korelasyonu | **YAPILDI** — migration `20260923140000`; pgTAP 09 +2 (biri regresyon bekçisi: owner dalı zaten yabancı org'da geçmiyordu), 11 +2 |
| K6 | `egitim_yili` Ağustos | **YAPILDI** — migration `20260923150000`; pgTAP 62 #64/#65 yeni beklenti + 2, 115 +2 parite (`cari_egitim_yili` türetim dalı); `use-dagitim.ts` `defaultAcademicYear`; veri taşıma yok |
| K6-D1 | Aidat kartı | **KULLANICI KARARI 2026-09-22: "Eylül–Ağustos kalsın, yıl sınırı da Eylül"** — `aidat-karti.tsx` `ay >= 9` istisna yorumuyla; depoda kalan tek Eylül kuralı; testler Eylül beklentisiyle |
| K7 | 30 gün uyarısı | **YAPILDI** — `useDevir.sonDevir`, `devret.sonDevirYakin`, `UyariKutusu warning`, düğme kilidi yok |
| K8 | `/guardians` maskesi | **YAPILDI** — migration `20260923160000` katalog; `reveal-api` tipleri; 3 bileşen `MaskeliDeger` + `logPiiView`; `orgId` prop'u (showcase 3 çağrı dâhil); pgTAP 69 +3, 108 +1 |
| K9 | Telefon sunucu maskesi | ERTELE v1.2 → envanter C14 |
| K10 | pgAudit / toplu okuma | pgAudit → A4 🔒 isteğe bağlı; toplu okuma ERTELE |
| K11 | `audit_log` FK cascade | KARAR: `on delete set null` KALIR |
| K12 | Şoför belgeleri dört durum | KARAR: HAYIR |
| K13 | Portal daveti "yenile" | Paket E (C1) |
| K14 | Damgalar | `20260923140000` / `150000` / `160000`; CLAUDE.md damga güncellendi |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `ed57c5ea` | docs | Plan |
| `7e07ba15` | feat | Dalga A Sonnet-A — 3 migration + pgTAP 09/11/62/115/69/108 + `use-dagitim.ts`/`aidat-karti.tsx` (Opus dengeleme) + 2 test |
| `583c1150` | feat | Dalga A Sonnet-B — `useDevir.sonDevir` + uyarı, `/guardians` maskeli telefon/e-posta, `orgId` prop'u + showcase, 6 test |
| `c2e98c8c` | docs | Plan Dalga A notu + D-1 kartı |
| `a7353568` | fix | D-1 — aidat kartı Eylül istisnası (kullanıcı kararı) + 2 test Eylül beklentisi |
| (bu belge) | docs | Rapor 80 · teknik-mimari §7.2g/§7.2i/§7.2m/§7.2w/§7.2x/§19 · CLAUDE.md damga `20260923160000` · envanter Rev. 2 A6/B2.13/A4/C · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_be43e049` (A) | 7 | ≈ 1,21 M | ≈ 43 dk | 1 | Tur 0 ret: [yüksek, B] `VeliListesi`/`VeliDetaySheet`'e zorunlu `orgId` gelince `dev/showcase/veliler-section.tsx` 3 × TS2741 (kapsam dışı dosya; Opus B'ye atadı, betik "atanmamış dosya" saydı → Opus yanlış pozitif olarak kapattı) · [düşük, A] `20260923160000` rollback yorumu kesik · [düşük, A] 108 `-- 28b` numaralandırma · [orta, A → Fable] aidat ızgarası Eylül'den başlıyor (ürün kararı) · [düşük, A] 09 #44 mutasyon kapsaması yok (bilgi) |
| `wf_4b040a52` (D-1) | 3 | ≈ 0,25 M | ≈ 9,5 dk | 0 | Kabul tur 0. Opus kart düzeltmesi: dosyada '1 Eylül → yeni yıl' testi zaten vardı; iki Ağustos tarihli test Eylül beklentisine alındı (mutasyona duyarlı kaldı), yorumda Unicode '≥ 9' ile grep ölçütü korundu; vitest 158 / 158 |

## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `supabase db reset` (2.116.0) | ✓ tüm migration'lar (`20260923140000`/`150000`/`160000` uygulandı) |
| `supabase test db` | ✓ **128 dosya / 6122 test PASS** (G79: 6110; +12: 09 +2, 11 +2, 62 +2, 115 +2, 69 +3, 108 +1) — `95_g40` yeşil |
| `npm run build` · `npm run lint` | ✓ 0 / 0 (eslint `.` + `packages/shared`) |
| TAM vitest | ✓ **385 dosya / 6924 test** (G78: 6912; +12) — D-1 sonrası `parent-portal.test.tsx` yeniden yeşil (158 / 158) |
| `check:bundle` | ✓ ilk yükleme gzip **241,88 / 260 KB** (değişmedi) |
| `migration-not-in-guard` | ✓ (üç yeni migration'da `not in (select` 0) |
| Opus mutasyonları | (a) `yol_cocuk_org_uyumlu` `report_photos_insert`'ten çıkınca 11 +1 KIRMIZI · (b) `>= 9` iken 62/115 yeni assert'ler KIRMIZI · (c) katalogdan `'phone'` çıkınca 69 `lives_ok` KIRMIZI (c′: 108 #28 KIRMIZI, #29 yeşil) · (d) `gunOnce < 30` koşulu kalkınca `settings-egitim-yili` negatif test KIRMIZI · (e) `veli-listesi` telefon `onGoster` çıkınca rpc assert'i KIRMIZI · D-1: `>= 9` → `>= 8` iken iki test KIRMIZI |
| Sahiplik | A 13 dosya · B 13 + showcase (Opus ataması) · D-1 2 dosya; ortak yok; `packages/shared` + `supabase/functions` değişmedi |

## §6 Kapsam dışı / devirler

- **K9 telefon sunucu maskesi** (RPC + kolon-grant, tüm listeler) — v1.2; envanter C14.
- **K10 pgAudit** — Supabase panelinden eklenti (🔒 A4, isteğe bağlı; log saklama süresi plana bağlı). Toplu okuma loglama — dışa aktarma zaten loglanıyor (G69).
- **K13 portal daveti "yenile"** — Paket E ile (`manage-staff` `resend` dalı emsal; `create_parent_invitation` `davet_zaten_var` bugün toast).
- **Aidat kartı istisnası** — okul yılı sınırı ile aidat takvimi ayrıştı (Ağustos ↔ Eylül); veli portalında Ağustos vadeli aidat ızgarada görünür,
  Temmuz–Ağustos geçişinde okulun cari yılı ile kartın yılı bir ay farklı olabilir (bilinçli).
- **09 #44** owner-dalı assert'i migration öncesinde de yeşildi — regresyon bekçisi olarak bırakıldı (Opus bilgi bulgusu).
- **`report_photos_select`/`child_photos_select`'teki `[2]::uuid` cast'i** UUID olmayan segmentte hâlâ hata verir (mevcut davranış, yardımcı bunu
  değiştirmez; owner/admin dalı kısa devre garantisi yok) — düşük, ayrı iş değil.

## §7 Dersler

1. **Zorunlu prop eklenen bileşenin TÜM çağrı yerleri kapsama girer** — `/dev/showcase` de derlenir; `grep -rl "<VeliListesi"` plan aşamasında
   koşulmalıydı (bir düzeltme turuna mal oldu).
2. **Tek kural hizalaması ürün yüzeyini değiştirebilir** — `egitim_yili` Ağustos'a çekilince aidat ızgarasının Eylül başlangıcı görünür bir
   boşluk üretti; Opus ürün bulgusunu Fable'a taşıdı, kullanıcı kararıyla istisna kaydedildi. Hizalama kartlarına "bu türetimi kullanan
   ekranlar ne gösterir" sorusu eklenir.
3. **Rollback yorumu kopyalanıp koşulabilir olmalı** — "AYNEN devam eder" kısaltması düşük bulgu; gövde tam yazılır.
4. **pgTAP numaralandırması tek artan tamsayı** — `28b` gibi türetilmiş etiket yok; ekleme blok sonuna.
5. **Storage politikalarında `[1]`/`[2]` korelasyonu** ayrı bir DEFINER yardımcıya alınınca policy metni okunur kalır ve `children` RLS'inden
   bağımsızlaşır; UUID guard istisnayı önler.
