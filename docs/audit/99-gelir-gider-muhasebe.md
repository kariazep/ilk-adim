# Rapor 99 — G99: Gelir-Gider muhasebe genişletmesi (kalem kataloğu, kanıt belgesi, düzenleme, dönem, Excel)

Tarih: 2026-10-01 / 2026-10-02 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Spec `docs/superpowers/specs/2026-10-01-g99-gelir-gider-muhasebe-design.md` (`94f2891a`) · Plan `docs/superpowers/plans/2026-10-01-g99-gelir-gider-muhasebe.md` (`191c866a` → son bu commit).
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, dokuz koşu (A, A-D1, B, C, C-D1, D, D-D1, E, F) + kapanış sonrası dört düzeltme koşusu (G, H, I, J — §4). Kod commit'leri: `f0aa1dda` (A), `9b20520b` (A-D1), `2abfdbb5` (B), `a7c24b37` (C), `28704a53` (C-D1), `ad15d103` (D), `82d80ac2` (D-D1), `396c44dd` (E), `017e5210` (F), `fb2f5ff5` (G), `419b4897` (H), `af748672` (I), `1bfd4692` (J).

## 1. Kapsam ve kararlar

Kullanıcı talebi (2026-10-01): "Muhasebe sayfasındaki Gelir-Gider ekranında, giderlerin yanında gelir kalemlerinin de girilebileceği bir bölüm eklensin. Resmî MEB kaynaklarına göre bir okula ait gelir ve gider kalemleri araştırılsın; veri girişini kolaylaştırmak için bu kalemler otomatik seçilebilir olsun. Ayrıca bu kalemlere ait fatura, makbuz vb. kanıtlayıcı belgelerin eklenebileceği alanlar eklensin. Bir okul muhasebecisinin işini tamamen kolaylaştıracak şekilde düzenlemeler yapılsın."

Keşif: Gelir Ekle ekranda zaten vardı (G30). Eksik olanlar kalem kataloğu, belge dosyası, düzenleme/kopyalama, dönem seçici, süzgeç ve Excel defteriydi.

| Soru | Kullanıcı yanıtı |
|---|---|
| Kalem modeli | "Veritabanı kataloğu" — sistem tohumu + okul-özel kalem (`finance_items`); K-G99-1 |
| Gelir ve gider kayıtları düzenlenebilsin mi | "Evet, ikisi de" — G30 K-A4 ("gider düzenlenmez") kalktı; K-G99-2 |
| Belge dosyası | "Tek dosya" — kayıt başına tek PDF/JPG/PNG/WebP, 10 MB; K-G99-3 |
| Kolaylıklar | Dönem seçici + filtre/arama, Excel'e aktar, ödeme yöntemi + karşı taraf, Kopyala ile hızlı giriş; K-G99-4 |
| Spec / plan / koşu onayları | "Uygun, spec'i yaz" · "Onaylıyorum, planı yaz" · "Onayla, Koşu A'yı başlat" · A-D1 "Onayla" + "A-D1'e dahil et" |
| Koşu C ekleri (2026-10-02) | "Hepsini C'ye ekle" (messages.ts §C8 + showcase başlığı), "Yeni Kalem" form başlığı, `tests/shared/finance.test.ts` "C'ye ekle" |
| Koşu D ekleri | "İkisini de D'ye ekle" (yönetici yardım konusu + finance kova bekçisi), "D'ye ekle" (34 donmuş sayfa listesi + sütun başlıkları) |
| Düzeltme koşuları | "Hemen C-D1 koşusu", "Hemen D-D1 koşusu" |
| Süpürme | "Kapanışta ayrı koşu" (Koşu F) ve "Hepsini F'ye ekle" (Select yükseklik kusuru, spec sağlamlaştırma, bayat yorum) |

Bağlayıcı tasarım kararları: aidat / yemek / servis gelirleri Aidat modülünde kalır, Gelir-Gider ekranı yalnız aidat dışı gelirleri yazar (K-G99-5, çift sayım kapısı); katalog yönetimi Gelir-Gider ekranında bir yan panel (Sheet) olarak sunulur, çünkü muhasebe rolü Ayarlar merkezini görmez (K-G99-6).

## 2. MEB kaynakları ve katalog

