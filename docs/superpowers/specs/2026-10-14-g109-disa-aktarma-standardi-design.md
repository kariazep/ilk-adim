# G109 — Dışa aktarma standardı: Excel / CSV / PDF raporu — Tasarım

**Tarih:** 2026-10-14 · **Durum:** kullanıcı incelemesi bekliyor · **Yol:** mimari (brainstorming → spec → plan →
`fable-opus-sonnet` koşuları) · **Kaynak istek (birebir):** "CSV İndir / PDF Rapor kısımlarını uygulamadaki uygun
yerlere profesyonel ve kusursuz bir şekilde yerleştir. Çalışıp çalışmadığını kontrol et ve gerekli tüm düzeltmeleri yap."

**Kullanıcı kararları (2026-10-14, AskUserQuestion, birebir):** K-G109-1 "Excel + CSV (Recommended)" ·
K-G109-2 "Tarayıcı yazdırma (Recommended)" · K-G109-3 "Çekirdek + 3 ekran" · K-G109-4 "Başlıktakiler ortak menüye,
karttakiler kalır (Recommended)".

---

## 0. Özet (sade dil)

Bugün uygulamada bir listeyi dosya olarak indirmek ya da kâğıda dökmek ekrandan ekrana değişiyor: bazı ekranlarda
"Excel İndir", bazılarında "Excel'e aktar", bazılarında "Yazdır" düğmesi var; dokuz liste ekranında ise hiçbiri yok.
Bu iş tek bir ortak düğme getiriyor: sayfa başlığının sağında **"Dışa aktar"** düğmesi; açılınca üç seçenek —
**Excel dosyası (.xlsx)**, **CSV dosyası (.csv)** ve **PDF raporu (yazdır)**. Üçü de ekranda o an görünen,
süzgeçlenmiş listeyi aynı sütunlarla üretir. PDF raporu tarayıcının yazdırma penceresini açar; okul adı, logo,
tarih ve uygulanan süzgeç başlıkta yazar; "PDF olarak kaydet" seçildiğinde dosya adı anlamlıdır
(ör. `Aidat Listesi — 14.10.2026.pdf`).

Düğme on bir ekrana geliyor (Aidatlar, Yoklama Geçmişi, Öğrenciler, Personel, Sınıf Listesi, Servis Güzergâhları,
İzinler, Takvim, Öğretmen Özeti, Veli Özeti, Veliler) ve iki ekrandaki başlık düğmesi (Gelir-Gider "Excel'e aktar",
Öğrenciler "Acil Durum Listesi") bu menünün içine taşınıyor. Kart içindeki mevcut düğmeler (Evrak Özeti, Sağlık,
Şoförler, Analitik blokları, Aday Kartı, Kura) yerinde kalıyor. İşin ilk adımı, bugün var olan 16 dışa aktarma ve
yazdırma noktasının gerçek tarayıcıda tek tek denenmesi; bozuk olan düzeltilir.

Veliler ekranındaki dışa aktarma telefon ve e-posta içerdiğinden yalnız kurucuya açıktır ve her indirme KVKK
denetim kaydı bırakır (G69 "Okul Veri Paketi" ile aynı kayıt). Öğrenci ve personel listelerine telefon/e-posta
yazılmaz; bunlar ekranda da maskeli gösterilir ve tam veri için G69 veri paketi vardır.

---

## 1. Kararlar

### 1.1 Kullanıcı kararları

