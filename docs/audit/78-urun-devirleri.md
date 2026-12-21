# 78 — G78 Ürün Devirleri: Küçük UX + Kozmetikler (Envanter Rev. 2 P4) — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g78-urun-devirleri.md` (`9c392609`, ekler `1831f3e6`, `6c1f415f`) ·
**Üst belge:** `docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md` §B1.3, B1.6, B2.3-B2.7, B2.10-B2.11, B2.14, §D P4 · **Dal:** `dev`, yerel
commit'ler (push YOK — toplu push politikası) · **Yöntem:** brainstorming (bounded; kullanıcı kapsam "hepsi" + `organization_settings`) →
`fable-opus-sonnet` × 3 koşu (A, B, D-1 — üçü de **kabul tur 0**) + Fable görsel turu (Dalga C, Playwright MCP).

## §1 Özet

Envanter Rev. 2'nin ürün devirleri kapandı. Davranış: **G66 şube dağıtımı** otomatik öneri artık "kirli" saymıyor, taslak açılınca kadro değiştiyse
"Kadro değişmiş" uyarısı; **G67 yıl devri** "Taslaktan devam et" düğmesi taslağı gerçekten geri yüklüyor (plan, kurallar, tohum, kaydedilen hash —
migration gerekmedi, `criteria`/`result_hash` zaten RLS ile okunabiliyordu); istemci kampüs eşiği yalnız aktif kampüsleri sayıyor; **onboarding**
`organization_settings` satırını RPC içinde yaratıyor (kullanıcı kararı); **denetim aktör süzgeci** 90 gün dışı yetkiliyi `p_dahil` ile e-postasıyla
gösteriyor; **manage-mfa** GoTrue `Retry-After` süresini istemciye taşıyor. Kozmetik/a11y: paket kartı düğmeleri alt hizalı dikey yığın, Okullar
tablosu okul adı tek satır (yatay kaydırma yok), denetim filtre çubuğu 1280'de tek satır + Excel düğmesi kendi satırında, mobil gün başlığı ekran
okuyucuya başlık, `/admin/system` hata kutusu Sağlık kartının yanında, cron mesajı "İşlem tamamlandı", prereg çip X 16 px. Teknik: `useOrganization.refetch`
sabit referans (exhaustive-deps istisnası 7 → 6), MFA sözlüğü kod→metin ayrımı, pgTAP 119 negatif assert fail-closed. Keşifte 6 hafıza kaydı bayat çıktı.

