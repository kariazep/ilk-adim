# 60 · Kayıt Belgelerinin Sistemden Üretilmesi — Kapanış Raporu (G46)

**Tarih:** 2026-09-14 (kod 2026-09-12 → 2026-09-14) · **Dal:** `dev` (yerel, push YOK — toplu-push politikası) ·
**Spec:** `docs/superpowers/specs/2026-09-12-g46-belge-uretimi-design.md` (Rev. 1) + mevzuat metinleri
`docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md` ·
**Plan:** `docs/superpowers/plans/2026-09-12-g46-belge-uretimi.md` (Dalga A-F + E-2) ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 4 madde 4.6 ·
**Mimari:** teknik-mimari.md §7.2s / §7.4 / §11.1 / §16 / §19 ·
**Yöntem:** `fable-opus-sonnet` × 6 koşu (Dalga A, B, C, D, E, E-2); A tur 1'de, diğer beşi tur 0'da Opus
denetiminden geçti; her koşuda kanıtlar Opus tarafından bağımsız yeniden üretildi. Dalga F (bu rapor) Fable'ın
Playwright MCP ile yerel yığında koştuğu görsel doğrulama turudur; kod yazılmadı.
Toplam alt-ajan maliyeti ≈ 4,52 M token / 8 koşu (F-1, F-1b dâhil) / ~117 dk + Dalga A duvar saati (§3).

## §1 Özet

Okul artık üç kayıt belgesini sistem verisiyle önceden doldurup tarayıcıdan yazdırıyor:

| Belge | Kaynak | Nerede |
|---|---|---|
| **MEB EK-1 Acil Durumlarda Başvuru Formu** | Yönetmelik EK-1 alan seti (mevzuat dosyası §EK-1); anne/baba yakınlıktan, üçüncü şahıs = anne/baba dışı yasal temsilci → acil kişi → ilk onaylı teslim yetkilisi; geliş-dönüş `service_route_id`'den | Çocuk detayı Evraklar kartı · `/documents` hücre menüsü · toplu (özet şeridi) |
| **Öğrenci Bilgi Formu** | Öğrenci, veliler, kardeşler, teslim yetkilileri, sağlık beyanı (yalnız geçerli `health_data` rızasıyla) | Aynı üç giriş |
| **EK-2 Okul Öncesi Veli Sözleşmesi** | Yönetmelik EK-2'nin 19 maddesi BİREBİR (`{il}`, `{egitimYili}`, `{aylikKatkiPayi}` dolu) + okulun sürümlü ek maddeleri (20+) + ödeme planı (madde 1 altında) + elle alanlar (yalnız bellekte) + veli TCKN'li imza bloğu | Tekil (yalnız `org.admin`); toplu YOK (K-G46-4) |

Kullanıcı kararları K-G46-1..5 (spec §2) aynen uygulandı; teknik kararlar E1-E16 ve plan kararları P1-P4
(6 dalga; kampüs etiketi istemcide; `features/documents` `registration-forms`'u import etmez, modal rotada lazy;
`EvrakOzet` `ekEylemler` slotu). Kapsam dışı korundu: sunucu PDF, e-posta, içerik anlık görüntüsü, MEB anteti.

**Tam kapı (F1, 2026-09-14, `3231b542` üzerinde):** `npx tsc --noEmit` temiz · vitest **297 dosya / 5674 test** ·
`npm run build` ✓ (0,8 s) · `npm run lint` temiz · `supabase db reset` (58 migration + seed) ✓ ·
pgTAP **113 dosya / 5485 test PASS** (`108_g46_kayit_belgeleri.sql` 36 assert dâhil).

## §2 Commit tablosu (18 commit, hepsi yerel `dev`)