| # | Karar | Sonuç |
|---|---|---|
| K-G109-1 | Biçim: Excel + CSV | Excel (.xlsx) ana biçim (G19'dan beri standart; tarih/sayı hücre tipi, Türkçe karakter güvenli). CSV ikinci seçenek: UTF-8 **BOM'lu**, ayraç **noktalı virgül**, satır sonu CRLF, yalnız sütun başlığı + veri (başlık satırı yok — başka programa aktarım için). |
| K-G109-2 | PDF: tarayıcı yazdırma | Ortak `YazdirmaAnteti` (okul adı/logo/kampüs/tarih/süzgeç) + tablo + `YazdirmaAltBilgi` (yazdıran, toplam kayıt); `belgeAdiylaYazdir` ile `document.title` → "PDF olarak kaydet" dosya adı. Sunucu PDF'i (G46/G89 `document-pdf`) resmî belgelere özgü kalır. |
| K-G109-3 | Kapsam: çekirdek + 3 | 11 ekran (§4.2) + 2 taşıma (§4.3). |
| K-G109-4 | Mevcutlar: başlıktakiler menüye, karttakiler kalır | `/finance/analytics` başlık "Excel'e aktar" ve `/children` başlık "Acil Durum Listesi" menüye taşınır; kart içindeki 9 nokta DEĞİŞMEZ, yalnız doğrulanır (§6). |

### 1.2 Tasarım kararları (bu spec'te alındı)

| # | Karar | Gerekçe |
|---|---|---|
| D1 | **Tek tanım → üç çıktı.** Her ekran bir `DisaAktarimTanimi<T>` yazar (sütunlar + satır kaynağı + süzgeç özeti); Excel, CSV ve PDF aynı tanımdan üretilir. | Sütun tutarsızlığı imkânsızlaşır; ekran başına test tek nesneyi ölçer. |
| D2 | **Menü, ayrı düğmeler değil.** Tetik `Button secondary` "Dışa aktar" (ikon `Download` + `ChevronDown`), Radix `DropdownMenu`; öğeler: "Excel dosyası (.xlsx)", "CSV dosyası (.csv)", ayraç, "PDF raporu (yazdır)". | Başlık şeritleri zaten 2–3 eylem taşıyor; üç biçim × 11 ekran ayrı düğme olarak 33 düğme eder. §9.4 md.15: üst panel/başlık eylemleri `secondary`, "+ Yeni" `primary` — tek primary korunur. |
| D3 | **Satırlar tembel ve tam.** Tanım `satirlariGetir(): Promise<{ satirlar: T[]; kirpildi?: boolean }>` verir; sayfalı ekranlar (Aidatlar, Öğrenciler, Sınıf Listesi, Veliler) tüm sayfaları imleçle okur; tavan `DISA_AKTARIM_SATIR_TAVANI = 10 000` (platform `EXPORT_TAVAN` 50 000'in altında; istemci belleği). Tavana ulaşılırsa dosya yine iner, bilgi toast'ı: "İlk 10.000 kayıt aktarıldı; listeyi süzerek daraltın." | Ekranda 25'lik sayfa görünür; dışa aktarım ekranın gösterdiğini değil süzgecin tamamını vermeli (G06 B5 dersi: dışa aktarım süzgeci izler). |
| D4 | **CSV'de başlık satırı yok.** Yalnız sütun başlıkları + veri. Metadata (okul, tarih, süzgeç) Excel'in başlık satırlarında ve PDF antetinde kalır. | CSV'nin işi başka programa aktarım; üst satırlar içe aktarmayı bozar. |
| D5 | **CSV hücre kuralları:** RFC 4180 tırnaklama (`;` `"` CR LF içeren alan tırnaklanır, `"` ikilenir); formül enjeksiyonu koruması (`=` `+` `-` `@` sekme CR ile başlayan metin `'` öneki alır — G06 Excel kontrol listesi); tarih `gg.aa.yyyy` (İstanbul takvim günü, `lib/excel.ts` `hucreDegeri` ile AYNI dönüşüm); sayı ondalık **virgül**, binlik ayraç yok (`1234,56`); `null` boş. | Türkçe Excel yerelinde `;` + ondalık virgül dosyayı tek tıkla açar; BOM Türkçe karakteri korur. |
| D6 | **PDF alanı yalnız yazdırma anında DOM'dadır** ve `document.body`'ye portal ile eklenir (`createPortal`). | `PageHeader` `actions` sarmalayıcısı `data-print-hidden`dır; alan menünün içinde kalsaydı kâğıda basılmazdı. KVKK kalıbı (G19 B1): alan "PDF raporu" seçilince mount olur, `window.print()` çağrısından hemen sonra kalkar — başka bir yazdırma alanıyla karışmaz. |
| D7 | **Kişisel veri sınırı.** Öğrenci listesi: birincil velinin ADI var, telefonu YOK. Personel listesi: telefon/e-posta YOK. Veliler: telefon/e-posta/adres VAR, yalnız `org.audit` (kurucu); her indirme (Excel/CSV/PDF ayrı) ÖNCE `log_organization_export({paketler:['veliler'], hassas:{tckn:false, saglik:false}})` RPC'sini çağırır (fail-closed: kayıt düşmezse dosya üretilmez; `mfa_gerekli` → "Veli listesini dışa aktarmak için iki aşamalı doğrulama gerekir."; `hiz_siniri` → "Çok sık dışa aktarım yapıldı; bir süre sonra yeniden deneyin."). Servis listesi: şoför telefonu ekranda maskesiz gösterildiğinden dosyada da var. | Ekranda `MaskeliDeger` + `pii.viewed` kaydıyla korunan alan dosyaya kayıtsız çıkamaz; G69 veri paketi aynı veriyi aynı RPC kaydıyla verir — tutarlılık. Kişiler sekmesi (`child_contacts`) dışa aktarılmaz. |
| D8 | **Başarı toast'ı yok, hata toast'ı var.** İndirme tarayıcıda zaten görünür; hata: "Dosya oluşturulamadı. Lütfen tekrar deneyin." Taşınan Gelir-Gider Excel'inin eski başarı toast'ı (`FINANCE_METIN.excel.basarili`) kalkar. | Mevcut 7 Excel noktasının 6'sı başarı toast'ı vermiyor; tek dil. |
| D9 | **Boş liste → tetik kapalı.** Ekran `disabled` verir (satır yok / sorgu bekliyor / sınıf seçilmedi). `satirlariGetir()` yine de boş dönerse PDF tablosunda tek satır "Dışa aktarılacak kayıt yok", Excel/CSV yalnız başlık satırlarıyla iner. | Boş dosya üretmek yanıltır; kapalı düğme nedenini `title` ile söyler. |
| D10 | **Sözcük birliği.** Tetik "Dışa aktar"; öğe adları biçimi söyler; yardım merkezi ve testler aynı dizgeyi kullanır (`UI_METIN.disaAktar`). Kart içi düğmelerin eski adları ("Excel İndir", "Excel'e aktar") K-G109-4 gereği değişmez. | Arayüz sözlüğü tutarlı; `yardim-icerik.test.ts` etiketleri gerçek arayüz metniyle eşler. |
| D11 | **Ekran başına dosya.** `features/<x>/disa-aktarim.ts` (saf: sütunlar + `tanimOlustur(...)`), rota yalnız `<DisaAktarMenusu tanim={…}/>` ekler. | Rota dosyaları büyümez; birim testi tanımı ölçer, rota testi yalnız menünün varlığını ve `disabled` kuralını. |
| D12 | **Gelir-Gider özel Excel.** Tanım `excelIndir?: () => Promise<void>` ile mevcut çok sayfalı defteri (`finansDefteriIndir`) kullanır; CSV ve PDF ise gelir+gider birleşik "defter satırları"ndan üretilir (§4.3). | Mevcut Excel defteri (G99) üç sayfalı ve test kilitli; bozulmaz. Taslaktaki "Dönem Raporu (CSV)" düğmesi bu CSV ile karşılanır. |

---

## 2. Mevcut durum ve ölçümler (2026-10-14, HEAD `b533e113`, çalışma ağacı temiz)

### 2.1 Var olan dışa aktarma / yazdırma noktaları (doğrulama turunun listesi — §6)

| # | Ekran | Düğme | Mekanizma | Kod |
|---|---|---|---|---|
| 1 | `/reports/analytics` | 4 blokta "Excel'e aktar" | `lib/excel` çok sayfa | `features/analytics/components/excel-aktar-dugmesi.tsx` (BlokKabugu sağ üst) |
| 2 | `/finance/analytics` | başlık "Excel'e aktar" | `finansDefteriIndir` (3 sayfa) | `features/finance/components/excel-aktar-dugmesi.tsx` → **menüye taşınır** |
| 3 | `/documents` Evrak Özeti kartı | "Raporu Yazdır" · "Metin Kopyala" · "Excel İndir" · "Eksik evrak yazısı (N)" | `data-print-area` + `xlsxIndir` | `features/documents/components/evrak-ozet.tsx` |
| 4 | `/documents` hücre menüsü → Tebligat | "Yazdır / PDF" | modal + print area | `tebligat-modal.tsx` |
| 5 | `/health` istatistik kartı | "Listeyi Yazdır" · "Excel İndir" | print area + `xlsxIndir` | `saglik-istatistik.tsx` |
| 6 | `/health` satır | "Sağlık kartını yazdır" | print area | `saglik-tablosu.tsx` |
| 7 | `/transport` Şoförler sekmesi | "Excel İndir" | `xlsxIndir` | `drivers/components/sofor-ozet-kartlari.tsx` |
| 8 | `/children` | başlık "Acil Durum Listesi" | print area (`AcilDurumListesiYazdirmaAlani`) | `routes/children/index.tsx` → **menüye taşınır (ek öğe)** |
| 9 | `/lottery/applications` Aday Kartı diyaloğu | "Excel'e Aktar" · "Yazdır / Tümünü Yazdır" | `xlsxIndir` + print area | `lottery/components/aday-karti.tsx` |
| 10 | `/lottery/results` | "Tutanağı İndir" · "Denetim ekini indir" | `lottery-report` EF (pdf-lib) + imzalı URL | `routes/lottery/results.tsx` |
| 11 | `/children/:id` Aidat sekmesi | "Makbuz PDF" (satır) | `document-pdf` EF `receipt` | `fees/components/makbuz-dugmesi.tsx` |
| 12 | `/children/:id` Evraklar sekmesi | "PDF üret ve kaydet" · "Üretilen belgeler → İndir" · "Formu hazırla → Yazdır" | `document-pdf` EF `generate` + imzalı URL; `KayitFormuModal` print | `cocuk-evrak-karti.tsx`, `uretilen-belgeler.tsx`, `kayit-formu-modal.tsx` |
| 13 | `/announcements` İncele | "Yazdır" | print area | `yazdir-onizleme.tsx` |
| 14 | `/reminders/manual` | "Yazdır / PDF" · "Kopyala" | print area | `hatirlatma-taslak.tsx` |
| 15 | Resmî Yazı modalı (health/children/fees) | "Yazdır / PDF" · "Kopyala" | print area | `resmi-yazi-modal.tsx` |
| 16 | Veri paketleri: `/settings/kayit/kvkk` Okul Veri Paketi · Hesabım "Verilerim" · `/staff` satır "Veri paketini indir" · veli portalı "Verilerim" (Excel/JSON) · Gelişim raporu "Yazdır" · `/children/import` ve `/staff/import` şablon + davet bağlantıları Excel · MFA kurtarma kodları yazdır | `workbookIndir` / JSON Blob / print | `data-export/*`, `parent-portal/*`, `children/import/*`, `mfa/components/kurtarma-kodlari.tsx` |
| P | Platform `/admin/organizations` · `/admin/requests` · `/admin/audit` | "Excel'e aktar" | `platform-admin` EF `export` (sunucu xlsx, tavan 50 000) | `use-excel-aktar.ts` |

### 2.2 Dışa aktarması olmayan liste ekranları (K-G109-3 kapsamı)

| Ekran | Rota | Veri kaynağı | Sayfalama | Başlıktaki mevcut eylemler |
|---|---|---|---|---|
| Aidatlar | `/fees` | `fetchInvoicesPage` (durum/sınıf/ay süzgeci, kampüs) | 25/sayfa, imleç (`useInfiniteQuery`) | "Planlar" (secondary) · "Fatura Üret" (primary) |
| Yoklama Geçmişi | `/attendance/history` | `fetchDailySheet(orgId, classId, date)` + veli/kişi ad çözümü | yok (sınıf × gün) | "Bugünkü Yoklama" (secondary) |
| Öğrenciler | `/children` | `fetchChildrenPage` (arama/sınıf/durum, kampüs) | 25/sayfa, imleç | "Acil Durum Listesi" (secondary) · "Excel'den içe aktar" · "Öğrenci Ekle" (primary) |
| Personel | `/staff` | `fetchStaffMembers(orgId, kampüs)` | yok | "Personel Ekle" (primary) · "Excel'den içe aktar" (secondary) |
| Sınıf Listesi | `/classes/:classId` | `fetchChildrenPage({classId})` — ekran yalnız İLK sayfayı gösterir, "Tümünü gör" `/children`a gider | 25/sayfa | "Düzenle" · "Sınıfı Sil" (canManage) |
| Servis Güzergâhları | `/transport` (`?sekme=guzergahlar`) | `fetchServiceRoutes` + `fetchTransportChildren` + sayımlar | yok | "+ Güzergâh" (primary, canManage) |
| İzinler | `/leave` | `fetchStaffLeaves` → `leavesKampus` | yok | "İzin Talebi" (primary) |
| Takvim | `/calendar` | etkinlikler → `filtrelenmis` (tür sekmesi + arama) | yok | "Yeni Etkinlik" (primary, koşullu) |
| Öğretmen Özeti | `/ozet/ogretmen` | `SinifSatiri[]` (hesaplar.ts) | yok | yok |
| Veli Özeti | `/ozet/veli` | 4 sorgu → `VeliOzetBloklari` sayıları + dekont kuyruğu | yok | yok |
| Veliler | `/guardians` (`veliler` sekmesi) | `useVeliler` → `fetchGuardiansPage` (arama/portal/sınıf/çok çocuk) | 25/sayfa, imleç (`useImlecliListe`) | yok |

### 2.3 Ortak altyapı (var olan, yeniden kullanılacak)

- `apps/web/src/lib/excel.ts`: `ExcelKolon<T>` (`baslik`, `deger`, `tip: 'metin'|'sayi'|'tarih'`, `genislik?`), `xlsxIndir`,
  `bosWorkbook`/`sayfaEkle`/`workbookIndir` (dosya adı `${govde}_${YYYY-MM-DD}.xlsx`, İstanbul günü), tarih hücresi
  İstanbul takvim günü (G99-H).
- `apps/web/src/lib/print.ts`: `belgeAdiylaYazdir(belgeAdi)` (document.title → "PDF olarak kaydet" adı; afterprint geri yükler).
- `apps/web/src/components/ui/yazdirma-anteti.tsx`: `YazdirmaAnteti` (okul/logo/kampüs/belge/tarih/süzgeç), `YazdirmaAltBilgi`
  (`yazdiran`, `tarih`, `sayfaNotu`) — `YazdirmaAltBilgi` bugün HİÇBİR ekranda kullanılmıyor (grep 0); bu işte PDF tablosu kullanır.
- `apps/web/src/styles/print.css` (G93-E sözleşmesi): `[data-print-hidden]`, `body:has([data-print-area]) [data-print-baslik]`,
  `tr { break-inside: avoid }`, `thead { display: table-header-group }`, A4 15 mm, beyaz zemin siyah metin.
- `components/ui/dropdown-menu.tsx` (Radix; `quick-actions.tsx` "+ Yeni" kalıbı: `DropdownMenuTrigger asChild` + `Button`).
- `features/locations/filter.ts`: `kampusFiltresi`, `kampusKolonuGorunur`, `kampusCiktiEtiketi`.
- `features/auth/hooks/use-profile.ts` `useProfile().fullName` (yazdıran adı; topbar aynı kaynağı kullanır).
- `features/data-export/api.ts` `logOrganizationExport` (RPC `log_organization_export`, G69 §7.2y) — Veliler için.
- `features/platform-admin/use-imlecli-liste.ts` — yalnız platform; okul ekranlarında imleçli sayfalar `useInfiniteQuery`/`useImlecliListe`.
- Şema bekçileri: `tests/design-guard.test.ts` (ham `<button>`/`<input>` yok; `components/ui/*` `features/` ithal etmez; PageHeader
  `actions` `data-print-hidden`), `tests/print-alanlari.test.ts` (yazdırma alanı yalnız tıklanınca DOM'da), `tests/ui/showcase.test.tsx`
  (`SECTION_TITLES`'tan türer), `scripts/check-bundle-budget.mjs` (giriş paketi 260 KB gzip).

### 2.4 Metin/sözlük gerçekleri

- Mevcut Excel düğme etiketleri üç farklı yazımda: "Excel İndir" (documents, health, drivers), "Excel'e aktar" (analytics, finance,
  children-import), "Excel'e Aktar" (lottery), "Excel indir" (data-export). K-G109-4 gereği kart içindekiler değişmez; yeni sözlük
  yalnız menüde (D10).
- Yardım merkezi (`supabase/functions/help-center/icerik/konular-*.ts`) Gelir-Gider ve Analitik için "Excel'e aktar" diyor; Gelir-Gider
  satırı "Dışa aktar" olarak güncellenir, kapsamdaki ekranların konularına tek cümle eklenir (§5.7).
- `UI_METIN.yazdirma` (`tarih`, `filtre`, `filtreYok`, `yazdiran`) var; `UI_METIN.disaAktar` eklenir.

---

## 3. Tek tanımlar

- **Dışa aktar menüsü** — `DisaAktarMenusu` (`components/ui/disa-aktar-menusu.tsx`): tetik + üç öğe (+ ekranın ek öğeleri).
- **Dışa aktarım tanımı** — `DisaAktarimTanimi<T>` (`lib/disa-aktarim.ts`): bir ekranın tek sütun tanımı ve satır kaynağı.
- **PDF raporu** — `YazdirmaTablosu` (`components/ui/yazdirma-tablosu.tsx`) ile üretilen yazdırma alanı; "PDF" sözcüğü kullanıcıya
  tarayıcının "PDF olarak kaydet" seçeneğini anlatır, sunucu PDF'i değildir.
- **Süzgeç özeti** — antet/başlık satırındaki "Durum: Gecikmiş · Sınıf: Papatya" dizgesi; `null` → "Filtre uygulanmadı".
- **Tam küme** — ekranın süzgecine uyan TÜM satırlar (sayfalama aşılır), tavan 10 000.

---

## 4. Tasarım — kullanıcı akışları

### 4.1 Menü (her ekranda aynı)

```
┌ Sayfa başlığı ──────────────────────────────────────────────────────────────┐
│ Aidatlar                                   [Planlar] [⇩ Dışa aktar ▾] [Fatura Üret] │
│ Faturalar, tahsilatlar ve geciken ödemeler.      ┌────────────────────────┐          │
│                                                  │ ▤ Excel dosyası (.xlsx)│          │
│                                                  │ ▤ CSV dosyası (.csv)   │          │
│                                                  │ ─────────────────────  │          │
│                                                  │ 🖶 PDF raporu (yazdır)  │          │
│                                                  └────────────────────────┘          │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Yerleşim: `PageHeader` `actions` içinde, varsa primary eylemin ("+ …", "Fatura Üret") hemen solunda; diğer secondary
  eylemlerin sağında. Mobilde `flex-wrap` sarar; etiket kısadır ("Dışa aktar").
- Tetik: `Button variant="secondary" size="md"`, sol ikon `Download` (14), sağ `ChevronDown` (14); `loading` üretim sürerken;
  `disabled` ekranın verdiği koşulda (`title` nedenini söyler: "Dışa aktarılacak kayıt yok").
- Öğeler (`DropdownMenuItem`, ikon `FileSpreadsheet` / `FileText` / `Printer`): "Excel dosyası (.xlsx)" · "CSV dosyası (.csv)" ·
  `DropdownMenuSeparator` · "PDF raporu (yazdır)". Ekranın ek öğeleri (ör. "Acil Durum Listesi (yazdır)") ikinci ayraçtan sonra.
- Akış (her öğe): `satirlariGetir()` → (tavan kırpıldıysa bilgi toast'ı) → biçim üreticisi → indirme/yazdırma. Hata → tek hata
  toast'ı; tetik yeniden kullanılabilir. Çift tıklama kapalı (`loading`).
- PDF: alan `document.body`'ye portal ile `hidden print:block` + `data-print-area` olarak mount edilir → commit sonrası effect
  `belgeAdiylaYazdir(belgeAdi)` → alan kalkar. `document.title` = "{belgeAdi} — gg.aa.yyyy".
- Yazdırma alanı içeriği (`YazdirmaTablosu`): `YazdirmaAnteti` (okul adı, logo, kampüs etiketi, belge adı, tarih, süzgeç özeti) →
  varsa özet satırları (iki sütunlu küçük tablo: "Toplam tutar 12.500,00 ₺") → tablo (sütun başlıkları `th scope="col"`; sayı sağa
  hizalı, `tr-TR` en çok 2 ondalık; tarih `gg.aa.yyyy`; boş → "—") → `YazdirmaAltBilgi` (`yazdiran` = `useProfile().fullName`,
  `sayfaNotu` = "Toplam N kayıt").

**Durum matrisi (satır = durum, sütun = görsel öğe; boş hücre yok):**

| Durum | Tetik | Öğeler | Toast | Yazdırma alanı |
|---|---|---|---|---|
| Ekran verisi yükleniyor | `disabled` (title "Veriler yükleniyor") — Koşu B notu: fees/children/staff iskelet dalında başlığı erken döndürür, menü hiç çizilmez; satır yalnız history gibi başlığı yüklenirken de çizen ekranlarda etkin (dal savunma amaçlı kalır) | açılmaz | yok | yok |
| Liste boş / sınıf seçilmedi | `disabled` (title ekranın verdiği neden) | açılmaz | yok | yok |
| Ekranın sorgusu hata verdi, başlık görünür (transport / history / classes) | `disabled` (title "Veriler yüklenemedi" — Koşu C bulgusu, Koşu D T5d; fees/children/staff hata dalında başlığı çizmez) | açılmaz | yok | yok |
| Hazır | etkin | 3 (+ ek) öğe | yok | yok |
| Üretim sürüyor (getir + biçim) | `loading` (spinner, `aria-busy`) | kapalı | yok | PDF'te mount (yalnız print anında) |
| Tam küme tavanı aşıldı | `loading` → etkin | — | bilgi: "İlk 10.000 kayıt aktarıldı; listeyi süzerek daraltın." | dosya yine üretilir |
| Hata (getir/biçim/RPC) | etkin | — | hata: "Dosya oluşturulamadı. Lütfen tekrar deneyin." (Veliler: `mfa_gerekli` / `hiz_siniri` özel metinleri, D7) | kalkmış |
| `satirlariGetir()` boş döndü | etkin | — | yok | PDF: tek satır "Dışa aktarılacak kayıt yok"; Excel/CSV başlıklarla iner |
| Yetkisiz (yalnız Veliler: `org.audit` yok) | menü HİÇ render edilmez | — | — | — |
| Yazdırma tamamlandı / iptal | etkin | — | yok | kalkmış, `document.title` eski değer |

### 4.2 Ekranlar (K-G109-3: çekirdek 7 + 3) — sütunlar, satır kaynağı, süzgeç özeti

Sütun tipleri `metin | sayi | tarih` (`ExcelKolon.tip`). "Kampüs" sütunu yalnız `kampusKolonuGorunur(locations, activeLocationId)` iken.
Etiketler ilgili `*_METIN` sözlüklerinden (yeni anahtarlar o dosyaya eklenir; ham dize YOK).

| # | Ekran · belge adı · dosya gövdesi | Satır kaynağı (tam küme) | Sütunlar | Süzgeç özeti | PDF özet satırları | Rol |
|---|---|---|---|---|---|---|
| E1 | Aidatlar · "Aidat Listesi" · `aidat-listesi` | `tumSayfalariOku(fetchInvoicesPage(orgId, {status, classId, month}, imleç, kampüs))` | Öğrenci (ad soyad) · Sınıf (ad / "Sınıf yok") · Plan · Vade Tarihi (tarih) · Tutar (sayı) · Ödenen (sayı) · Kalan (sayı, `invoiceKalan`) · Durum (`FEE_STATUS_LABEL`) · Not · Kampüs | "Durum: … · Sınıf: … · Ay: … · Kampüs: …" (seçili olanlar) | Toplam tutar (iptal hariç) / Ödenen (iptal hariç) / Kalan (iptal hariç) — iptal faturalar özete girmez, tabloda satır olarak kalır (K-G109-8/16) | ekranla aynı (`fees.manage`) |
| E2 | Yoklama Geçmişi · "Yoklama Çizelgesi" · `yoklama-cizelgesi` | `rows` (eager); tetik `!classId \|\| rows.length === 0` iken kapalı | Öğrenci · Durum (`ATTENDANCE_METIN.durum`, `null` → "İşaretlenmedi") · Giriş (HH:mm, ekranla aynı — cihaz saati; Koşu B Fable kararı, plan §5 sonuç kaydı md. 4) · Çıkış (HH:mm) · Teslim Alan (çözülmüş veli/kişi adı) · Not | "Sınıf: … · Tarih: gg.aa.yyyy" | Geldi / Gelmedi / Geç geldi / İzinli / İşaretlenmedi sayıları | `attendance.history` |
| E3 | Öğrenciler · "Öğrenci Listesi" · `ogrenci-listesi` | `tumSayfalariOku(fetchChildrenPage(orgId, filters, imleç, kampüs))` | Ad Soyad · Doğum Tarihi (tarih) · Yaş (sayı, `childAge`) · Sınıf · Birincil Veli (yalnız ad; D7) · Durum (çocuk durum etiketi) · Fotoğraf Rızası (Evet/Hayır) · Kampüs | "Arama: '…' · Sınıf: … · Durum: … · Kampüs: …" | Toplam öğrenci | ekranla aynı; muhasebe dalı (`muhasebe-liste`) menü ALMAZ |
| E3-ek | Ek öğe "Acil Durum Listesi (yazdır)" | mevcut `emergencyQuery` + `AcilDurumListesiYazdirmaAlani` AYNEN (tetikleyici başlık düğmesinden menü öğesine taşınır) | — | — | — | aynı |
| E4 | Personel · "Personel Listesi" · `personel-listesi` | `query.data` (eager, kampüs süzgeçli; listedeki arama kutusu dışa aktarımı DARALTMAZ — bilinçli, arama bul-tıkla aracıdır) | Ad Soyad · Görev (`personelRolEtiket`) · Varsayılan Vardiya (`vardiyaEtiket`) · Pazartesi…Cuma (5 sütun, `GUN_ETIKETLERI`, `fullWeeklyShifts`) · Durum (Aktif/Arşivli) · Kampüs. Telefon/e-posta YOK (D7) | "Kampüs: …" ya da null | Toplam personel / Bugün izinli | `org.staff` ekranı; menü ekranı gören herkese |
| E5 | Sınıf Listesi · "Sınıf Listesi — {sınıf adı}" · `sinif-listesi-{sınıf slug}` | `tumSayfalariOku(fetchChildrenPage(orgId, {search:'', classId, status:null}, imleç))` — ekran ilk 25'i gösterse de dosya TAM listedir | Ad Soyad · Doğum Tarihi (tarih) · Yaş (sayı) · Durum · Birincil Veli (ad) | "Eğitim yılı: … · Grup: Sabah Grubu / Öğle Grubu" (sınıf formunun `Grup` alanıyla aynı sözcükler — Koşu C bulgusu, Koşu D T10b; ilk sürüm "Vardiya" yazıyordu) | Mevcut / Kapasite | ekranla aynı |
| E6 | Servis Güzergâhları · "Servis Listesi" · `servis-listesi` | `routes × rotayaAtanmisCocuklar(children, route.id)` düzleştirilir; öğrencisiz güzergâh tek satır (Öğrenci "—"); yalnız `aktifSekme === 'guzergahlar'` iken menü | Güzergâh · Plaka · Şoför · Şoför Telefonu · Kapasite (sayı) · Öğrenci (ad soyad) · Güzergâh Durumu (Aktif/Pasif) | "Kampüs: …" ya da null | Güzergâh sayısı / Taşınan öğrenci | ekranla aynı (teacher dahil) |
| E7 | İzinler · "İzin Listesi" · `izin-listesi` | `leavesKampus` (eager; listedeki durum sekmesi dışa aktarımı daraltmaz — bilinçli, hepsi dosyada "Durum" sütunuyla) | Personel · İzin Türü (`izinTuruEtiket`) · Başlangıç (tarih) · Bitiş (tarih) · Gün (sayı, `leaveSureGunSayisi`) · Durum (`LEAVE_METIN.durum`) · Not · Karar Veren · Karar Notu · Talep Tarihi (tarih) | "Kampüs: …" ya da null | Bekleyen / Onaylı / Reddedilen sayıları | `leave.manage` ekranı |
| E8 | Takvim · "Etkinlik Listesi" · `etkinlik-listesi` | `filtrelenmis` (tür sekmesi + arama; eager) | Tarih (tarih) · Başlık · Tür (`EVENT_TYPE_LABELS`) · Yer · Açıklama · Kaynak (Okul / MEB) | "Tür: … · Arama: '…' · Kampüs: …" (boş parçalar atlanır) | Toplam etkinlik | ekranla aynı |
| E9 | Öğretmen Özeti · "Öğretmen Özeti" · `ogretmen-ozeti` | `SinifSatiri[]` (eager) | Öğretmen · Sınıf · Geldi (sayı) · İzinli (sayı) · Yok (sayı) · Günlük Rapor (Yazıldı/Yazılmadı) | "Tarih: bugün · Kampüs: …" | Görevdeki öğretmen / Bekleyen mazeret | `summaries.view` |
| E10 | Veli Özeti · "Veli Özeti" · `veli-ozeti` | ölçüt/değer satırları (eager, 4 sorgu hazırken): Veli sayısı · Davet bekleyen · KVKK bekleyen · Aidat güncel oranı · Okuma oranı · Bekleyen dekont | Ölçüt · Değer (metin) | "Kampüs: …" (varsa; kampüs seçiliyken Davet satırı "Davet bekleyen (okul geneli)") | yok | `summaries.view` |
| E11 | Veliler · "Veli Listesi" · `veli-listesi` | ÖNCE `logOrganizationExport({organizationId, paketler:['veliler'], hassas:{tckn:false,saglik:false}})`; sonra `tumSayfalariOku(fetchGuardiansPage(orgId, suzgecler, imleç))`; yalnız `veliler` sekmesinde; menü yalnız `can('org.audit')` iken render | Ad Soyad · Telefon · E-posta · Adres · Çocuklar (adlar, `, `) · Portal (durum etiketi) · Kayıt Tarihi (tarih) | "Arama: '…' · Portal durumu: … · Sınıf: … · Çok çocuklu: Evet" | Toplam veli | **yalnız kurucu** (D7) |

### 4.3 Taşınan başlık düğmeleri (K-G109-4)

| Ekran | Bugün | Sonra |
|---|---|---|
| `/finance/analytics` | başlıkta `ExcelAktarDugmesi` ("Excel'e aktar", başarı toast'ı) | `DisaAktarMenusu` — Excel öğesi `excelIndir: () => finansDefteriIndir(opts)` (D12; dosya ve sayfalar değişmez; başlığa K-G109-15 ile süzgeç satırı eklendi); CSV/PDF "Gelir-Gider Defteri" (`gelir-gider-defteri`): Tür (Gelir/Gider) · Tarih (tarih) · Kalem · Grup · THP kodu · Açıklama · Karşı taraf · Ödeme yöntemi · Belge türü · Belge no · Dosya · Tutar (para) — `finans-excel.ts` `defterKolonlari()` ithal edilir, menü başına Tür eklenir (Koşu D; Tutar başlığı menü tablosunda 'Tutar', Koşu E T17b); satırlar ekrandaki süzgeçli `incomes ∪ expenses` tarih sırasıyla; süzgeç özeti `donemOzeti` + dolu defter süzgeçleri (`defterFiltreOzeti`, K-G109-10; kampüs antette); Excel defterinin başlığına dolu süzgeç varsa dördüncü satır (`suzgecOzeti`, K-G109-15); PDF özet Gelir / Gider / Net. `features/finance/components/excel-aktar-dugmesi.tsx` ve `FINANCE_METIN.excel.tetik`/`basarili` **kaldırılır** (kullanıcı onayı — "Dosya veya kod bloğu silmeden önce bana sor"; bu spec onayı o onaydır). `tests/routes/finance-analytics.test.tsx` Koşu D bloğu menünün Excel öğesinin aynı `finansDefteriIndir` çağrısını yaptığını ölçer. |
| `/children` | başlıkta "Acil Durum Listesi" (`Printer`) | menünün ek öğesi "Acil Durum Listesi (yazdır)"; `emergencyQuery` + `AcilDurumListesiYazdirmaAlani` + `acilYazdirTetiklendi` akışı AYNEN; `tests/routes/children-list.test.tsx` acil liste senaryoları menü öğesi üzerinden |

### 4.4 Erişilebilirlik ve yazdırma kuralları

- Tetik görünür metin taşır (`aria-label` gerekmez); Radix menü klavye (ok/Enter/Esc) ve `role="menu"`/`menuitem` verir; odak halkası §9.4 md.9.
- Dokunma hedefi: öğeler `h-11` (§9.4 md.8; `dropdown-menu.tsx` mevcut ölçüsü korunur).
- Yazdırma alanı `data-print-area`; `print.css` `thead` tekrarı ve satır bölünmezliği zaten var; tablo `w-full border-collapse text-left`
  (`AcilDurumListesiYazdirmaAlani` ile aynı dil); kolon başlıkları cümle düzeni (§9.4 md.14 büyük harf yok).
- Koyu temada yazdırma: `print.css` `body * { background: transparent; color: black }` kuralı — alan beyaz/siyah (G17 T21).
- `prefers-reduced-motion`: menü animasyonu Radix/Tailwind mevcut; yeni hareket eklenmez.

---

## 5. Tasarım — teknik

### 5.1 Yeni dosyalar

| Dosya | İçerik |
|---|---|
| `apps/web/src/lib/indir.ts` | `blobIndir(blob: Blob, dosyaAdi: string): void` — `URL.createObjectURL` + gizli `<a download>` + `revokeObjectURL` (bugün `lib/excel.ts` `workbookIndir` içindeki 8 satır). `workbookIndir` bu işleve devreder (davranış ve dosya adı AYNI). |
| `apps/web/src/lib/csv.ts` | `csvMetniOlustur<T>(kolonlar: ExcelKolon<T>[], satirlar: T[]): string` (D4/D5; BOM dahil) · `csvIndir<T>({dosyaAdiGovdesi, kolonlar, satirlar})` → `text/csv;charset=utf-8`, dosya adı `${govde}_${YYYY-MM-DD}.csv` (İstanbul günü, `workbookIndir` ile aynı kalıp). Saf kısım I/O'suz, bağımlılıksız. |
| `apps/web/src/lib/disa-aktarim.ts` | `DisaAktarimTanimi<T>`, `DISA_AKTARIM_SATIR_TAVANI = 10_000`, `baslikSatirlariUret(tanim, tarih?)` → `[belgeAdi, okulAdi (+ " — kampüs"), "Filtre: …" \| "Filtre uygulanmadı", "Tarih: gg.aa.yyyy"]`, `sayfaAdiTemizle(belgeAdi)` (31 karakter, `[]:*?/\` temizliği), `tumSayfalariOku<T, C>(ilkSayfa: (imlec: C \| null) => Promise<{rows: T[]; nextCursor: C \| null}>, tavan?)` → `{ satirlar: T[]; kirpildi: boolean }`, `ozetSatiri(etiket, deger)`, `parayiBicimle(n)` (`tr-TR`, 2 ondalık, "₺"). |
| `apps/web/src/components/ui/disa-aktar-menusu.tsx` | `DisaAktarMenusu<T>` (props §5.2). `lib/*` ve `./*` dışında ithal YOK (design-guard). |
| `apps/web/src/components/ui/yazdirma-tablosu.tsx` | `YazdirmaTablosu<T>` (props §5.2) — antet + özet + tablo + altbilgi. |
| `apps/web/src/components/ui/messages.ts` (ekleme) | `UI_METIN.disaAktar = { tetik: 'Dışa aktar', excel: 'Excel dosyası (.xlsx)', csv: 'CSV dosyası (.csv)', pdf: 'PDF raporu (yazdır)', hata: 'Dosya oluşturulamadı. Lütfen tekrar deneyin.', bos: 'Dışa aktarılacak kayıt yok', yukleniyor: 'Veriler yükleniyor', tavan: (n: number) => \`İlk ${n} kayıt aktarıldı; listeyi süzerek daraltın.\`, toplamKayit: (n: number) => \`Toplam ${n} kayıt\`, bosDeger: '—' }`. Sayı biçimi `tr-TR` (`toLocaleString('tr-TR')`). |
| `apps/web/src/routes/dev/showcase/disa-aktar-section.tsx` | Bölüm "Dışa Aktar Menüsü (G109)": hazır / kapalı (boş) / yükleniyor örnekleri + `YazdirmaTablosu` önizlemesi (ekranda görünür kopya; `data-print-area` TAŞIMAZ — showcase'te yazdırma alanı mount edilmez). `showcase.tsx` `SECTIONS`'a eklenir (`SECTION_TITLES` türer, test kendiliğinden kapsar). |
| `apps/web/src/features/<x>/disa-aktarim.ts` (11 + finance) | Ekran tanımları: `export const <X>_KOLONLARI`, `export function <x>TanimiOlustur(args): DisaAktarimTanimi<Satir>`; süzgeç özeti üreticisi; E1/E3/E5/E11 için `tumSayfalariOku` sarmalayıcısı (`fetchInvoicesAll` vb. API'ye değil bu dosyaya yazılır — API dosyalarına yalnız gerekiyorsa `signal` geçişi). |
| Testler | §5.5 |
| `apps/web/e2e/disa-aktarim.spec.ts` | §5.6 |

### 5.2 Bileşen sözleşmeleri

```ts
// lib/disa-aktarim.ts
export interface DisaAktarimTanimi<T> {
  dosyaAdiGovdesi: string;            // slug; `${govde}_${YYYY-MM-DD}.xlsx|.csv`
  belgeAdi: string;                   // Excel sayfa adı (temizlenir), PDF başlığı, document.title
  okulAdi: string;
  logoUrl?: string | null;
  kampusEtiketi?: string;             // kampusCiktiEtiketi(...)
  filtreOzeti: string | null;         // null → UI_METIN.yazdirma.filtreYok
  kolonlar: ExcelKolon<T>[];          // TEK sütun tanımı
  satirlariGetir: () => Promise<{ satirlar: T[]; kirpildi?: boolean }>;
  ozet?: Array<{ etiket: string; deger: string }>;   // yalnız PDF (ve Excel başlık satırlarına EKLENMEZ)
  excelIndir?: () => Promise<void>;   // D12 — verilirse Excel öğesi bunu çağırır
  oncesi?: () => Promise<void>;       // D7 — her öğe öncesi (Veliler: denetim kaydı); hata → öğe durur
  yazdiran?: string;
}

// components/ui/disa-aktar-menusu.tsx
export interface DisaAktarEkOge { id: string; etiket: string; ikon?: ReactNode; onSelect: () => void; disabled?: boolean }
export interface DisaAktarMenusuProps<T> {
  tanim: DisaAktarimTanimi<T>;
  disabled?: boolean;
  disabledNedeni?: string;            // tetik `title`
  ekOgeler?: DisaAktarEkOge[];
  secenekler?: { excel?: boolean; csv?: boolean; pdf?: boolean };   // varsayılan hepsi true
  'data-testid'?: string;
}

// components/ui/yazdirma-tablosu.tsx
export interface YazdirmaTablosuProps<T> {
  okulAdi: string; logoUrl?: string | null; belgeAdi: string; kampusEtiketi?: string; filtreOzeti: string | null;
  kolonlar: ExcelKolon<T>[]; satirlar: T[]; ozet?: Array<{ etiket: string; deger: string }>; yazdiran?: string; tarih?: string;
}
```

- Excel yolu: `xlsxIndir({ dosyaAdiGovdesi, sayfaAdi: sayfaAdiTemizle(belgeAdi), baslikSatirlari: baslikSatirlariUret(tanim), kolonlar, satirlar })`.
- CSV yolu: `csvIndir({ dosyaAdiGovdesi, kolonlar, satirlar })`.
- PDF yolu: `setYazdirilacak(satirlar)` → `createPortal(<div className="hidden print:block" data-print-area><YazdirmaTablosu …/></div>, document.body)`
  → `useEffect` (`yazdirilacak !== null`) → `belgeAdiylaYazdir(tanim.belgeAdi)` → `setYazdirilacak(null)`.
  (`tests/print-alanlari.test.tsx` kalıbı: "DOM'da mı" sorusu `window.print` taklidinin İÇİNDEN sorulur.)
- `oncesi` tanımlıysa her öğede `satirlariGetir`'den ÖNCE çağrılır; fırlatırsa öğe durur, hata toast'ı (Veliler özel kodları
  `mapDataExportError` benzeri bir eşleme ile, D7 metinleri `GUARDIANS_METIN.disaAktar.*`).

### 5.3 Satır sayfalayıcı

```ts
export async function tumSayfalariOku<T, C>(
  ilkSayfa: (imlec: C | null) => Promise<{ rows: T[]; nextCursor: C | null }>,
  tavan = DISA_AKTARIM_SATIR_TAVANI,
): Promise<{ satirlar: T[]; kirpildi: boolean }>
```
Sayfa çağrısı sırayla (paralel değil; imleç zinciri), `satirlar.length >= tavan` olunca durur (`kirpildi: true`, fazlası kırpılır).
`fetchInvoicesPage` / `fetchChildrenPage` / `fetchGuardiansPage` dönüşleri `{ rows, nextCursor }` biçimindedir (Opus bölme aşamasında
imzaları doğrular; farklıysa sarmalayıcı uyarlar).

### 5.4 Ekran bağlantıları (rota dosyalarında asgari değişiklik)

Her rota: `tanim = useMemo(() => xTanimiOlustur({...}), [...])` (ya da düz nesne) + `actions` içine `<DisaAktarMenusu tanim={tanim}
disabled={…} disabledNedeni={…} />`. Süzgeç özetleri `*_METIN` etiketleriyle kurulur. Kampüs: `useLocations()` →
`kampusCiktiEtiketi`, `kampusKolonuGorunur`, ad haritası. Yazdıran: `useProfile().fullName` (boşsa altbilgi satırı basılmaz).

### 5.5 Testler (vitest)

| Dosya | Ölçtüğü |
|---|---|
| `tests/lib/csv.test.ts` | BOM, `;`, CRLF, tırnaklama/ikileme, enjeksiyon öneki, tarih İstanbul günü `gg.aa.yyyy`, sayı ondalık virgül, `null` boş, Türkçe karakter (`Şğı İıĞüÖçŞ`); `csvIndir` Blob tipi + dosya adı (anchor `download`). |
| `tests/lib/disa-aktarim.test.ts` | `baslikSatirlariUret` (kampüslü/kampüssüz, süzgeçli/süzgeçsiz), `sayfaAdiTemizle` (31 karakter + yasak karakter), `tumSayfalariOku` (3 sayfa zinciri; tavan kırpması; boş). |
| `tests/lib/indir.test.ts` | `blobIndir` anchor oluşturur/tıklar/kaldırır, URL'yi serbest bırakır; `workbookIndir` aynı dosya adını üretir (geriye dönük). |
| `tests/ui/disa-aktar-menusu.test.tsx` | tetik + 3 öğe (+ ek öğe, ayraçlar); Excel öğesi `xlsxIndir`'i türetilmiş başlık satırları/sütun/satırla çağırır (`lib/excel` mock); CSV öğesi `csvIndir`; PDF öğesi alanı yalnız `window.print` içinde DOM'da bulundurur, sonra kaldırır, `document.title` belge adı + tarih; `loading` sırasında ikinci tıklama ikinci çağrı yapmaz; `disabled` + `title`; `kirpildi` bilgi toast'ı; hata toast'ı; `oncesi` fırlatınca `satirlariGetir` ÇAĞRILMAZ; `excelIndir` override. |
| `tests/ui/yazdirma-tablosu.test.tsx` | antet/özet/tablo/altbilgi; sayı sağa hizalı + `tr-TR`; tarih `gg.aa.yyyy`; boş satır listesi "Dışa aktarılacak kayıt yok"; `yazdiran` yoksa altbilgi satırı yok. |
| `tests/features/<x>-disa-aktarim.test.ts` (11 + finance) | tanımın sütun başlıkları = ekran etiketleri; `deger` dönüşümleri (etiket haritaları, `invoiceKalan`, `childAge`, HH:mm); süzgeç özeti; E1/E3/E5/E11 sayfalayıcı 2 sayfa zinciri; E11 `oncesi` → `logOrganizationExport` doğru argüman; E6 düzleştirme (öğrencisiz güzergâh tek satır). |
| Rota testleri (mevcut dosyalara describe) | menü başlıkta; `disabled` kuralı (boş/yükleniyor/sınıf seçilmedi); E3 acil liste senaryoları ek öğe üzerinden (mevcut 3 test taşınır); finance Koşu D bloğu Excel öğesi → `finansDefteriIndir` aynı argümanla; Veliler: kurucu dışı rolde menü yok. |
| Bekçiler | `design-guard` (yeni ui dosyaları), `showcase` (bölüm sayısı diziden), `print-alanlari` (menü PDF alanı yalnız print anında — yeni describe), `yardim-icerik` (etiket ↔ arayüz), `e2e-import-zinciri-bekcisi` (+1 spec), `check:bundle` (giriş paketi 260 KB; `components/ui/disa-aktar-menusu.tsx` giriş betiğinde OLMAMALI — `dist/assets/index-*.js` içinde "Dışa aktar" dizgesi aranır; giriş-paketi dersi). |

### 5.6 e2e (`apps/web/e2e/disa-aktarim.spec.ts`)

Seed okulu (demo kurucu `demo-mudur@ornek.local`): 3 öğrenci, 1 sınıf, 3 fatura, bugünün yoklaması (Elif), 1 personel, 1 izin, 1 güzergâh,
2 etkinlik, 2 veli.
1. `/fees` → "Dışa aktar" → "Excel dosyası (.xlsx)": `download.suggestedFilename()` `/^aidat-listesi_\d{4}-\d{2}-\d{2}\.xlsx$/`; ExcelJS ile geri
   okunur: sayfa adı "Aidat Listesi", başlık satırı 1 = belge adı, tablo başlığı sütun listesi, satır sayısı 3.
2. Aynı ekran → "CSV dosyası (.csv)": dosya metni `﻿` ile başlar, ilk satır `Öğrenci;Sınıf;Plan;…`, 4 satır (başlık + 3), CRLF.
3. Aynı ekran → "PDF raporu (yazdır)": `page.addInitScript` ile `window.print` sayaçla taklit edilir; tıklama sonrası sayaç 1, `document.title`
   yazdırma anında "Aidat Listesi — gg.aa.yyyy" (sayaç içinde yakalanır), sonra eski başlık; `[data-print-area]` sonrasında DOM'da yok.
4. `/children` → ek öğe "Acil Durum Listesi (yazdır)" sayaç 1 (taşınan akış).
5. `/guardians` kurucu → Excel indirmesi + `data.exported` kaydı (`audit_log` PostgREST okuması, `veri-disa-aktarma.spec.ts` kalıbı);
   yönetici (seed `demo-ogretmen` değil — yönetici hesabı yoksa spec kendi davetli admin kurar ya da adım atlanır: Opus bölmede karar verir,
   karta yazar) menü yok.
6. `/finance/analytics` → Excel öğesi mevcut `gelir-gider.spec.ts` indirme beklentisiyle AYNI dosya adını verir (o spec'in düğme locator'ı
   menü öğesine güncellenir).
Locator kuralı: `getByRole('button', { name: 'Dışa aktar', exact: true })` + `getByRole('menuitem', { name: …, exact: true })`; çıplak
`getByText` YASAK (e2e-locator-kapsam dersi). e2e yazan tek Sonnet kendi spec'ini koşabilir (karta açık izin; `dist/` HEAD önizlemesi — UI
değişikliği aynı koşudaysa Fable kapısında ölçülür, giriş-paketi/dist dersi 18).

### 5.7 Yardım merkezi, belgeler, bekçiler

- `supabase/functions/help-center/icerik/konular-yonetici.ts` (+ `konular-muhasebe.ts` Aidatlar/Gelir-Gider, `konular-ogretmen.ts` Servis):
  kapsamdaki ekran konularına tek adım cümlesi — "Dışa aktar düğmesiyle listeyi Excel, CSV ya da PDF olarak alabilirsiniz." — ve `etiketler`
  dizisine `'Dışa aktar'`; Gelir-Gider/Analitik'teki "Excel'e aktar" ifadesi Gelir-Gider'de "Dışa aktar", Analitik'te AYNEN kalır
  (K-G109-4). EF değişti → `npx -y deno@2.9.6 check` + `docker restart supabase_edge_runtime_anaokulu` (edge-runtime dersi).
- `teknik-mimari.md`: §9.3 Grup 3'e `DisaAktarMenusu`/`YazdirmaTablosu`; §9.4 yeni md.16 "Liste ekranı dışa aktarma deseni (G109)"; §11.1 dokunulan
  satırlara "(G109: Dışa aktar menüsü)" notu + §7.2 altına "7.2aa G109 — Dışa aktarma standardı" bölümü (tanım, CSV kuralları, KVKK sınırı,
  tavan); §19 karar satırı. `CLAUDE.md` tasarım sistemi özetine tek cümle: "Liste ekranında dışa aktarma yalnız `DisaAktarMenusu` ile".
- Rapor `docs/audit/109-disa-aktarma-standardi.md` (Fable, kapanışta) — §6 doğrulama turunun sonuç tablosu dahil.

---

## 6. Doğrulama turu (Koşu 0 — "çalışıp çalışmadığını kontrol et")

Fable, yerel önizlemede (`npm run build` → `vite preview`; yerel Supabase `db reset` + seed) §2.1'deki 16 noktayı gerçek tarayıcıda
(Playwright MCP) rolüne uygun hesapla tek tek tetikler ve ölçer:

| Ölçüt | Nasıl |
|---|---|
| Excel iner, açılır, Türkçe karakter/tarih/sayı doğru | indirilen dosya ExcelJS ile okunur; `Şğı İıĞüÖçŞ` örneği, tarih hücresi `numFmt dd.mm.yyyy`, sayı hücresi number |
| Dosya adı anlamlı (`gövde_YYYY-MM-DD.xlsx`) | `suggestedFilename` |
| Yazdırma alanı doğru içerik, başka alan karışmıyor, başlık/filtre şeridi basılmıyor | `page.emulateMedia({ media: 'print' })` + `window.print` taklidi anında DOM görüntüsü (tam sayfa ekran görüntüsü) |
| `document.title` belge adı + tarih; afterprint geri yükleniyor | sayaç + title yakalama |
| Koyu temada çıktı beyaz zemin/siyah metin | koyu tema + print emülasyonu görüntüsü |
| Sunucu PDF'leri (tutanak, kayıt belgesi, makbuz) üretiliyor ve iniyor | e2e `kayit-belgesi-pdf.spec`, `aidat-kalemler.spec`; kura için seed'de onaylı kura yoksa `kura-*.spec` koşusu |
| Mevcut e2e dışa aktarma spec'leri yeşil | `analitik`, `gelir-gider`, `platform-export`, `veri-disa-aktarma`, `ogrenci-ice-aktar`, `personel-ice-aktar`, `kayit-belgesi-pdf`, `aidat-kalemler` |

Bulgular rapor §6'ya yazılır; **düzeltme gerektirenler** Koşu A'ya (ortak altyapı) ya da ilgili ekran koşusuna görev kartı olarak eklenir
(kullanıcıya listesi gösterilir; kart dışı dosya → devir kuralı). Tur sonucu "hepsi çalışıyor" ise yalnız rapora yazılır.

---

## 7. Kapsam dışı ve bilinçli sınırlar

- Kart içi 9 nokta (K-G109-4) değişmez; etiketleri ("Excel İndir" vb.) birleştirilmez.
- Kişiler sekmesi (`child_contacts`), muhasebe rolünün dar öğrenci listesi, dekont kuyruğu, aidat planları, mesajlar, duyuru panosu
  (yazdırma zaten İncele'de), platform ekranları, öğretmen/veli portalları: menü almaz.
- Sunucu PDF üretimi, e-posta ile gönderim, zamanlanmış rapor, dosya arşivi (depoya kayıt): yok.
- CSV ayracı/ondalık seçimi kullanıcıya sorulmaz (Türkçe yerel sabit).
- 10 000 satır tavanı; üstü için "Okul Veri Paketi" (G69) kalır.
- Yoklama Geçmişi dışa aktarımı tek sınıf × tek gündür (ekranın modeli); aylık çizelge ayrı iştir (Analitik yoklama bloğu Excel'i aylık seriyi verir).

## 8. Riskler ve karşılıkları

| Risk | Karşılık |
|---|---|
| Portal'lı yazdırma alanı `body:has([data-print-area])` kuralını tetiklemez sanılır | Alan `document.body` çocuğu → `:has` tutar; Koşu 0/Koşu A kapısında print emülasyonu görüntüsüyle ölçülür. |
| Radix `onSelect` + async işlem; menü kapanırken state | Öğe `onSelect` senkron `void handler()` çağırır; state tetik düğmesinde (`loading`). |
| Büyük liste (binlerce satır) tarayıcıda yavaş | tavan 10 000; imleç zinciri sırayla; `loading` görünür. |
| Veliler `mfa_gerekli` (kurucu TOTP'li ama aal1) | RPC fail-open kuralı (faktörsüz kurucu geçer); faktörlü kurucuya özel toast (G69 ile aynı sözcükler); `/auth/dogrulama` yönlendirmesi YOK (Koşu D Fable kararı — toast ne gerektiğini söyler; istenirse tek satır). |
| Giriş paketi büyür | menü yalnız tembel rota parçalarından ithal edilir; `check:bundle` kapısı + giriş betiğinde dizge araması. |
| Gelir-Gider Excel testi kırılır | D12: aynı `finansDefteriIndir` çağrısı; test describe'ı menü öğesine güncellenir. |
| Safari/iOS yazdırma | `window.print()` mevcut 12 noktayla aynı; yeni risk yok. |

## 9. Koşu taslağı (plan ayrıntılandırır)

| Koşu | İçerik | Yürütücü |
|---|---|---|
| 0 | Doğrulama turu (§6) + bulgu listesi | Fable (Playwright MCP + e2e) |
| A | Ortak katman: `lib/indir.ts`, `lib/csv.ts`, `lib/disa-aktarim.ts`, `UI_METIN.disaAktar`, `DisaAktarMenusu`, `YazdirmaTablosu`, showcase, lib/ui testleri (+ Koşu 0 düzeltmeleri) | Opus böler → Sonnet-A (lib + testleri) ‖ Sonnet-B (ui + showcase + testleri) |
| B | E1 Aidatlar, E2 Yoklama Geçmişi (A) · E3 Öğrenciler + acil liste taşıma, E4 Personel (B) | Opus / Sonnet-A ‖ Sonnet-B |
| C | E5 Sınıf Listesi, E6 Servis, E7 İzinler (A) · E8 Takvim, E9/E10 Özetler (B) | Opus / Sonnet-A ‖ Sonnet-B |
| D | E11 Veliler + denetim kaydı (A) · Gelir-Gider taşıma (B) | Opus / Sonnet-A ‖ Sonnet-B |
| E | e2e `disa-aktarim.spec.ts` + mevcut spec locator'ları (A) · yardım merkezi + teknik-mimari + CLAUDE.md (B) | Opus / Sonnet-A ‖ Sonnet-B |
| Kapanış | Fable: tam vitest, lint, build, `check:bundle`, `db reset` → `test db` → tüm e2e, görsel tur (11 ekran × 3 biçim × iki tema, print emülasyonu), rapor 109, commit | Fable |

Her koşu Fable kapısından (tsc + lint + hedefli vitest + build) geçip commit'lenmeden sonraki başlamaz; push yok (aşama kapanışı kuralı).

## 10. Değişiklik kaydı

- 2026-10-15 (Koşu B sonrası, Fable; plan §5 "Koşu B sonuç kaydı"): §4.1 durum matrisi "yükleniyor" satırına not (üç ekranda
  ölü dal); §4.2 E2 giriş/çıkış saati cihaz saati (ekranla aynı; İstanbul'a çevirme kullanıcı isterse tek yardımcı); D9
  ödünleşimi kayda geçti: kapalı tetiğin nedeni yalnız `title` (klavye/dokunmatikte görünmez; G22 Faz 5 MINOR 4'ün görünür
  "boş liste" metni kalktı) — rapor 109 §5'te izlenir. Yerleşim kuralı (§4.1) değişmedi; sapmış iki ekran Koşu C'de hizalanır.
- 2026-10-15 (Koşu C sonrası, Fable; plan §6 "Koşu C sonuç kaydı"): §4.1 matrisine "sorgu hata verdi" satırı (Koşu D T5d, "Veriler yüklenemedi"); §4.2 E5 süzgeç özeti "Grup: Sabah Grubu" (Koşu D T10b), E8/E10 kampüs parçası koda göre; E11 portal etiketi `PortalDurumu` (snake) → METIN (camel) eşlemesiyle; plan §7 T17 `finans-excel.ts`'i yeniden yazmaz, ithal eder.
- 2026-10-15 (Koşu D sonrası, Fable; plan §7 "Koşu D sonuç kaydı"): D7 hata metinleri koda/G69'a göre ('iki aşamalı', 'bir süre sonra yeniden deneyin'); E11 süzgeç özeti; §5 Gelir-Gider CSV/PDF sütun listesi (`defterKolonlari` + Tür; Tutar 'para'); risk tablosu `mfa_gerekli` yönlendirmesiz; Veliler sayfalayıcısı sayfa içi süzgeçte boş sayfayı atlar (lib değişmedi).
- 2026-10-15 (kapanış sonrası kullanıcı kararları, Koşu F; plan §8c): E1 Aidatlar özeti iptal faturaları saymaz (K-G109-8); §5 Gelir-Gider süzgeç özeti dönem + dolu defter süzgeçleri (K-G109-10); D9 kapalı tetik ipucu olduğu gibi (K-G109-9); Öğrenciler arama/süzgeç boş durumu ve Koşu 0 F2/F3 düzeltmeleri G109 kapsamına alındı (K-G109-12/13).
- 2026-10-15 (Koşu G; plan §8d): D12 Gelir-Gider Excel defterinin başlığına dolu defter süzgeci varsa dördüncü satır (`FinansDefteriOpts.suzgecOzeti`, K-G109-15; süzgeç yoksa satır yok — CSV tablo dışında satır taşımaz, D4); E1 Aidatlar özet etiketleri "(iptal hariç)" (K-G109-16).
