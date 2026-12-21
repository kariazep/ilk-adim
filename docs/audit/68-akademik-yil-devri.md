# 68 · Akademik Yıl Devri — Kapanış Raporu (G67)

**Tarih:** 2026-09-18 · **Dal:** `dev` (push: bkz. §4 bulut satırı) ·
**Spec:** `docs/superpowers/specs/2026-09-17-g67-akademik-yil-devri-design.md` (Rev. 1: §2 mezun formülü tek tanım, §4 kura dönemi notu; Rev. 2: devret kilidi notu) ·
**Plan:** `docs/superpowers/plans/2026-09-17-g67-akademik-yil-devri.md` (Dalga A, B, C, D, D-1, D-2, E) ·
**Üst belge:** yol haritası Faz 8 madde 8.1 ← `teknik-mimari.md` §11.1 #37, §7.3 (`organization_settings` ertelenmişti), §15.1 v1.1 ·
**Mimari:** teknik-mimari.md §7.2w (YENİ) / §7.2c (`org.settings_updated`, `academic_year.rolled_over`, `child.status_changed`) / §7.3 / §11.1 #37 / §15.1 / §19 ·
**Yöntem:** `fable-opus-sonnet` × 7 koşu (A, C, D-1, D-2 kabul tur 0; B kabul tur 1; D 3 tur RET → yükseltildi — test doğru, ürün kusuru). Toplam alt-ajan
maliyeti ≈ 5,76 M token / 30 ajan / ≈ 4,1 saat (§3). Kullanıcı kararları: K1 (a) dört adımlı tek sihirbaz · K2 (b) `organization_settings` · K3 (a) yaş kuralı
otomatik + elle · K4 (a) atomik RPC, geri alma yok · görsel tur (a) hepsini kapat.

## §1 Özet

Okul yılını tek sihirbazla devreder: cari yılın sınıfları yeni yıla kopyalanır (düzenlenebilir), çocuklar yaş kuralıyla terfi/mezun/sınıfsız önerilir,
elle düzeltilir, önizlenir ve tek atomik RPC ile uygulanır; okulun cari eğitim yılı artık org-düzeyi bir ayardır.