| Commit | Tür | İçerik |
|---|---|---|
| `32e29421` | docs | Tasarım spec'i (5 kullanıcı kararı, E1-E12) |
| `5df13f45` | docs | Mevzuat metinleri repoya alındı (EK-1 + EK-2) — spec Rev. 1 (E1 definer gerekçesi, E13 EK-2, E14-E16) |
| `c6f0d8f8` | docs | Uygulama planı — altı dalga |
| `e61d0ed5` | feat | **Dalga A** — `contract_terms` + `save_contract_terms`, `get_registration_form_data`, `kayit_belgesi` log türü, `log_pii_view` guardian dalı; pgTAP 108; seed E16 |
| `17ac25b5` | docs | Plan — Dalga A dersi |
| `4f4e26a1` | feat | **Dalga B** — `api.ts`, `messages.ts` (EK-2 19 madde), `secim.ts`, `sozlesme-metin.ts`, Sözleşme Ek Maddeleri kartı; 4 test dosyası |
| `ff331341` | feat | **Dalga C** — `FormSayfasi` A4 kabuk, `Ek1Form`, `OgrenciBilgiFormu`, `VeliSozlesmesi`, showcase bölümü; fikstür + 25 test |
| `bc51eecc` | docs | Plan — Dalga C artığı (React key) → D |
| `b0888a82` | feat | **Dalga D** — `KayitFormuModal`, `CocukEvrakKarti` / `EvrakHucreMenu` / `EvrakMatrisi` girişleri, iki rota lazy mount; modal 14 test, rota testleri +11 |
| `35d0f75f` · `326b496e` | docs | Plan — Dalga D'nin 4 düşük bulgusu → E (kullanıcı kararı) |
| `d35b4349` | feat | **Dalga E** — `TopluKayitFormuDugmeleri` (EK-1/ÖBF, ≤100), `EvrakOzet` slotu, D artıkları; 10 test |
| `5deff923` | docs | Plan — Dalga E-2 artık turu |
| `3231b542` | fix | **Dalga E-2** — `errorUpdatedAt`, görünür üst sınır uyarısı, hazırlanıyor durumu; 9 test |
| `bc379c4b` · `64b661e4` | docs | **Dalga F** — teknik-mimari §7.2s/§7.4/§11.1/§16/§19 + CLAUDE.md damga + spec P2; bu rapor + yol haritası Faz 4 KAPANDI + kart |
| `4d576f38` | docs | Plan — Dalga F-1 görsel tur kusurları turu (kullanıcı kararı "a") |
| `314eaf75` | fix | **Dalga F-1** — modal grid'i sözleşme koşuluna bağlı (F-1), sözleşme imza etiketlerinde tek iki nokta (F-2); +2 regresyon testi (modal 16, kayit-formlari 26) |
| `25092a56` · `bbcd471f` | docs | Rapor 60 F-1 kapanışı |
| `e7b8f31b` | test | **Dalga F-1b** — modal testinde F-1 açıklama yorumu sadeleştirildi (satır no'suz atıf, ara-durum notu kalktı) |

Toplam 21 G46 commit'i (14 + F docs 2 + F-1 plan/fix 2 + F-1 rapor 2 + F-1b 1); bu rapor commit'i hariç.

## §3 Workflow koşu istatistikleri

| Dalga | Sonuç | Ajan | Token | Süre | Not |
|---|---|---|---|---|---|
| A veri katmanı | kabul **tur 1** | 6 | 0,85 M | — | Tur 0 RET: `as const` union'a yeni üye (`kayit_belgesi`, `contract_terms.published`) tüketici `Record` haritalarını (`audit/etiketler.ts`, `reminders/messages.ts`) ve §7.2c parite testini kırdı → kapsam 3 dosya genişledi |
| B api · metin · ayar kartı | kabul tur 0 | 4 | 0,65 M | 20,7 dk | Opus 19 maddeyi kaynak dosyayla programatik birebir doğruladı |
| C form bileşenleri · showcase | kabul tur 0 | 4 | 0,57 M | 21,1 dk | 3 düşük (React key ×2, test kurgusu) → D |
| D modal · girişler · rotalar | kabul tur 0 | 4 | 0,88 M | 31,6 dk | 4 düşük (yorumda literal, ölü anahtar, `detail.tsx` kampüs etiketi, ölçüt biçimi) → E (kullanıcı kararı) |
| E toplu baskı · slot · D artıkları | kabul tur 0 | 4 | 0,62 M | 20,9 dk | 1 orta (`isError` bağımlılığı — ardışık ikinci hatada toast yok) + 3 düşük → E-2 |
| E-2 artık turu | kabul tur 0 | 4 | 0,36 M | 8,1 dk | Bulgu YOK |
| F-1 görsel tur kusurları | kabul tur 0 | 4 | 0,37 M | 9,2 dk | 1 düşük (test yorumunda bayat satır numarası + ara-durum notu) → F-1b |
| F-1b test yorumu | kabul tur 0 | 3 | 0,22 M | 5,4 dk | Yalnız yorum (numstat 4/6); bulgu YOK. Kullanıcı kararı: düşük bulgu da kapatıldı |
| **Toplam** | | **33** | **≈ 4,52 M** | **≈ 117 dk + A** | |

Ölçülemeyen: Dalga A süresi (rapor edilmedi). Kabul ölçütü hataları (kodu değil ölçüt metnini düzelten):
`grep -c` yorum satırlarını da sayar (A: `'kayit_belgesi'` 4≠2, B: `KAYIT_FORMU_SLUGLARI` 3≠2, D: "Formu hazırla"
3≠0 — hepsi yorum) → ölçütler "kod içinde N" diye yazılır; E'den itibaren uygulandı.

## §4 Görsel tur (Dalga F2, Playwright MCP, yerel yığın, `demo-mudur@ornek.local`)

Ekran görüntüleri `.playwright-mcp/60-*.png` (git-dışı; 1280 açık/koyu, 375). Ölçümler `getBoundingClientRect` /
`window.print` stub'ı / psql ile alındı.

| # | Adım | Sonuç |
|---|---|---|
| 1 | `/children/<Elif>` → Evraklar → "Formu hazırla" (EK-1) | Modal "Kayıt formu — Elif Demir", 3 sekme (EK-1/ÖBF/Sözleşme — owner), `ek1-form` render, 12 boş alan noktalı; 375'te `scrollWidth-innerWidth = 0`, önizleme 325 px genişlik, taşma yok |
| 1b | Yazdır (screen medyası, `window.print` stub) | Çağrı ANINDA `kayit-formu-yazdirma` DOM'da (Dialog'un kardeşi, `hidden print:block`, `data-print-area`, 1 form), çağrı SONRASI DOM'da DEĞİL; `document.title` = "Acil Durumlarda Başvuru Formu — Elif Demir — 14.09.2026"; Teslim düğmesi yazdır öncesi disabled, sonrası enabled. Print-medya emülasyonunda Dialog görünmez (`print:hidden` doğrulandı — düğme bulunamadı) |
| 1c | psql `communication_logs` | `kayit_belgesi · yazdirildi · "Acil Durumlarda Başvuru Formu" · "1 öğrenci — MEB OÖEİKY EK-1 (RG-14/10/2023-32339)" · recipient_count 1` |
| 2 | ÖBF — Elif (rıza `v3.0-2026-09` geçerli) | Dipnot YOK; Alerjiler "Kuruyemiş / Fıstık", yasal temsilci, kardeşler (aynı veli → Zeynep, Can), teslim yetkilisi "Ayşe Demir — Teyze — 0555…"; kan grubu boş (seed'de yok — veri) |
| 2b | ÖBF — Can (rıza yok) | `obf-riza-dipnot` "Sağlık alanları açık rıza bulunmadığından boş bırakıldı."; kan grubu alanı YOK; EK-1'de Aile ✓ / Servis boş |
| 3 | Sözleşme — Elif | 21 madde (19 + 2 ek), madde 1 "İstanbul … 2026/2027 … 5.000,00 TL", 20. madde "20-Okul, …", ödeme planı 3 taksit (Aylık Aidat 2026-2027 · Aylık · ₺5.000,00), yıldızlı not, kapanış "21 madde", dipnot "Şablon: MEB OÖEİKY EK-2 … · Ek maddeler sürümü: 2026-2027 v1"; imza bloğunda TCKN 11 hane; yemek 750 → "750,00" satırı; `abc` → Yazdır disabled + `aria-invalid` + "Tutar yalnız rakam…" |
| 3b | RPC çıktısı (ağ yanıtı) | `veli.tckn` yalnız sözleşmede (Demo Veli 11 hane, Murat Demir null); `ucret {plan, aylik, toplam, taksitler}` |
| 3c | psql `audit_log` | `pii.viewed · guardian · {"field":"national_id"}` 1 satır (sözleşme verisi geldiği an) |
| 4 | "İmzalı kopya teslim alındı" (EK-1) | Toast, modal kapandı; `child_documents` `acil-durum-formu · teslim_edildi 15:30:00`; kart "Teslim edildi · Teslim tarihi 14.09.2026" |
| 5 | `/documents` hücre menüsü (Elif × Acil Form) | Öğeler: **Formu hazırla**, Onayla, Düzeltme iste → modal açıldı, kampüs etiketi yok (tek kampüs — doğru) |
| 5b | Özet şeridi "Filtrelenenler için EK-1 yazdır (3)" | "Formlar hazırlanıyor…" satırı göründü; print stub: alan var, 3 sayfa, 2 `break-after-page`, 3 `ek1-form`, title "… — Demo Anaokulu — 14.09.2026"; sonra alan yok; üst sınır uyarısı yok (N=3); psql `recipient_count 3` |
| 6 | `/settings/kayit/evrak` Sözleşme Ek Maddeleri | Aktif "2026-2027 v1 · Yayın: 14 Eyl 2026" (2 madde); yeni sürüm "2026-2027 v2" (3 madde) → toast "Yeni sürüm yayımlandı", aktif v2, geçmişte "2026-2027 v1" (1 satır); aynı etiket → "Bu sürüm etiketi zaten kullanılmış" (`surum_mevcut`); Ayarlar araması "ek madde" → "Sözleşme ek maddeleri · Kayıt ve Onaylar › Evrak" |
| 7 | `/dev/showcase#kayit-formu` | "Kayıt Formu Sayfası (G46)" bölümü, EK-1 + sözleşme (21 madde) iki temada; koyu temada form kâğıdı token'la koyulaşır (`official-letter` ile aynı davranış) |

**Görsel kusurlar — kullanıcı kararı "a" (2026-09-14) ile Dalga F-1'de KAPANDI (`314eaf75`; Workflow tur 0, 0,37 M token, 9,2 dk, 4 dosya):**

| # | Kusur | Kanıt | Öneri |
|---|---|---|---|
| F-1 | EK-1 ve ÖBF sekmelerinde önizlemenin sağında **272 px boş sütun**: modal grid'i `lg:grid-cols-[1fr_16rem]` iki sütunu her sekmede ayırıyor, `aside` (elle alanlar) yalnız sözleşmede render ediliyor | `gridTemplateColumns = "702px 256px"`, `aside` yok; `60-ek1-modal-acik.png`, `60-obf-modal-acik.png` | **KAPANDI** — grid sınıfı `cn('grid grid-cols-1 gap-4', tur === 'veli-sozlesmesi' && 'lg:grid-cols-[1fr_16rem]')`; regresyon testi modalda (EK-1'de sınıf yok, sözleşmede var) |
| F-2 | Sözleşme imza kutularında **çift iki nokta**: `sozlesme.adiSoyadi / imzasi / tckn` metinleri `:` ile bitiyor, `Alan` bileşeni de `:` ekliyor → "Adı Soyadı::", "T.C. Kimlik No::", "İmzası::" (baskıya da çıkar) | DOM metni; `60-sozlesme-modal-acik.png` | **KAPANDI** — `messages.ts` üç anahtardan sondaki `:` kalktı; regresyon testi `sozlesme-form` metninde `::` yok, etiketler tek iki nokta; mevcut `${S.tckn}:` beklentileri değişmedi |

