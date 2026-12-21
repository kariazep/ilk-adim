# 67 · Şube Dağıtımı Ekranı — Kapanış Raporu (G66)

**Tarih:** 2026-09-17 · **Dal:** `dev` (push: bkz. §4 bulut satırı) ·
**Spec:** `docs/superpowers/specs/2026-09-17-g66-sube-dagitimi-design.md` (§0 keşif, §1 K1-K4 / F1-F7, §2 algoritma, §3 RPC sözleşmeleri, §4 ekran, §5 testler, §6 kapsam dışı) ·
**Plan:** `docs/superpowers/plans/2026-09-17-g66-sube-dagitimi.md` (Dalga A, B, C, D, D-1, D-2, E) ·
**Üst belge:** yol haritası Faz 8 madde 8.5 ← `teknik-mimari.md` §15.1 v1.1 "şube dağıtımı ekranı", §19 2026-08-02 "şema şimdi, ekran/algoritma v1.1" ·
**Mimari:** teknik-mimari.md §7.2v (YENİ) / §7.2c (`distribution.applied`, `child.class_assigned`) / §11.1 #25e / §19 ·
**Yöntem:** `fable-opus-sonnet` × 6 koşu (A, B, D, D-1, D-2 kabul tur 0; C kabul tur 1). Toplam alt-ajan maliyeti ≈ 4,1 M token / 25 ajan / ≈ 173 dk (§3).
Kullanıcı kararları: K1 (a) dengeli öneri + elle düzeltme + uygula · K2 (b) kapasite ve yaş grubu SERT · K3 (c) iki mod · K4 (a) kura kuralları aç/kapa, motora dokunmadan ayrı saf modül · görsel tur (a) hepsini kapat.

## §1 Özet

`/branches` artık gerçek sayfa: kura sonrası (ya da yıl içinde) sınıfsız çocukları sınıflara dengeli yerleştiren üç adımlı sihirbaz.

| # | Kalem | Sonuç |
|---|---|---|
| A | SQL | `get_distribution_roster` (aktif çocuklar + aile anahtarı `min(guardian_id)` + sınıflar; kampüs `current_location_ids` kapısı) · `save_distribution` (taslak, criteria/result şekil denetimi, `applied` satır güncellenemez) · `apply_distribution` (danışma kilidi, kapasite + yaş grubu sunucuda yeniden doğrulama, yalnız değişen satırlar, mükerrer `child_id` reddi, denetim `distribution.applied` + `child.class_assigned`); migration `20260917120000`; pgTAP 113 |
| B | Ortak modül | `@shared/class-distribution.ts` — tohumlu (`lotteryShuffle`), skor 5000·özel eğitim aşımı + 1000·cinsiyet + 500·kova + 100·doluluk; `dagitimOner`, `tasimaUygunMu`, `sonucHash`, `seedUret`; `@shared/yas-grubu.ts` (SQL deseniyle parite); `features/distribution/api.ts` + `messages.ts`; menü "Şube Dağıtımı" (`class.manage`) |
| C | Ekran | `features/distribution/` — `useDagitim` durum makinesi, `KapsamAdimi` / `OneriAdimi` (`SinifKarti`, `YerlesemediListesi`) / `SonucAdimi` / `TaslakListesi`, `routes/branches.tsx` (lazy; yetkisiz durumu sayfada), showcase bölümü; 37 test |
| D | e2e + taslak | `e2e/sube-dagitimi.spec.ts` (okul → kapasite 1+1 iki sınıf → 3 sınıfsız çocuk → 2 yerleşti 1 yerleşemedi → uygula → DB kanıtı); `kurulum.ts` `sinifEkle` kapasite/yaş grubu seçenekleri + `cocukSiniflariniGetir`; taslak açınca `criteria` tam geri yüklenir |
| D-1 | Görsel tur bulguları | T-1 kaydet toast'u · T-2 "Kapsama dön" (kirli iken onay) · T-3 sayaç tanımı: `yerlesen` = sınıfsızdan sınıfa, `degisen` = sınıftan sınıfa (migration `20260917130000`, pgTAP 113 `plan(42)`, e2e `sonuc(2,0)`) · T-4 taslak "Aç" → aynı tohumla öneri + adım 2 · T-5 uygulanmış taslak "Uygulandı" rozeti + "Kopya olarak aç" |
| D-2 | Bekçi | `branches.test.tsx` `use-locations` mock'u kanonik `importOriginal` kalıbına (Dalga C artığı; `use-locations-mock-bekcisi` yeşil) |