| # | Kalem | Sonuç |
|---|---|---|
| A | SQL | `organization_settings` (üye okur, `save_organization_settings` RPC, audit) · `academic_year_rollovers` · `cari_egitim_yili` · `get_rollover_roster` / `save_academic_year_rollover` / `apply_academic_year_rollover` (danışma kilidi, kapasite + yaş grubu sunucuda, öğretmen kopyası, settings ilerletme, 3 denetim eylemi); migration'lar `20260917140000` + `20260917150000`; pgTAP 114 (21) + 115 (78) |
| B | Ortak modül + veri katmanı | `@shared/yil-devri` (`devirOner`, `devirKarariUygunMu`, `devirOzetle`, `devirHash`, `devirReferansTarihi`; G66 motoru yeniden kullanıldı) · `features/academic-year/{api, messages, use-cari-yil}` · cari yıl tüketicileri (sınıf formu, şube dağıtımı, kura dönemi `cari + 1`) |
| C | Ekran | `/settings/okul/egitim-yili` — cari yıl kartı, 4 adımlı sihirbaz (plan tablosu → kararlar → önizleme/onay → sonuç), devir geçmişi, `useDevir`, 13. ayar yönlendirmesi, showcase; C1 sınıf formu cari yıl senkronu |
| D | e2e | `yil-devri.spec.ts` (okul → sınıf + 3/4/6 yaş çocuk → plan → 2 terfi + 1 mezun → uygula → DB kanıtı → kart/geçmiş) · `ayarlar-yonlendirme` 13 çift · `kurulum.ts` +2 okuyucu — **e2e ürün kusurunu yakaladı** (sonuç ekranı yanlış yıl), Opus 3 tur ret → yükseltme |
| D-1 | Görsel tur + e2e bulguları | B1 kampüssüz plan satırı (SQL) · B2 kaydetmeden uygulama (hash) · B3 sonuç yılı (devrin `to_year`'ı) · B4 yeni devirde plan yeniden dolar · B5 diyalog kapanır · B6 geçmiş invalidasyonu + bayat taslak temizliği · B7 bölüm kartları · B8 tek kampüs varsayılanı · B9 tek yıl kuralı (Ağustos) |
| D-2 | Artıklar | ayar kabuğu testleri 3 → 4 sayfa · çok kampüslü okulda kampüssüz satır `gecersiz_girdi` + hook doğrulaması · `cari_egitim_yili(p_org, p_bugun)` ile gerçek pgTAP türetim testi |

## §2 Commit tablosu (`dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `353188fc` | docs | Spec + plan |
| `9205bbd9` | feat | Dalga A: SQL (2 migration, pgTAP 114/115, katalog +3) |
| `3456f069` | docs | Plan A notu + A1 |
| `10c73492` | feat | Dalga B: `@shared/yil-devri`, api/messages/useCariYil, tüketiciler, A1 |
| `5b5dd274` · `d2ccf195` | docs | Spec Rev. 1 + plan B notu + C1 |
| `5d1b361c` | feat | Dalga C: sayfa + sihirbaz + hook + rota kaydı + C1 |
| `74615d86` | docs | Plan C notu |
| `83857a76` | test | Dalga D: e2e (bilinçli kırmızı: ürün kusuru) |
| `97ad9492` · `847d238d` | docs | Plan D notu + D-1 planı |
| `e2e6090e` | fix | Dalga D-1: B1-B9 |
| `b997ccee` | docs | Plan D-1 notu + D-2 |
| `d04c0b8d` | fix | Dalga D-2: ayar testleri 4 sayfa, çok kampüs guard, `cari_egitim_yili(p_org, p_bugun)` |
| (bu commit) | docs | Rapor 68, teknik-mimari §7.2w/§7.3/#37/§15.1/§19, CLAUDE.md damga, yol haritası, spec Rev. 2, plan E notu |

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G67-A | `wf_a2d4413e-9da` | 4 | ≈ 0,88 M | 42,2 dk | kabul, tur 0 | düşük ×4 → A1 (`cari_egitim_yili` üyelik kapısı, uuid cast, `v_keys`; `destek_yazma_bekci` dersi) |
| G67-B | `wf_f3b75223-4db` | 7 | ≈ 1,29 M | 46,4 dk | kabul, **tur 1** | tur 0 RET yüksek: `use-dagitim` cari yıl senkron kilidi; tur 1 orta: sınıf formu `defaultValues` → C1; düşük: kura dönemi semantiği (spec Rev. 1), spec §2 çelişkisi |
| G67-C | `wf_9b683b25-326` | 4 | ≈ 1,07 M | 54,8 dk | kabul, tur 0 | orta: bekçi (g) e2e 13. çift → D; düşük ×4 (taslaktan devam yalnız etiket) |
| G67-D | `wf_6629f1c7-446` | 7 | ≈ 1,01 M | 42,7 dk | **3 tur RET → yükseltildi** | yüksek: sonuç ekranı yanlış yıl (ürün) — test doğru; düşük: Ağustos/Eylül türetim ayrışması, devret kilidi semantiği |
| G67-D1 | `wf_7058e54d-587` | 4 | ≈ 0,95 M | 43,1 dk | kabul, tur 0 | orta ×2 → D-2 (ayar kabuğu testleri, çok kampüs null); düşük: pgTAP 25 totolojik |
| G67-D2 | `wf_01ccc020-109` | 4 | ≈ 0,56 M | 18,9 dk | kabul, tur 0 | düşük ×2 (§5 #6) |

Toplam: 30 ajan, ≈ 5,76 M token, ≈ 248 dk (4,1 saat). Ret: B tur 0, D ×3 (yükseltme).

## §4 Kapanış kapısı (Fable, 2026-09-18)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga) |
| Tam vitest | **346 dosya / 6301 test** yeşil |
| pgTAP (`db reset` + `test db`) | **120 / 5777 PASS** (114 `plan(21)`, 115 `plan(78)`) |
| `vite build` · `check:bundle` · `check:headers` | temiz; ilk yükleme 247,74 / 260 KB; `/settings/okul/egitim-yili` lazy chunk ≈ 29 kB (gzip 7,9) |
| e2e | `yil-devri` (3,3 s) · `sube-dagitimi` · `ayarlar-yonlendirme` (13 çift) yeşil |
| Görsel tur | 1280/375 × açık/koyu, `.playwright-mcp/g67/01-14`: sayfa, plan tablosu + doğrulama, karar kartları + kilitli `Select`, Mezun bölümü, önizleme, onay, sonuç, geçmiş, taslak; konsol temiz (ürün kusurları D-1'de kapandı) |
| Bulut | push `08b63767`+`fded46ae` (17 commit) → CI `35304457629` **yeşil** (03:46 → 04:05) → otomatik e2e `35305620033` aynı dakika (K8) **12 / 12 yeşil** (2,4 dk; `yil-devri` dahil) |

## §5 Kapsam dışı devirler

1. **Taslaktan devam yalnız etiket:** `RolloverSummary` `criteria`/`result` taşımıyor; "Taslaktan devam et" kullanıcıyı adım 1'den başlatır. G66 D kalıbıyla `criteria` + tam geri yükleme ayrı iş.
2. **Devret kilidi semantiği:** uygulama cari yılı ilerlettiği için `uygulanmis_devir_var` kilidi yalnız aynı `from_year` için ikinci denemede görünür; art arda iki devir mümkün (bilinçli — yeni yıl için devir meşru). İstenirse "son devirden 30 gün geçmedi" uyarısı.
3. `public.egitim_yili(date)` (G24 devamsızlık şablonu) hâlâ Eylül eşiği; G67 tek kuralı Ağustos. Farklı amaç; hizalanması ayrı karar.
4. Devir geri alma (K4 karar), eski yıl sınıflarının arşivi, aidat/borç etkileri, kura başlatma, veli bildirimi (spec §6).
5. Onboarding'de `organization_settings` satırı yaratılmıyor (türetim yeter; ilk devir/elle kayıt yaratır).
6. (Opus D-2, düşük) `use-devir.ts` B8 yorumu bayat (sunucu artık çok kampüste null'ı reddediyor); istemci kampüs eşiği `useLocations` (tüm kampüsler) ile sayarken sunucu yalnız `is_active` sayıyor — pasif kampüsü olan okulda istemci 'Kampüs seç' der, sunucu kabul ederdi; hizalama küçük iş.

## §6 Dersler

- **e2e'nin ürün kusurunu yakalaması süreç başarısıdır:** Sonnet assert'i gevşetmedi, Opus üç tur "test doğru, ürün yanlış" diyerek yükseltti; Fable D-1'de kapattı.
- **Sonuç ekranı işlemin kendi değerinden beslenmeli:** `invalidateQueries` sonrası canlı sorgu (roster) yeni cari yıla ilerledi; `toYear` apply öncesi yakalanmalı.
- **Kaydetmeden uygulama tuzağı:** `kirli` bayrağı yalnız elle taşımayı ölçüyordu; hash karşılaştırması (`devirHash` ≠ kaydedilen) tek güvenilir ölçüt.
- **Tek türetim kuralı:** istemci Ağustos, SQL Eylül eşiği ayrışmıştı — kural bir yerde tanımlanıp diğerleri ona hizalanmalı; pgTAP'te türetim fonksiyonu tarih parametresiyle gerçek çağrıyla test edilir (totolojik assert tuzağı).
- **`set_location_default` yalnız tek kampüste doldurur** — null kampüs çok kampüslü okulda NOT NULL ihlaline döner; DEFINER RPC'ler bunu açık kodla karşılamalı.
- **Opus hedefli kapısına ayar kabuğu testleri de girmeli:** yeni ayar sayfası "Okul" grubunun link sayısını değiştirdi; tam vitest Dalga E'de yakaladı (G66 D-2 dersinin tekrarı — bekçi listesi genişletildi).
- **`useForm` `defaultValues` ilk render'ı yakalar;** geç gelen ayar değeri `setValue`/`reset` ister.

## §7 Belge etkileri

teknik-mimari §7.2w (YENİ) · §7.3 (`organization_settings` ertelenmiş listeden çıktı) · §11.1 #37 ✅ · §15.1 v1.1 · §19 satırı · CLAUDE.md damga `20260917150000` ·
yol haritası 8.1 KAPANDI · spec Rev. 2 · plan E notu · hafıza `g67-akademik-yil-devri` + `kalan-isler-yol-haritasi`.