Kusur değil, not: koyu temada belge kâğıdı da koyulaşır (yazdırmada print CSS geçerli, ekranda önizleme); Elif'in
kan grubu seed'de boş; Demo Veli üç çocuğun ortak velisi olduğundan "kardeşler" farklı soyadlı görünür (demo verisi).

## §5 Kapsam dışı devirler

- **G46b — sunucu PDF + e-posta:** tarayıcı yazdırması yeterli bulundu (K-G46-1); PDF/e-posta ihtiyacı çıkarsa
  Edge Function + Storage ile ayrı iş, KVKK saklama politikasıyla birlikte.
- **İndirim modeli:** sözleşmedeki indirim/yemek/servis alanları elle ve yalnız bellekte (K-G46-3); aidat
  modelinde indirim/ek kalem tablosu açılırsa RPC `ucret` çıktısı genişletilir.
- **Hukukçu incelemesi:** EK-2 metni Yönetmelik'ten birebir; okul ek maddeleri okulun sorumluluğunda — KVKK
  metinleri gibi hukukçu incelemesi önerisi açık kalır.
- **`roster` CTE O(n²) planı (2000+ çocuk):** yol haritası Faz 7/8 notu (G45'ten devir), G46 RPC'si de aynı
  roster kalıbını kullanır; ≤100 çocuk sınırı bugün yeterli.
- **Kan grubu / sağlık profili boş seed:** demo verisine kan grubu eklenmesi (görsel tur için) isteğe bağlı.

## §6 Dersler

1. **Union'a üye eklemek tek dosyalık iş değildir:** `as const` listeye eklenen her üye, `Record<T,…>` tüketici
   haritalarını ve doküman-parite testlerini kapsama sokar — Faz 0 keşfi bunları dosya:satır ile yazmalı (Dalga A tur 1).
2. **Grep kabul ölçütleri yorumları da sayar:** "kod içinde N" diye yazılır ya da yorumlar filtrelenir; aksi hâlde
   Opus doğru kodu ölçüt ihlali diye raporlar (A, B, D'de tekrarlandı).
3. **Düşük bulgular kaybolmaz:** kullanıcı kararıyla Opus'un düşük bulguları bir sonraki dalgaya artık olarak
   taşınır; küçük bir "artık turu" (E-2, 2 dosya, 8 dk) borcu sıfırlar.
4. **RLS görünürlüğü önce keşfedilir:** `consents`/`fees` RLS'i öğretmene kapalı olduğundan RPC DEFINER oldu;
   `security invoker` varsayımı spec'te düzeltildi (E1 Rev. 1) — keşif kanıtı satır numarasıyla yazıldı.
5. **Print-medya emülasyonu Dialog'u gizler:** yazdırma akışı screen medyasında `window.print` stub'ıyla test
   edilir; print-medya yalnız `print:hidden` doğrulaması için kullanılır.
6. **Paralel Sonnet'lerde test dosyası kırmızı olabilir:** Sonnet-B'nin testleri Sonnet-A'nın bileşeni bitmeden
   kırmızıdır; görev kartına "bu senin sorunun değil, engeller'e yaz" notu yazmak gereksiz düzeltme turunu önler.
7. **Kapsam disiplini tuttu:** 6 koşuda kapsam dışı dokunuş yalnız Dalga A'nın zorunlu 3 dosyası; her koşuda
   `git status --porcelain` tam sayı ile doğrulandı.