Kalem kataloğu resmî metinlerden türetildi (spec §3): Özel Öğretim Kurumları Yönetmeliği md. 53/54 (ücret kalemleri; 54/b veliden bağış alınamaz), md. 57, Ek md. 2 (eğitim-öğretim desteği); Okul-Aile Birliği Yönetmeliği md. 15/16/18/23 (gelirler, belgeler); Okul Öncesi Eğitim ve İlköğretim Kurumları Yönetmeliği md. 67–69; Tekdüzen Hesap Planı (MEGEP gelir tablosu: 790–797 gider, 600/602/642/646/649/679 gelir). PDF metinleri `pdftotext` ile çıkarıldı (WebFetch taranmış PDF'leri okuyamadı).

Sonuç: gider 14 grup / 61 sistem kalemi, gelir 9 grup / 23 sistem kalemi; her kalemde varsayılan belge türü ve isteğe bağlı THP kodu. Eski 7 + 4 grup slug'ı ve etiketi değişmedi; `diger` listelerin sonunda. Okul başına en fazla 100 özel kalem (`ozel-N`).

## 3. Mimari (özet)

- **Veri (Koşu A):** `finance_items` (PK `(organization_id, slug)`, 7 CHECK, RLS `finance_items_staff_select` + `mfa_aal2_kapisi` + `destek_yazma_bekci`; grant: authenticated yalnız select, service_role select/insert/update); `create_default_finance_items_for(uuid)` + `org_default_finance_items` trigger'ı + mevcut okullara backfill; `save_finance_item(p_org, p jsonb)` (rol → abonelik → girdi kapıları; audit `finance_item.saved`). `incomes`/`expenses`: `kalem`, `payment_method`, `counterparty`, `file_path`/`file_mime`/`file_name` + CHECK'ler ve `(organization_id, kalem)` FK; kategori CHECK'leri 14/9; `save_expense`/`save_income` kalem kapısı (grup kalemden türer, istemciden `category` okunmaz; pasif kalem yeni kayıtta reddedilir). Kova `finance-documents` (10 MB, 4 mime) politikasız; `expenses`'te service_role yalnız üç dosya kolonunda UPDATE. pgTAP: 136 (118 iddia), 137, güncellenen 40/81/47/82.
- **Edge Function (Koşu B):** `manage-finance-documents` (`request-upload` / `finalize` / `sign-view` / `delete`; HMAC `upload_sig`, magic-byte, 3600 s imzalı görüntüleme; satır erişimi KULLANICI istemcisiyle — RLS kampüs sınırı korunur; finalize yarış koruması: dosya kolonu `.eq('file_path', eski)` + `.select('id')`, 0 satırda 409). Saf `yol.ts` vitest'le aynı kaynaktan test edilir. Bekçiler: `ef-cors-guard` 25 → 26, `destek-kesme-bekci` 13 → 14 / 36 → 39, `dekont-bucket-guard` finance kovası (Koşu D).
- **İstemci (Koşu B–D):** `features/finance/donem.ts` (bu ay · geçen ay · son 3 ay · son 12 ay · eğitim yılı · özel), `filtre.ts` (grup/kalem/Türkçe varyantlı arama), `api.ts` (aralıklı sorgu anahtarları, katalog, dosya akışı `request → uploadToSignedUrl → finalize`), bileşenler `KalemSecici` (gruplu Radix Select, "Sık kullanılanlar"), `BelgeDosyasiAlani` (`FileTrigger`), `DefterFiltre`, `DonemSecici`, `KalemKatalogSheet` + `KalemFormu`, `ExcelAktarDugmesi` (`finans-excel.ts`: Gelir/Gider sayfaları, 11 kolon, TOPLAM, tarihler UTC gece yarısı). Formlar düzenleme (`kayit`) ve kopya (`kopya`) kipleriyle tek Sheet'te; kalem seçimi belge türünü ve boş açıklamayı doldurur. Veri dışa aktarma paketine `mali.finance_items` sayfası (35 sayfa / 33 katalog) ve yeni sütunlar. Yardım Merkezi'nde muhasebe ve yönetici Gelir-Gider konuları altı adım.
- **Tasarım:** token'lar ve `components/ui/`; grup etiketi accent pill (14 + 9 eşleme); 320 px'te Select listeleri kullanılabilir alana sığar (`max-w` popper değişkeni, satır kaydıran seçenekler), 720 px yükseklikte liste pencereye sığar (`max-h` popper değişkeni — Koşu F; G99 öncesi kusur).

## 4. Koşular

| Koşu | Workflow | Sonuç | Commit | Not |
|---|---|---|---|---|
| A — veri | `wf_9f6a4559-197` | yükseltildi (tur 1) | `f0aa1dda` | pgTAP yeşil; plan kusurları (accent eşlemeleri ve sayı testleri yasak dosyalardaydı) |
| A-D1 | `wf_1918e8eb-b94` | kabul (tur 0) | `9b20520b` | 14/9 accent, sayı testleri, `income` kayıt türü etiketi |
| B — EF + API | `wf_15a22ed0-fd0` | kabul (tur 1) | `2abfdbb5` | devir: `sayfa-aciklama-uzunlugu.test.ts` (Sonnet-B); finalize yarış koruması |
| C — ekran | `wf_879b8c54-487` | kabul (tur 0) | `a7c24b37` | 22 dosya; Sonnet-B işi sınıflandırıcı zaman aşımı nedeniyle Fable elle inceledi |
| C-D1 | `wf_a3129b03-14b` | kabul (tur 0) | `28704a53` | 320 px Select, belge hata metinleri, api.ts kalıntısı |
| D — panel/Excel/export | `wf_3d561424-b78` | kabul (tur 0) | `ad15d103` | bölme Opus'u 5 plan hatasını kanıtla düzeltti |
| D-D1 | `wf_2f6a4795-548` | kabul (tur 0) | `82d80ac2` | Grup sütunu etiketle, Title Case, seed tarihleri, yer tutucu |
| E — e2e | `wf_e7af9270-b89` | kabul (tur 0, tek kart) | `396c44dd` | 29 spec 49/49 |
| F — süpürme | `wf_fae5dfec-848` | kabul (tur 0) | `017e5210` | Select yükseklik, bayat yorumlar, regresyon testi |
| G — açık kalemler | `wf_62798e9a-ac3` | kabul (tur 0) | `fb2f5ff5` | 4 ölü anahtar; sürücü özet Excel tarihleri `Date.UTC` |
| H — Excel İstanbul günü | `wf_88cce2a4-538` | kabul (tur 0) | `419b4897` | `lib/excel.ts` merkezi dönüşüm; yoklama 'Gün' gerçek tarih; 4 ölü anahtar |
| I — platform Excel'i | `wf_d2e436b1-852` | kabul (tur 0) | `af748672` | EF `export-xlsx` + `_shared/takvim.ts`; indirme adları İstanbul günü |
| J — son adlar | `wf_86a36882-992` | kabul (tur 0) | `1bfd4692` | platform yedek adı + veli JSON paketi adı |

Kapanış sonrası (2026-10-02, kullanıcı "açık kalemleri çözelim"): G–J koşuları hepsi tur 0 kabul; ortak kök neden exceljs seri tarihinin UTC'den hesaplanması — İstanbul'da 00:00–03:00 arasındaki an bir gün önce görünüyordu. Çözüm merkezi: istemci `lib/excel.ts` (`istanbulBugun`), EF `platform-admin/export-xlsx.ts` (`_shared/takvim.ts`), indirme dosya adları İstanbul takvim günü; yoklama Excel'i 'Gün' sütunu gerçek tarih hücresi; finans metinlerinde sekiz ölü anahtar silindi. Kapılar her koşuda tam vitest + build + bundle; H/I'da üç saat diliminde (UTC, Europe/Istanbul, America/New_York) kanıt, I'da deno check. EF değişikliği (I) prod'a deploy ile yansır.

Devirler (kullanıcıya raporlandı): Koşu A tur 1 `47_lokasyon_damga.sql` + `82_g30_gider_belge.sql` (Sonnet-B); Koşu B tur 1 `apps/web/tests/features/sayfa-aciklama-uzunlugu.test.ts` (Sonnet-B). Diğer koşularda devir yok.

## 5. Kapılar (kapanış)

Fable kapıları (2026-10-02, kod HEAD `017e5210`, yerel Supabase 2.116.0):

| Kapı | Sonuç |
|---|---|
| `tsc --noEmit` | 0 |
| `npm run build` | 0 |
| `npm run lint` (web + shared) | 0 |
| `npm run check:bundle` | 243,29 KB ≤ 260 KB |
| `deno check` (`manage-finance-documents`, `help-center`) | 0 |
| Tam vitest | 477 dosya / 8493 test yeşil |
| `db reset` → `test db` (pgTAP) | 142 dosya / 6840 iddia PASS |
| Tüm e2e (29 spec, taze seed, edge restart) | 49 / 49 yeşil (4,6 dk) |

Koşu bazında Opus kapıları (gerçek tarayıcı ölçümleri dahil) plan dosyasının her koşu sonuç kaydında; Koşu E ve F kapılarında 29 spec iki kez daha yeşil koştu.

## 6. Dersler

- Grup listesi genişleyince `Record<Category, …>` tüketicileri ve sayı sabitleyen testler aynı koşuda olmalı (`grep -rn "EXPENSE_CATEGOR" apps/web/tests`).
- Paylaşılan zod şeması değişen koşuya o şemayı test eden dosya da girer; metin değiştiren koşuya metni EXACT bekleyen bekçi girer; donmuş liste/sayım testleri koşudan önce komşu kimlikle grep'lenir (`data-export` 34 sayfa listesi).
- Yeni Edge Function dizini için yerel yığın `supabase stop` + `start` ister (`docker restart` yetmez: "Function not found").
- Satır sonu `git ls-files --eol` ile ölçülür; Git Bash'te metin kipinde CR sayan grep yanıltır.
- Fable'ın plan yama betiklerinde `String.replace` ikinci argümanı fonksiyon olmalı (`$'` kalıbı dosyayı çoğaltır — 2026-10-02 plan ve hafıza dosyası bozuldu, geri yazıldı).
- e2e: sonner toast'ları `[data-sonner-toaster]` ile aranır; modal Sheet açıkken uygulama kökü `aria-hidden`; `keepPreviousData` dönem değişiminde eski satırları bir süre tutar; `operasyon.spec` idempotent değil (kapı sırası `db reset` → `test db` → tüm e2e); seed okula yazan spec sayısı 4.
- Radix: `SelectValue` className'i yok sayar (kesme sarmalayıcıyla); Select listesi popper değişkenlerine bağlanmadıkça 320 px genişlik ve 720 px yükseklikte taşar.
- exceljs seri tarihi UTC'den hesaplar (`25569 + getTime/86400000`); tarih hücresine giden her Date İstanbul takvim gününün UTC gece yarısı olmalı — artık merkezi (`lib/excel.ts` `hucreDegeri`, EF `_shared/takvim.ts`); saf tarih üreticileri `Date.UTC` ile kurar, zaman damgaları merkezde dönüşür. Testler `Date.UTC` sabitleriyle TZ'den bağımsız; saat dilimi deneyi PowerShell `$env:TZ` ile (Git Bash Olson adlarını node'a geçirmez). Vitest TZ pini `process.env.TZ` + pin sigortası (`drivers-excel-tarih.test.ts`).

## 7. Açık kalemler ve 🔒 kullanıcı adımları

- Push ve deploy yok; kullanıcı kararı. Deploy sonrası `finance-documents` kovasının migration ile oluştuğu Supabase panelinden kontrol edilir (politika YOK olmalı).
- Mali müşavirle THP kodu teyidi (katalogdaki kodlar MEGEP gelir tablosundan; okul kendi kodunu Kalemler panelinden düzenleyebilir).
- Yerel ortamda imzalı görüntüleme adresi `http://kong:8000` döner ve tarayıcıda açılmaz (belgeli ortam sınırı, docs/audit/89); canlıda gerçek adres döner.
- (Çözüldü, G–J) sürücü özet Excel tarihleri, zaman damgalı Excel kolonları, platform Excel'i (EF), indirme dosya adları — hepsi İstanbul takvim günü; finans metinlerinde sekiz ölü anahtar silindi. Kalan tek UTC kullanımı `summaries/api.ts:336` sorgu eşiği (dosya adı değil; bilinçli bırakıldı).
- Oturumlu canlı duman (deploy sonrası, kurucu + muhasebe): kalem seçimi, belge yükleme/görüntüleme/kaldırma, düzenle/kopyala, dönem ve süzgeç, Kalemler paneli (özel kalem + pasifleştirme), Excel'in Excel/LibreOffice'te açılması, veri dışa aktarma paketinde "Gelir-Gider Kalemleri" sayfası, Yardım Merkezi konuları, 320 px.