## §2 Commit tablosu (`dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `3b8228f7` | docs | Spec + plan |
| `2f176f2f` | feat | Dalga A: 3 RPC, pgTAP 113 (39), yaş grubu paritesi, audit kataloğu |
| `0d3c10cd` | docs | Plan A notu + B0 artıkları |
| `0a3043dd` | feat | Dalga B: `@shared/class-distribution`, api + metinler + menü; B0 (tek yaş grubu literali, criteria anahtarları, mükerrer `child_id`, kayıt türü etiketi) |
| `136c02dd` | docs | Plan B notu |
| `eb4ca639` | feat | Dalga C: sihirbaz `/branches` (Opus tur 0 Radix Select bulguları tur 1'de kapandı) |
| `d040120c` | docs | Plan C notu |
| `3ef725b8` | test | Dalga D: e2e + `kurulum.ts` + taslak `criteria` geri yükleme |
| `28b9b436` | docs | Plan D notu + görsel tur özeti |
| `5359b8fd` | docs | Plan D-1 |
| `5d3e4b68` | fix | Dalga D-1: T-1..T-5 (migration `20260917130000`) |
| `7cfc205a` | docs | Plan D-1 notu + D-2 |
| `351ca504` | test | Dalga D-2: `branches.test.tsx` mock kalıbı |
| (bu commit) | docs | Rapor 67, teknik-mimari §7.2v/#25e/§15.1/§19, CLAUDE.md damga, yol haritası, plan E notu |

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G66-A | `wf_ea96eefe-227` | 4 | ≈ 0,77 M | 45,4 dk | kabul, tur 0 | düşük ×4 → B0 (tek yaş grubu literali, criteria anahtar denetimi, mükerrer `child_id`, kayıt türü etiketi) |
| G66-B | `wf_b48667de-cbb` | 4 | ≈ 0,80 M | 31,4 dk | kabul, tur 0 | süreç: api testi kırmızı-önce kanıtı; düşük ×2 |
| G66-C | `wf_be9bbbeb-fae` | 6 | ≈ 1,14 M | 47,0 dk | kabul, **tur 1** | tur 0 RET: yüksek ×2 (Radix `Select` boş dize: kampüs seçici + yerleşemedi seçici) + düşük ×1 → tur 1'de kapandı; tur 1 düşük: `DistributionDraft` `criteria` taşımıyor → Dalga D |
| G66-D | `wf_f56ebb03-55b` | 4 | ≈ 0,62 M | 25,8 dk | kabul, tur 0 | orta (kapsam dışı): onay/sonuç sayaç tanımı farkı → D-1 (T-3); düşük ×2 |
| G66-D1 | `wf_6d9b0169-8de` | 4 | ≈ 0,59 M | 19,8 dk | kabul, tur 0 | düşük ×3 (§5 #1-#3) |
| G66-D2 | `wf_1dfc923a-fef` | 3 | ≈ 0,22 M | 3,9 dk | kabul, tur 0 | — |

Toplam: 25 ajan, ≈ 4,14 M token, ≈ 173 dk. Ret: 1 (C tur 0).

## §4 Kapanış kapısı (Fable, 2026-09-17)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga) |
| Tam vitest | **337 dosya / 6186 test** yeşil (D-2 sonrası; D-1 kapısında 1 kırmızı = bekçi, D-2 ile kapandı) |
| pgTAP (`db reset` + `test db`) | **118 / 5678 PASS** (113 `plan(42)`) |
| `vite build` · `check:bundle` · `check:headers` | temiz; ilk yükleme 247,59 / 260 KB; `/branches` lazy chunk 33,32 kB (gzip 10,07) |
| e2e `sube-dagitimi` | yeşil (2,6 s; Opus 3 + Fable 2 koşu) |
| Görsel tur | 1280/375 × açık/koyu, `.playwright-mcp/g66/01-20`: kapsam, öneri, kilitli `Select` (+ sebep), yerleşemedi, onay, sonuç, taslak listesi/aç/kopya, yetkisiz — konsol temiz, 375'te yatay taşma yok; D-1 düzeltmeleri tarayıcıda yeniden doğrulandı (toast, Kapsama dön, Aç → adım 2, "0 öğrencinin sınıfı değişti", Uygulandı rozeti, kopya) |
| Bulut | push `c76a40f5..71ee625e` (14 commit) → CI `35234432546` **yeşil** (14:34 → 14:57) → otomatik e2e `35237051891` aynı dakika başladı (K8) — **10 / 11**: `sube-dagitimi` dahil 10 yeşil, `kura-kabul` KIRMIZI (K9 tekrarı; G65'in eklediği edge-runtime log adımı kök nedeni verdi: `lottery-report` isolate'i "CPU time soft/hard limit reached → request has been cancelled by supervisor" → 546; §5 #9) |

## §5 Kapsam dışı devirler

1. `DISTRIBUTION_METIN.kapsamaDonOnay.vazgec` ölü anahtar — `ConfirmDialog` vazgeç metnini `UI_METIN.confirmDialog.vazgec`'ten alır; kaldırılabilir (düşük, Opus D-1).
2. Taslak "Aç" sonrası otomatik öneri `kirli: true` bırakıyor → hiç elle taşıma yapılmamışken "Kapsama dön" onay soruyor; `kirli` yalnız elle taşımada `true` olmalı (düşük, Opus D-1).
3. `applied` + `criteria` dolu taslak kesişimi (kopya + otomatik öneri birlikte) birim testte yok; tarayıcıda doğrulandı (§4), test yazılabilir (düşük, Opus D-1).
4. `DistributionDraft` `result` taşımıyor — taslak açılınca öneri roster + tohumdan yeniden üretilir; roster değiştiyse (`result_hash` farklı) kullanıcıya "kayıtlı sonuçtan farklı" uyarısı gösterilmiyor.
5. Zincir kardeş ilişkileri (A-B ve B-C ortak veli, A-C değil) ayrı birim sayılır (spec §6 bilinçli basitlik).
6. Öğretmen görünümü / salt-okunur taslak paylaşımı; taslak karşılaştırma; sürükle-bırak (F6 kararı).
7. `db reset` sonrası seed `locations` id'leri değişir — yerel tur fikstürleri alt sorguyla yazılır (süreç notu).
8. Faz 8 kalanlar: 8.1 akademik yıl devri · 8.4 Veliler ekranı · 8.6 export; 8.3 🔒 U3.
9. **K9-b (YENİ kanıt, 2026-09-17):** otomatik e2e `35237051891`'de `kura-kabul` "Tutanağı İndir" 90 s içinde görünmedi; edge-runtime logu 7 `lottery-report` isteğinde "CPU time soft limit reached → hard limit reached → request has been cancelled by supervisor" gösteriyor (G65 K9 tembel yükleme boot süresini kısalttı ama PDF üretiminin CPU maliyetini değil; 2 vCPU'lu runner'da eşik aşılıyor). Supabase Edge Functions'ın canlı CPU sınırı da istek başına ~2 s — büyük tutanaklarda CANLIDA da düşebilir. Aday çözümler: `embedFont` `subset:false` (glif alt kümeleme CPU ağır), daha küçük yazı tipi (Latin-ext alt kümesi), PDF'i tarayıcıda üretmek. **KAPANDI 2026-09-17 (`G65-K9b`, commit `e56f5ed9`, rapor 66 §8):** kök neden Inter'in GSUB/GPOS tabloları; özellik tablosuz 27 KB alt küme ile 60 satır 846 → 35 ms.

## §6 Dersler

- **Radix `Select` boş dize:** `value=''` hem tetikleyici hem `SelectItem` için placeholder tuzağına düşer — "tümü/yok" seçeneği depo kalıbıyla sentinel sabit (`SENTINEL_TUMU`) ya da `placeholder` ile yazılır (C tur 0'ın iki yüksek bulgusu).
- **Aynı kavramın iki sayacı spec'te tek tanımla yazılmalı:** onay diyaloğu (istemci) ile sonuç metni (sunucu) "değişen"i farklı tanımlıyordu; Sonnet-A e2e'yi gözlenen davranışa yazıp `engeller`e not düştü, Opus bağımsız doğruladı, D-1 kapattı — e2e asserts sözleşmeyi ilk turda yakaladı.
- **Opus hedefli kapısına depo bekçileri de girmeli:** `tests/shared/*-bekcisi*` (use-locations mock, design-guard, turkce-yerel) C/D/D-1 hedefli listelerinde yoktu; tam vitest bekçiyi Dalga E'de yakaladı → D-2 tek-Sonnet koşusu (0,22 M).
- **HMR ortasında alınan konsol hatası bulgu değildir:** Sonnet-B `use-dagitim.ts`'i düzenlerken dev sunucusu ara sürümü yükledi (`criteria.locationId` / "hooks order"); commit'li kodda yeniden üretilmedi.
- **Tek-Sonnet dalga ekonomisi** (D-2: 3 ajan, 0,22 M, 3,9 dk) küçük düzeltmeler için doğru ölçek; iki Sonnet'li D-1 (0,59 M) beş bulguyu bir koşuda kapattı.
- **Playwright yükleyicisi `messages.ts` importunu çözdü** (G64'te `@shared` → `zod` zinciri yüzünden çözememişti) — e2e metinleri üründen okuyor; import zinciri `@shared`'a uzanmadığı sürece literal gerekmiyor.

## §7 Belge etkileri

teknik-mimari §7.2v (YENİ) · §11.1 #25e + "Yakında" notu revizyonu (`/branches` gerçek sayfa; kalan tek Yakında `/reminders/rules`) · §15.1 v1.1 · §19 satırı · CLAUDE.md damga `20260917130000` · yol haritası Faz 8 (8.5 KAPANDI) · plan E notu · hafıza `g66-sube-dagitimi` + `kalan-isler-yol-haritasi`.
