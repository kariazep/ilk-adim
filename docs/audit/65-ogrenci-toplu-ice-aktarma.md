# 65 · Öğrenci Toplu İçe Aktarma (Excel) — Kapanış Raporu (G64)

**Tarih:** 2026-09-17 · **Dal:** `dev` (yerel; push kararı kullanıcıda — toplu-push politikası) ·
**Spec:** `docs/superpowers/specs/2026-09-16-g64-ogrenci-toplu-ice-aktarma-design.md` (K1-K4, F1-F6; §0-§10) ·
**Plan:** `docs/superpowers/plans/2026-09-16-g64-ogrenci-toplu-ice-aktarma.md` (Dalga A, B, C, D, D-1, E) ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 8 madde 8.2 ← `teknik-mimari.md` §11.1 #35, §15.1 v1.1 ·
**Mimari:** teknik-mimari.md §7.2c (`child.imported`) / §11.1 #35 / §16 / §19 ·
**Yöntem:** `fable-opus-sonnet` × 5 koşu (A, B, C, D, D-1 — hepsi kabul tur 0); her koşuda kanıtlar Opus tarafından bağımsız yeniden
üretildi. Toplam alt-ajan maliyeti ≈ 3,03 M token / 19 ajan / ≈ 129 dk duvar saati (§3). Kullanıcı kararları: K1 (a) dar şablon
16 sütun · K2 (a) zaten kayıtlıysa atla ve uyar · K3 (a) hepsi ya hiç · K4 (a) veli daveti yok · görsel tur (a) hepsini kapat.

## §1 Özet

Kurucu/Yönetici `/children` listesindeki "Excel'den içe aktar" düğmesiyle `/children/import` sihirbazına girer: (1) üç sayfalı
`.xlsx` şablonu indirir (Öğrenciler 16 başlık + örnek satır, Sınıflar — aynı ad iki dönemde varsa `Ad [yıl]`, Kurallar); (2) doldurduğu
dosyayı yükler — dosya tarayıcıda okunur (sunucuya gitmez, tarayıcı deposuna yazılmaz), istemci doğrulaması (18 hata kodu) ve sunucu
deneme çağrısı (`import_children` `dry_run=true`: sınıf çözümü, çok-kampüs kapısı, zaten kayıtlı, kota, veli telefon-ad uyarısı) birleşik
önizleme tablosunda gösterilir; "İçe aktar" yalnız hatalı 0 · hazır ≥ 1 · hazır ≤ kalan kota iken açılır; (3) temiz dosya tek
transaction'da yazılır — RPC her satır için mevcut `upsert_child_with_guardians`'ı içeriden çağırır (kardeş tekilleştirme, kota kilidi,
`child.created` denetimi aynen), sonunda tek `child.imported` özet kaydı (yalnız sayılar) bırakır. Zaten kayıtlı satırlar atlanır, davet
gönderilmez. Yazma yolu `Idempotency-Key` + okul başına saatte 20 deneme ile korunur. Tavan 500 satır / 2 MB.

Keşif: `papaparse` (CSV) planı yerine repodaki `exceljs` okuma için de kullanıldı — yeni bağımlılık YOK; teknik-mimari satır 119 revize.
İç RPC'nin INSERT'i `location_id` almadığından çok kampüslü okulda sınıfsız satır `kampus_gerekli` hatasıyla reddedilir (kampüs sınıftan
türer); tek kampüslü okulda sınıf boş bırakılabilir.

## §2 Commit tablosu (yerel `dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `ba6592e9` | docs | Spec (brainstorm K1-K4, F1-F6) |
| `7419cffb` | docs | Uygulama planı (Dalga A-E) |
| `e6748176` | feat | Dalga A: `import_children` RPC (migration `20260917100000`), pgTAP 112 (31 assert), perf betiği, `child.imported` kataloğu 4 yer |
| `72ff8a8d` | docs | Plan A notu; Opus düşükleri B5'e |
| `2b3523c4` | feat | Dalga B: EF `import` eylemi, `@shared/children-import`, `importChildren` + `childrenKeys.all`, `workbookIndir`, `iceAktar` sözlüğü; B5 (mükerrer tarih parse, veli uyarısı birleştirme; pgTAP 33) |
| `dc018e73` | docs | Plan B notu; C6 |
| `b266ab97` | feat | Dalga C: sihirbaz (şablon/ayrıştırma/doğrulama/hook/3 bileşen), rota, liste düğmesi, showcase; C6 |
| `3660c445` | docs | Plan C notu; D2 |
| `048711cd` | test | Dalga D: Playwright senaryosu; D2 (chunk hatası, kurallar 2 MB türetme) |
| `8836f718` | docs | Plan D notu + görsel tur bulguları |
| `dd6e28c1` | docs | Plan D-1 |
| `9e9619c1` | fix | Dalga D-1: F-1..F-6 + chunk testi sayacı |
| (bu commit) | docs | Rapor 65, teknik-mimari, CLAUDE.md damga, yol haritası, plan E notu |