## §2 Karar / keşif tablosu (plan §0 K1-K19 özeti)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | BAYAT | `srSuresiDoldu` (kaynakta yok) · EF `organizationId` UUID kapısı (G60-B1) · `errorUpdatedAt` testi (var) · `assertInviteRate` Sentry asimetrisi (manage-staff'ta Sentry yok) · sessions `.or(` ikinci operand (yok) · pgTAP 100 #10 (totolojik değil) · "6 istisna" aslında 7 |
| K2/K3 | G66 `kirli` + `result_hash` | `calistirOneri` `kirli:false` (yalnız `tasi()` true); `acilanHash` + `kayitliSonuctanFarkli`; `oneri-adimi` UyariKutusu "Kadro değişmiş"; `kapsamaDon` `acilanHash`'i korur (K19-c) |
| K4 | G67 taslaktan devam | `ROLLOVER_SELECT` + `criteria,result_hash`; `taslaktanDevam()` plan (`kaynakAd` roster'dan) / kurallar / seed / taslakId / `kaydedilenHashRef`; düğme kablosu testi (K19-b, Opus mutasyon e) |
| K5 | Aktif kampüs eşiği | `aktifKampusler = locations.filter(isActive)`; `planSatiriEkle` + doğrulama; B8 yorumları |
| K6 | `useOrganization.refetch` | `useCallback` (yerel `queryRefetch`, eslint-plugin-react-hooks 7 uyumu); `organization-suspended` istisnası kalktı (7 → 6; kalan 6 gerekçeli veri kaybı korumaları) |
| K7 | MFA sözlüğü | `MFA_METIN.hizSiniriBaslik` kardeş anahtar |
| K8/K19-a | pgTAP 119 #42 | Dalga A `coalesce` biçimi psql ile **no-op** kanıtlandı (pgTAP `isnt` = `IS DISTINCT FROM`, NULL geçer); Dalga B `ok(v is not null and v <> 21)` — mutasyonda `not ok 42` |
| K9-K12, K14, K15, K17 | Kozmetik/a11y | plans `h-full` + `mt-auto flex-col` + `w-full` · organizations `min-w-40` + `whitespace-nowrap` · audit `grid xl:grid-cols-5` + Excel düğmesi `flex justify-end` · `<li role="presentation"><h3>` · system hata kutusu tek hücre · `cronMesajEtiketi` + `mesajTamam` · çip `size-4 rounded-full p-0` |
| K13 | `?aktor=` 90 gün dışı | Migration `20260923100000_g78_aktor_dahil.sql` `admin_list_audit_actors(p_dahil uuid default null)` (eski imza drop, UNION, üçlü revoke + grant) + pgTAP 121 (4); istemci `fetchAuditActors(dahil?)`, `auditActors(dahil)`, `placeholderData: keepPreviousData` (D-1) |
| K16 | manage-mfa `Retry-After` | `gotrue()` `retryAfterSec`; `over_request_rate_limit` → 429 `{hiz_siniri, retryAfterSec}`; istemci eşlemesi G65 T1'de mevcut |
| K18 | Onboarding `organization_settings` (kullanıcı kararı) | Migration `20260923110000_g78_onboarding_organization_settings.sql`: `create_organization_with_setup` üyelik satırından sonra `coalesce(nullif(v_year,''), cari_egitim_yili(v_org_id))`, `updated_by = v_user`; pgTAP 122 (3) |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `9c392609` / `1831f3e6` / `6c1f415f` | docs | Plan + Dalga A/B/C notları + D-1 kartı |
| `08ce4004` | fix | Dalga A Sonnet-A — G66 kirli/result_hash + `useOrganization.refetch` |
| `4e573134` | feat | Dalga A Sonnet-B — G67 taslaktan devam + aktif kampüs + MFA sözlüğü + pgTAP 119 (ilk biçim) |
| `f772147d` | fix | Dalga B Sonnet-A — plans/organizations/system/cron + prereg çip + egitim-yili testi + kapsamaDon |
| `379c3a5f` | feat | Dalga B Sonnet-B — aktör `p_dahil` migration + onboarding `organization_settings` migration + a11y + pgTAP 119 fail-closed + Retry-After |
| `a6a531ab` | fix | D-1 — `min-w-40`, düğme yığını, `keepPreviousData`, Excel düğmesi |
| `fbb8b812` | test | D-2 — `yil-devri.spec.ts` cari yıl kartı kaynağı `kaynakAyar` (merge öncesi e2e `35698989711` 18/19 kırmızısı; `wf_e4709a23`) |
| `ee7ba289` | test | D-3 — `helpers/kurulum.ts` `cariEgitimYili()` Ağustos kuralı (Opus D-2 keşfi: takvim yılı tarih bombası; `wf_c57c0e1d`) |
| (bu belge) | docs | Rapor 78 · teknik-mimari §7.2v/§7.2w/§7.2z/§19 · CLAUDE.md damga `20260923110000` · envanter Rev. 2 · plan D-1 notu · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_6caba85e` (A) | 4 | ≈ 0,73 M | ≈ 30 dk | 0 | Opus keşif: `tasi`, `calistirOneri`, top-level `oneri`, yeni `tests/features/use-organization.test.tsx`; 3 orta + 2 düşük → K19 |
| `wf_d64ff232` (B) | 4 | ≈ 0,85 M | ≈ 31 dk | 0 | 5 mutasyon; `db reset` + `test db` 127 / 6093; orta: `keepPreviousData` → D-1 |
| `wf_09423dd3` (D-1) | 4 | ≈ 0,37 M | ≈ 9 dk | 0 | 3 mutasyon; 2 düşük süreç notu |
| **Toplam** | 12 | **≈ 1,96 M** | ≈ 70 dk | — | + Fable brainstorming/keşif, görsel tur (2 oturum), docs |

## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `npm run build` | ✓ 811 ms |
| `npm run lint` | ✓ 0 |
| `check:bundle` | ✓ 241,88 / 260 KB (G77: 241,85; +0,03) |
| TAM `vitest run` | ✓ 385 dosya / **6912** test (G77: 384 / 6886; +1 dosya, +26 test) |
| `supabase db reset` + `test db` (Dalga B) | ✓ 27 migration; 127 dosya / 6093 test PASS (07, 95, 119, 121, 122 dahil) |
| `deno check manage-mfa` | ✓ 0 |
| exhaustive-deps istisnası | 6 (kisiler-bolumu, kisi-duzenle-dialog, enroll-dialog, lottery-form-dialog, gelisim-sekmesi, portal/parent/bugun — gerekçeli) |
| Görsel tur (Dalga C + D-1 tekrarı, 1280 koyu + 375 denetim; 11 görüntü `.playwright-mcp/g78-*.png`) | K2 ✓ onay yok (0/3) · K3 ✓ Can `left` → "Kadro değişmiş" (aynı kadroda yok) · K4 ✓ "Lale G78" + Kaynak sütunu · K9/V-3 ✓ 4 kart alt hizalı, dikey tam genişlik · K10/V-1 ✓ 990/990, kaydırma yok · K11/V-2 ✓ 5 alan tek satır, Excel düğmesi ızgara dışı sağda · K12 ✓ 375'te 3 `heading level 3`, listitem 3 · K13 ✓ `?aktor=<100 gün>` e-posta · K14 ✓ hata kutusu yan hücrede (fetch yaması + 70 s) · K15 ✓ "İşlem tamamlandı" 1, ham 0 · K17 atlandı (ön kayıt kodu fikstürü yok; birim test) |
| Opus mutasyonları | A: a/b/c/d KIRMIZI (+e yeşil kaldı → K19-b) · B: a/b/c/d/e KIRMIZI (d: eski biçim `ok 42`, yeni `not ok 42`) · D-1: a/b/c KIRMIZI; hepsi sha256 geri alma |

## §6 Kapsam dışı / devirler

- **Kalan 6 `eslint-disable react-hooks/exhaustive-deps`** — form reset/veri kaybı gerekçeli; bilinçli.
- **B2.13 G68 F2 karar kayıtları** (telefon maskesi gösterimi, toplam sayaç, daveti yenile) — ürün isterse.
- **B2.14 keşif kalanları (düşük, bilinçli):** `get_my_suspended_orgs` sorgusu `guards.tsx` içinde (yaprak modüle taşıma) · MFA profil Vazgeç `faktorTazele` kalıbı · `SheetContent` `aria-describedby` (Radix uyarısı yalnız Description'sız tüketicilerde).
- **G67:** "Taslaktan devam et" yalnız cari yıl `draft` kaydını geri yükler; `RolloverSummary` `result`i geri yüklemez (öneri tohumdan yeniden üretilir — aynı kadroda aynı sonuç). Roster değiştiyse mevcut "kaydetmeden uygulama" hash kapısı devreye girer.
- **G66:** "Seçili sınıfları yeniden dengele" modunda bir çocuğun sınıfını değiştirmek sonucu (dolayısıyla hash'i) değiştirmez — uyarı yalnız kadro (çocuk kümesi) değişince çıkar; bilinçli.
- **K17 prereg çip:** görsel ölçüm yapılmadı (halka açık ön kayıt kodu fikstürü yok); `prereg-sihirbaz.test.tsx` sınıfı doğrular.
- **Tur fikstürleri** (yerel DB; bir sonraki `db reset` siler): `tur-admin-g78@ornek.test`, `tur-eski-admin-g78@ornek.test`, 3 `audit_log` satırı, "G78 tur taslağı" dağıtımı, "Lale G78" yıl devri taslağı.
- **Envanter Rev. 2 kalan kod borcu:** B3.* (P5 SQL) · B4.4/B4.6/B4.7 (kapsam dışı) · B2.13.

## §7 Dersler

1. **pgTAP `isnt(NULL, x)` GEÇER** (`IS DISTINCT FROM` semantiği) — negatif assert fail-closed olacaksa `ok(v is not null and v <> x)`; `coalesce(-1)` çare değil. Opus psql ile her iki biçimi mutasyonda ölçtü.
2. **Bekçi/mutasyon "önce kırmızı" kartlarda kapsam dışı kaynak dosya:** kablo testi (egitim-yili) kırmızıya ancak Opus mutasyonuyla düşer — plan "kırmızı kanıtı Opus'ta" diye yazmalı (Opus kartı düzeltti).
3. **`queryKey` seçime bağlıysa `placeholderData: keepPreviousData`** şart; aksi hâlde Select seçim anında boşalır (Opus B orta).
4. **Tailwind `min-w-*` `td`'de içerik kutusuna uygulanır** (render = değer + padding); tablo genişliği kart genişliğiyle `getBoundingClientRect` ile ölçülür.
5. **Liste içinde başlık a11y kalıbı:** `<li role="presentation"><h3>` — `listitem` sayısı sabit kalır, başlık duyurulur; `<h3 role="presentation">` başlığı siler.
6. **Görsel turda hata durumu:** `window.fetch` yaması + otomatik yenileme penceresini beklemek (70 s) route.abort'suz çalışır.
7. **"Yeniden dengele" hash semantiği:** kadro testi için sınıf değiştirmek yetmez, çocuk kümesi değişmeli (status `left`).
8. **Onboarding yan tabloları RPC içinde:** EF'e DB yazımı eklemek yerine `create_organization_with_setup` gövdesi genişletildi (pgTAP ile test edilebilir, ACL aynen).
9. Maliyet: 19 kalem / 3 koşu ≈ 1,96 M — ürün devirlerini "çekirdek + kozmetik" iki dalgaya bölmek Opus keşfini ilk dalgada yoğunlaştırdı (K19 bulguları ikinci dalgada bedava kapandı).
10. **Ürün davranışını değiştiren RPC (K18) e2e beklentisini de değiştirir** — birim/pgTAP yeşilken tam e2e paketi ancak merge öncesi elle koşuda kırmızıya düştü; `workflow_dispatch` e2e sürüm kapısıdır (K8 dersiyle tutarlı). **Fikstür tarih varsayımı takvimle değil iş kuralıyla üretilir** (`cariEgitimYili()`); aksi hâlde spec Ocak–Temmuz'da kırılır ve Eylül'deki CI bunu göremez.

## §8 Merge öncesi ek (2026-09-22) — D-2 / D-3

PR #129 için elle koşulan tam e2e paketi (`35698989711`) 19 spec'ten birini kırdı: `yil-devri.spec.ts:168` "türetildi" bekliyordu; K18 (onboarding RPC'si `organization_settings` satırını yazıyor) sonrası taze okulda `useCariYil` kaynağı `ayar` olduğundan kart "Ayarlardan" gösteriyor — ürün doğru, spec bayat. **D-2** (`wf_e4709a23`, 3 ajan, tur 0; commit `fbb8b812`): beklenti `kaynakAyar`, mutasyon kanıtı eski beklenti KIRMIZI. Opus denetimi kapsam dışı bulgu yazdı: `helpers/kurulum.ts` `yeniOkulKur` `academic_year`'ı takvim yılından (`YYYY-(YYYY+1)`) üretiyordu; K18'den sonra `organization_settings` fikstürün gönderdiği değerle doğduğundan Ocak–Temmuz'da yil-devri/roster/sube-dagitimi beklentileri kırılırdı. **D-3** (`wf_c57c0e1d`, 3 ajan ≈ 0,26 M, tur 0; commit `ee7ba289`): `cariEgitimYili()` (Europe/Istanbul; ay ≥ 8 → `YYYY-(YYYY+1)`, değilse `(YYYY-1)-YYYY` — `@shared/onboarding` `defaultAcademicYear` ve DB `cari_egitim_yili` ile aynı kural), `sinifEkle` varsayılanı da aynı; `varsayilanDonem` (kura dönemi) ve yaş hesabı aynen. Yeniden koşu: push CI `35701284291` + PR CI `35701287627` + e2e `35701284053`/`35703221134` yeşil (19/19) → merge `aa9b3fed` → deploy `35704096440` yeşil ilk denemede. Sürüm satırı teknik-mimari §19; kullanıcı checklist'i `docs/superpowers/checklists/2026-09-22-surum-g75-g79-deploy-kullanici-adimlari.md`.