Toplam 13 commit; kod dosyaları 5 dalgada tam sahiplikle (6 + 10 + 20 + 5 + 8 = 49 dosya dokunuşu).

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G64-A | `wf_21111d18-4d9` | 4 | ≈ 0,50 M | 18,7 dk | kabul, tur 0 | düşük ×4: pgTAP fikstür `on conflict` (`assign_default_location` trigger'ı plan çapasında eksikti); grep ölçütleri yorumu saydı; (e) mükerrer kontrolü ham metin tarih; iki veli uyarısında yalnız sonuncu |
| G64-B | `wf_546e41c4-61b` | 4 | ≈ 0,69 M | 26,9 dk | kabul, tur 0 | düşük ×4: fazladan `ImportGuardianInput` export'u; yorum yazımı; "2 MB" literal; dry-run oran sınırı yok (plan kararı F6) |
| G64-C | `wf_556ecda3-857` | 4 | ≈ 0,94 M | 46,8 dk | kabul, tur 0 | düşük ×2: `kurallar[]` "2 MB"; `await import('exceljs')` try dışında. Opus tam paket 324/6038 |
| G64-D | `wf_90e9c3a6-ba8` | 3 | ≈ 0,43 M | 17,3 dk | kabul, tur 0 | düşük ×2: `grep "2 MB"` ölçütü fazla geniş (`foto.boyutAsimi`); chunk testi ayırt ediciliği |
| G64-D1 | `wf_1ccfcd50-c96` | 4 | ≈ 0,47 M | 19,0 dk | kabul, tur 0 | orta ×1 (rapor hijyeni): Sonnet-A'nın kırmızı-önce kanıt özeti stash kapsamıyla çelişiyordu — Opus testlerin HEAD diff'ine kuplajını yapısal doğruladı. Opus tam paket 325/6044 |

Toplam: 19 ajan, ≈ 3,03 M token, ≈ 129 dk. Ret YOK; düşük bulguların tamamı bir sonraki dalgada kapandı (kullanıcı kuralı 2026-09-14).

## §4 Kapanış kapısı (Fable, 2026-09-17, Dalga E; sessiz ortam)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga sonrası) |
| `vite build` · `check:bundle` | **247,35 KB / 260 KB** gzip (G61 kapanışı 247,95 DSN açık); `import-*.js` 5,57 KB gz ayrı chunk; `exceljs.min-*.js` 256 KB gz ayrı chunk, giriş paketinde `exceljs` 0 · `check:headers` temiz |
| Tam vitest | **325 dosya / 6 044 test** PASS (97,5 s; G61 kapanışı 316 / 5 925 → +9 dosya, +119 test) |
| pgTAP (`db reset` + `test db`) | **117 dosya / 5 636 assert** PASS (116 / 5 603 → +1 dosya `112_g64_import_children.sql`, +33) |
| `npx -y deno@2 check manage-child` | temiz |
| E2E yerelde (`vite preview` 4173) | `ogrenci-ice-aktar.spec.ts` **1 / 1 yeşil, 6,6 s** (yeni okul `yeniOkulKur`, şablon indirme + 16 başlık senkron bekçisi, 2 satır → 2 eklendi → ikinci tur 2 zaten kayıtlı + kilit) |
| Perf (`supabase/perf/g64_import_olcum.sql`, tohum org, 500 satır) | dry_run 83,7 / 81,7 / 86,5 ms · yazma **355 ms**, `eklenen` 500 (hedef < 1 s / < 5 s) |
| Anti-pattern grep (G64 dosyaları) | ham hex 0 · `dark:` 0 · ham `<button>/<input>` 0 · rastgele px 0 · `localStorage/sessionStorage` 0 · istemcide `service_role` 0 (tek eşleşme EF yorumunda "service client RPC'ye girmez") · migration'da `not in (select` yalnız yorumda · damga sırası `20260916100000` < `20260917100000` |
| DB kanıtı (psql, görsel tur) | 2 `child.created` + 1 `child.imported` `{eklenen 2, atlanan 0, satir 2}` (ad yok); kardeş veli TEK `guardians` satırı; sınıfsız çocukta `location_id` tek kampüsten doldu |

## §5 Görsel tur — bulgular ve kapanış (kullanıcı kararı "a", Dalga D-1 `9e9619c1`)

Playwright MCP, `npm run dev` 5173, demo-mudur / demo-ogretmen, 1280 + 375 × açık/koyu; 12 + 5 ekran görüntüsü `.playwright-mcp/g64-*.png`
(gitignore'lu). Fikstürler scratchpad'de exceljs ile üretildi (karışık 5 satır · temiz 2 · bozuk · başlıksız · temiz2).

| # | Ciddiyet | Bulgu | Kapanış (D-1) ve yeniden tur ölçümü |
|---|---|---|---|
| F-1 | orta | Önizleme adımında "yeni dosya seç" yolu yoktu; kilit metni "dosyayı düzeltip yeniden yükleyin" derken düğme yoktu (spec §1 cümlesinin arayüzü eksik) | Eylem çubuğuna `FileTrigger variant="secondary"` "Yeni dosya yükle" (+ deneme hatası dalına); turda karışık → bozuk → temiz2 geçişi bu düğmeyle yapıldı |
| F-2 | düşük | Sonuç adımında patika "2/3 tamamlandı · Sonuç — sırada" | Adım 3'te üç adım `tamam`; tur: "3/3 tamamlandı" |
| F-3 | düşük | Dosya-hatası durumunda "Dosya seç" tam genişlik | `<div>` sarmalı; tur: düğme 156 px (main 1015 px) |
| F-4 | düşük | Adım 1'de iki birincil düğme | "Şablonu indir" ikincil; tur: ekran görüntüsü `g64-d1-02` |
| F-5 | düşük (375) | Hata/uyarı satırı 599 px tablo genişliğinde, okumak için kaydırma | `sticky left-0 max-w-xs md:max-w-none`; tur: hata kutusu 320 px, sol 32 px, `scrollWidth` 366 (sayfa kaymıyor) |
| F-6 | düşük | Yetkisiz açıklaması çocuk listesinin metni | `CHILDREN_METIN.iceAktar.yetkisiz`; tur: "Excel'den içe aktarmayı yalnızca okulun kurucusu ve yöneticisi yapabilir." |

İlk turda doğrulananlar: karışık dosyada 2 hazır / 2 hatalı (geçersiz tarih + kısa telefon + vasi; sınıf bulunamadı) / 1 zaten kayıtlı +
veli uyarısı ("Demo Veli"), kalan kota 27, düğme kilitli + `role=status`; temiz dosya → "2 öğrenci eklendi, 0 satır atlandı"; ikinci tur →
2 zaten kayıtlı, kalan kota 25, "Aktarılacak yeni satır yok."; bozuk → "Dosya okunamadı…"; eksik başlık → "…eksik: Soyad."; rota değişiminde
`beforeunload` uyarısı; koyu tema iki genişlikte temiz.

## §6 Kapsam dışı devirler

1. **Deneme çağrısında oran sınırı yok** (F6 kararı; Opus B düşük): kimliği doğrulanmış kullanıcı 500 satırlık önizlemeyi sınırsız
   tekrarlayabilir (RPC satır başına birkaç sorgu). Ürün kararı — öneri okul başına saatte 60 deneme (`assertRate` ikinci anahtar).
2. **`foto.boyutAsimi` "2 MB" literali** (`messages.ts:256`, G64 dışı): `CHILD_PHOTO_MAX_BYTES`'tan türetilmeli — tek satırlık ayrı iş.
3. **Çok kampüslü okulda sınıfsız satır** `kampus_gerekli` ile reddedilir; kampüs sütunu istenirse iç RPC'nin `location_id` alması gerekir
   (G20 CREATE dalı) — ürün kararı.
4. Spec §8 kalemleri: vasi satırları, fotoğraf rızası/sağlık verisi, çocuk durumu, veli daveti (K4), mevcut kaydı güncelleme (K2), CSV,
   personel içe aktarma, servis/aidat atamaları, 500 üstü dosyalar.
5. G61/G62 devirleri aynen açık: EF `hiz_siniri` `retryAfterSec`, e2e `global-setup` fikstür temizliği, `roster` CTE O(n²), jsdom'suz test
   ayrımı.
6. Yeni okul e2e fikstürü her koşuda bir okul bırakır (mevcut spec'lerle aynı kalıp; 63 §5 #1 devri).
7. **Rapor hijyeni (D-1 orta):** Sonnet kırmızı-önce kanıtında stash kapsamı ile bildirilen kırmızı testler tutarsızdı; Opus HEAD diff'i
   üzerinden kuplajı doğruladı. İş akışı betiğine "kanıt komutu ile kapsamı aynı satırda" kuralı eklenebilir (Fable'ın aracı).

## §7 Dersler

- **Grep ölçütü yorum satırını sayar (tekrar):** `not in (select` / `has_index` / `"2 MB"` ölçütleri "= 0" yazılınca açıklayıcı yorum ya da
  ilgisiz dosya satırı kırmızı verdi; ölçüt "kod satırında" ya da dar dosya/dizin + beklenen sayı ile yazılır.
- **PostgreSQL'de `min/max(uuid)` yok** → `(array_agg(id))[1]`; plan A1 bunu baştan yazdı.
- **Fikstür ↔ trigger:** `assign_default_location()` admin üyeliğini tek aktif lokasyona zaten atar; elle `user_locations` insert'i
  `on conflict do nothing` ister — Faz 0 çapa tablosuna yazılmalıydı.
- **Paralel Sonnet'te type-only import köprüsü çalıştı:** B'de Sonnet-A `tsc`yi B'nin modülü diske düşmeden koştu (tek TS2307, `engeller`e
  yazdı); plan bu durumu önceden tarif ettiği için ret olmadı.
- **Plan örneği ≠ kural:** C5'teki `import.tsx` örneği hook'ları koşullu çağırıyordu (rules-of-hooks ihlali); Sonnet doğru saptı, Opus haklı
  buldu. Plan kod örnekleri de lint kurallarına uyar.
- **Query anahtarı kök öneki:** dry-run sorgusu `childrenKeys.all` önekinin altında kalınca yazma sonrası invalidation gereksiz deneme
  tetikliyordu → ayrı `'children-import-deneme'` anahtarı.
- **Görsel tur yine kod incelemesinin göremediğini buldu:** F-1 (önizlemede yeni dosya yolu) spec cümlesiydi ama plan C5 arayüzünü yazmamıştı;
  tur olmasa canlıya çıkardı.
- **Playwright MCP:** dosya yükleme yalnız izinli köklerden (`.playwright-mcp/` gitignore'lu — fikstür oraya kopyalanır); `beforeunload` uyarısı
  `browser_navigate`'i 60 s bloklar → `browser_handle_dialog(accept)`; tarayıcı yeniden açılınca viewport varsayılana döner (1280'e `resize`).
- **E2e'de tek Sonnet olunca `npm run build` istisnası** (paralel build çakışması yok) sorunsuz çalıştı; Opus aynı komutları yeniden koştu.
- **Spec'ten plana sütun sayısı düzeltmesi** (17 → 16) brainstorm'da yakalandı: iki "birincil mi" kutusu tek "Birincil veli" sütununa indi —
  hata payı düştü, RPC "tam 1 birincil" kuralıyla birebir.

## §8 Belge etkileri (Dalga E)

- `teknik-mimari.md`: §7.2c katalog `child.imported` (A) + özet-kayıt notu; §11.1 #35 ✅ G64 (exceljs, CSV yok); satır 119 `papaparse`
  "KULLANILMADI — G64 exceljs okur"; §16 içe aktarma cümlesi; §19 karar satırı.
- `CLAUDE.md`: yeni migration damgası notu `20260917100000`.
- Yol haritası: Faz 8 madde 8.2 KAPANDI (rapor 65); kalan Faz 8 kalemleri değişmedi.
- Plan: Dalga D-1 ve E kapanış notları. Hafıza: `g64-ogrenci-toplu-ice-aktarma` + `kalan-isler-yol-haritasi` + dizin.
