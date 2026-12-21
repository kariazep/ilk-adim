# G99 — Gelir-Gider Muhasebe Genişletmesi Tasarımı

Tarih: 2026-10-01 · Durum: tasarım bölümleri sohbet içinde onaylandı, bu belge kullanıcı
incelemesini bekliyor. Bağlayıcı çerçeve: `teknik-mimari.md` §4 (çok kiracılılık), §4.6 (grant
modeli), §7.2n (gelir/dekont tabloları), §9 (tasarım sistemi), §11.1 #25a (Gelir-Gider ekranı),
§16 (KVKK), CLAUDE.md "Orkestrasyon".

## 0. Amaç

Bugünkü Gelir-Gider ekranı giderleri ve aidat dışı gelirleri dar bir kategori listesiyle, belge
bilgisini yalnız tür ve numara olarak, dosyasız ve düzenlemesiz tutar. Dönem sabittir (son 12 ay),
filtre ve dışa aktarma yoktur. Bu iş ekranı bir okul muhasebecisinin günlük defterine
dönüştürür: MEB mevzuatına dayanan, okulun genişletebildiği bir **kalem kataloğu**; her kayda
eklenen **kanıt belgesi dosyası** (fatura, makbuz, dekont); **düzenleme**, **kopyalama**, **dönem
seçici**, **filtre ve arama**, **Excel defteri**, **ödeme yöntemi** ve **karşı taraf** alanları.

Başarı ölçütü: muhasebeci "Kasım elektrik faturası"nı kalem listesinden iki tıkla seçer, tutarı
ve PDF'i ekler, kaydı ay sonunda düzeltir, ocak ayını filtreleyip defteri Excel olarak mali
müşavire gönderir; hiçbir adımda serbest metinden kategori uydurmak zorunda kalmaz.

## 1. Kullanıcı kararları (2026-10-01)

| No | Karar | Seçim |
|---|---|---|
| K-G99-1 | Kalem modeli | **Veritabanı kataloğu**: MEB tabanlı sistem kalemleri her okula tohumlanır; okul kendi kalemini ekler, adını düzenler, pasifleştirir. Kalem seçilince grup ve belge türü otomatik dolar. |
| K-G99-2 | Düzenleme | **Gelir ve gider düzenlenebilir.** G30'un K-A4 kararı (gelirde düzenleme yok) kalkar; her değişiklik denetim izine düşer. |
| K-G99-3 | Kanıt belgesi | **Kayıt başına tek dosya** (PDF/JPG/PNG/WebP, 10 MB). Değiştir/kaldır var; silinen kaydın dosyası denetim izi olarak kalır. |
| K-G99-4 | Kolaylıklar | Dönem seçici + filtre/arama · Excel'e aktar · ödeme yöntemi + karşı taraf · "Kopyala" ile hızlı giriş — dördü de kapsamda. |
| K-G99-5 | Aidat sınırı (G30 K-A1 korunur) | Aidat, yemek ve servis ücretleri Aidat modülünden (fatura + tahsilat) gelir; Gelir formuna girilmez (çift sayım kapısı). |
| K-G99-6 | Katalog yönetimi yeri | Gelir-Gider ekranında "Kalemler" yan paneli (Sheet). Ayarlar altına konmaz: muhasebe rolü Ayarlar hub'ını görmez. |

## 2. Bugünkü durum (koddan doğrulandı)

- Ekran `/finance/analytics` (menü adı "Gelir-Gider"; `apps/web/src/routes/finance/analytics.tsx`).
  İzin `expense.manage` (owner, admin, accounting); izin yoksa tüm sayfa yetkisiz kapanır.
- `expenses` (7 kategori, `20260806180000_gider_sema.sql`) ve `incomes` (4 kategori,
  `20260825110000_g30_gelir_sema.sql`): `category` metin + CHECK; `document_type`/`document_no`
  (giderde geriye dönük NULL, gelirde NOT NULL); soft delete (`deleted_at`); yazma yalnız
  `save_expense`/`delete_expense`/`save_income`/`delete_income` DEFINER RPC'leri; RPC'lerin update
  dalı var ve pgTAP'te testli ama arayüz hiç çağırmıyor.
- `get_finance_summary(p_org, p_start, p_end, p_location)` dönem aralığı alır; arayüz hep son 12 ay
  geçer (`sonOnIkiAyAraligi`). Dönüş: aylık seri, gider kategori dağılımı, gelir kategori dağılımı
  (aidat `payments`'tan türetilir), toplamlar, tahsilat oranı.
- Formlar Sheet içinde (G93-F), listeler kart; satır eylemi yalnız sil. Filtre, arama, Excel yok.
- Dosya yükleme emsalleri: `manage-driver-documents` ve `manage-payment-receipts` Edge
  Function'ları (imzalı yükleme, service-role istemci, kova politikasız, boyut + magic-byte
  kontrolü, 1 saatlik görüntüleme bağlantısı). Katalog emsali: `document_catalog` (G45; sistem
  tohumu trigger + backfill, okul-özel satırlar `ozel-N` slug'ıyla).
- Tüketiciler: pano `finans-bloklari.tsx` (kategori etiketleri `EXPENSE_CATEGORIES`'ten),
  `/dev/showcase` operasyon bölümü, veri dışa aktarma paketi (`data-export/paketler.ts`:
  gider sayfası belge ve kampüs kolonlarını SEÇMİYOR — bu işte kapatılır), yardım merkezi konusu
  `muhasebe-gelir-gider`, e2e `operasyon.spec.ts` Senaryo 1 (gider ekle → istatistik artar).
- Bekçiler: `ef-cors-guard.test.ts` EF sayısını 25 bekler; `destek-kesme-bekci.test.ts`
  `_shared/rol.ts` tüketen 13 EF'i ve kesme çağrısı toplamını (36) ölçer;
  `kart-basligi-paritesi.test.ts` taranan dosya sayısını eşikle sabitler; pgTAP 66 (her RLS'li
  tabloda `mfa_aal2_kapisi`), 90 (her tabloda `destek_yazma_bekci`), 95 (G40 grant paritesi).

## 3. Araştırma özeti — MEB ve resmî kaynaklar

Kısaltmalar: **ÖÖKY** = MEB Özel Öğretim Kurumları Yönetmeliği (ookgm.meb.gov.tr, 3/1/2025
değişikliklerini içeren metin) · **OAB** = MEB Okul-Aile Birliği Yönetmeliği (RG 9/2/2012-28199)
· **OÖİKY** = MEB Okul Öncesi Eğitim ve İlköğretim Kurumları Yönetmeliği (iegm.meb.gov.tr,
2025-11 metni) · **5580** = Özel Öğretim Kurumları Kanunu · **THP** = Tekdüzen Hesap Planı (MEB
MEGEP "Gelir Tablosu" modülü ve Maliye Bakanlığı MSUGT).

| Kaynak | Bulgu | Tasarıma etkisi |
|---|---|---|
| ÖÖKY md. 53/1, 53/5 | Öğrenim ücreti ayrı; yemek, kahvaltı, pansiyon/yatakhane, kitap-kırtasiye, kıyafet, etüt, uluslararası program ücretleri ayrı ayrı mayıs sonuna kadar; servis ücreti UKOME tarifesinden sonra bir ay içinde. | Bu ücretler faturalanan gelirlerdir → Aidat modülü (K-G99-5). Gelir kataloğunda yalnız "Aidat (otomatik)" olarak görünür. |
| ÖÖKY md. 53/6, 54/b | Ders kitabı adıyla ücret alınamaz; yönetmelikte sayılanlar dışında, bağış ve yardım dâhil, veliden hiçbir ad altında ücret alınamaz. | Bağış kalemlerinin açıklamasına uyarı metni; kitap satışı kalemi "kitap" değil "kıyafet/materyal satışı" olarak tanımlanır. |
| ÖÖKY md. 57 | Kurumlar öğrenci sayısının %3'ünden az olmamak üzere ücretsiz öğrenci okutur. | Gelir değil; kapsam dışı (Aidat modülünün indirim/burs alanı). |
| 5580 md. 12; ÖÖKY Ek md. 2/4 | Eğitim ve öğretim desteği Bakanlıkça okula ödenir: Kasım %35, Şubat %35, Haziran %30. | Gelir grubu **MEB eğitim-öğretim desteği**, kalem açıklamasında ödeme takvimi. |
| OAB md. 15, 16 | Gelirler: ayni/nakdi, şartlı/şartsız bağış ve yardımlar; kantin ve benzeri yerlerin işletme gelirleri; sosyal, kültürel, sportif, kurs, proje, kampanya etkinlik gelirleri; diğer. Nakdi bağış banka hesabına ya da gelir makbuzu karşılığı. | Gelir grupları: bağış, kermes/OAB, etkinlik-kurs, kira geliri; bağış kalemlerinin varsayılan belgesi makbuz. |
| OAB md. 18, 23 | Harcama eğitim-öğretim giderlerine; tutulacak belgeler: gelir-gider defteri, gelir/gider makbuzu, alındı/harcama belgesi dosyası. | Her kayda kanıt dosyası; Excel defteri "gelir-gider defteri" biçiminde. |
| OÖİKY md. 67, 68, 69 | Katkı payı çocukların temel ihtiyaçları, öz bakım süreçleri ve eğitim programı için; mal ve hizmet alımı, bakım ve küçük onarım. Usta öğretici görevlendirmesi. | Gider grupları: beslenme/gıda, temizlik-hijyen, eğitim materyali, bakım-onarım; kalem "usta öğretici / ek ders ücreti". |
| THP (MEGEP Gelir Tablosu modülü) | 7/B gider çeşitleri 790–797: ilk madde ve malzeme, işçi ücret ve giderleri, memur ücret ve giderleri, dışarıdan sağlanan fayda ve hizmetler, çeşitli giderler, vergi-resim-harçlar, amortismanlar, finansman giderleri. Gelir: 600 yurtiçi satışlar, 602 diğer gelirler (teşvik), 642 faiz, 646 kambiyo kârı, 649 diğer olağan gelir, 679 diğer olağan dışı gelir. | Her kalem bir THP kodu önerisi taşır; Excel'de kolon olarak çıkar, okul değiştirebilir. |

Kaynaklar: ÖÖKY (https://ookgm.meb.gov.tr/meb_iys_dosyalar/2025_01/03163146_mebozelogretimkurumlariyonetmeligi03012025.pdf)
· OAB (https://www.resmigazete.gov.tr/eskiler/2012/02/20120209-6.htm)
· OÖİKY (https://iegm.meb.gov.tr/meb_iys_dosyalar/2025_11/28152006_7.5.19942.pdf)
· MEGEP Gelir Tablosu (https://megep.meb.gov.tr/mte_program_modul/moduller_pdf/Gelir%20Tablosu.pdf)
· Eğitim ve öğretim desteği e-kılavuzu (https://ookgm.meb.gov.tr/meb_iys_dosyalar/2023_12/01093552_egitimveogretimdestegiekilavuzu.pdf).

Doğrulanamayan: OÖİKY'nin eski sürümlerindeki ayrıntılı "katkı payı gider kalemleri" listesi
2023-10-14 değişikliğinde kalktı; bugünkü metin yalnız amaç tanımı verir. Katalog bu yüzden
ÖÖKY ücret kalemleri + OAB gelir/gider maddeleri + THP gider çeşitleri üçlüsünden türetildi.

## 4. Veri modeli

### 4.1 `finance_items` — kalem kataloğu (yeni tablo)

```sql
create table finance_items (
  organization_id        uuid not null references organizations(id) on delete cascade,
  slug                   text not null,              -- '^[a-z0-9-]{3,40}$'
  tur                    text not null,              -- 'gelir' | 'gider'
  grup                   text not null,              -- §4.3 listeleri (tur'a göre CHECK)
  etiket                 text not null,              -- 2–80 karakter
  aciklama               text,                       -- ≤ 300
  varsayilan_belge_turu  text not null default 'fatura',  -- 'fatura' | 'makbuz' | 'dekont'
  thp_kodu               text,                       -- '^[0-9]{3}(\.[0-9]{1,3})?$'
  sistem_turu            boolean not null default false,
  aktif                  boolean not null default true,
  sira                   integer not null default 0,
  updated_by             uuid references auth.users(id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  primary key (organization_id, slug)
);
create index finance_items_org_tur_idx on finance_items (organization_id, tur, aktif);
```

- RLS açık; SELECT `role_can(coalesce(current_role(organization_id), ''), 'expense.manage')`
  (literal rol yazılmaz — pgTAP 86 #12); `mfa_aal2_kapisi` RESTRICTIVE; `destek_yazma_bekci`
  trigger; `set_updated_at`. Yazma politikası yok; tek yol `save_finance_item`.
- Grant: `revoke all … from public, anon, authenticated`; `grant select … to authenticated`;
  `grant select, insert, update … to service_role` (silme hakkı kimseye yok — kalem silinmez).
- Tohum: `create_default_finance_items_for(p_org)` (§4.4 listesi, `on conflict do nothing`) +
  `organizations` after-insert trigger `org_default_finance_items` + mevcut okullar için backfill
  döngüsü (G45 `create_default_document_catalog` kalıbı birebir). Yardımcı fonksiyonlar
  yalnız-DEFINER-içi: service_role dahil üçlü+1 revoke.

### 4.2 `incomes` ve `expenses` — yeni kolonlar

| Kolon | Tip | Kural |
|---|---|---|
| `kalem` | text, NULL | Bileşik FK `(organization_id, kalem) → finance_items (organization_id, slug)`; eski satırlarda NULL; RPC'den geçen her yeni/düzenlenen satırda zorunlu. |
| `payment_method` | text, NULL | `cash` / `transfer` / `card` (`@shared/fees` `PAYMENT_METHODS` ile aynı sözlük). |
| `counterparty` | text, NULL | Tedarikçi ya da ödeyen adı; `char_length(btrim) between 1 and 120`. Denetim izine YAZILMAZ. |
| `file_path`, `file_mime`, `file_name` | text, NULL | Yalnız `manage-finance-documents` EF'i service-role ile yazar/siler; RPC'ler bu kolonlara dokunmaz. `file_mime` dört türle CHECK'li, `file_name` ≤ 120. Üçü ya birlikte dolu ya birlikte boş (CHECK). |

`expenses` için `grant update (file_path, file_mime, file_name) on public.expenses to
service_role;` (kolon seviyeli, `drivers.photo_path` emsali; `incomes` zaten `grant all`
taşıyor). `category` CHECK'leri §4.3 listelerine genişler.

### 4.3 Grup listeleri (koddaki sabit listeler; eski slug ve etiketler DEĞİŞMEZ)

Gider (`EXPENSE_CATEGORY_SLUGS`, 14): `personel-maas` Personel/Maaş · `mutfak-gida` Mutfak/Gıda ·
`kirtasiye-egitim` Kırtasiye/Eğitim · `fatura-kira` Fatura/Kira · `temizlik-hijyen`
Temizlik/Hijyen · `bakim-onarim` Bakım/Onarım · **yeni:** `ulasim-servis` Servis/Ulaşım ·
`saglik-guvenlik` Sağlık/Güvenlik · `vergi-harc-sigorta` Vergi/Harç/Sigorta · `finansman-banka`
Finansman/Banka · `demirbas-yatirim` Demirbaş/Yatırım · `tanitim-danismanlik`
Tanıtım/Danışmanlık/Abonelik · `etkinlik` Etkinlik · `diger` Diğer.

Gelir (`INCOME_CATEGORY_SLUGS`, 9): `bagis` Bağış · `kermes-oab` Kermes/OAB · `etkinlik`
Etkinlik/Kurs · **yeni:** `meb-destek` MEB Eğitim-Öğretim Desteği · `kira-geliri` Kira Geliri ·
`sponsorluk` Sponsorluk · `finansal-gelir` Finansal Gelir · `tazminat-iade-satis`
Tazminat/İade/Satış · `diger` Diğer. Okuma listesi `GELIR_DAGILIM_SLUGS` = 9 + `aidat`.

Grup neden kodda kalır: grafik renkleri, pano etiketleri ve CHECK'ler sınırlı bir kümeye bağlı;
kalem ise okulun genişlettiği ayrıntı düzeyi. Grup değiştirmek yeni sürüm ister, kalem eklemek
istemez.

### 4.4 Sistem kalemleri tohumu

Kolonlar: slug · etiket · varsayılan belge · THP · kaynak. Her satır `sistem_turu=true`,
`aktif=true`, `sira` grup içi sıra × 10 (her grupta 10, 20, 30 …; gruplar arası sıra koddaki
grup listesinden gelir — Koşu A uygulaması, 2026-10-01). Etiket ve açıklama Türkçe; açıklama kısa kullanım
notu (ör. bağış kalemlerinde ÖÖKY 54/b uyarısı).

**GİDER (61 kalem)**

| Grup | slug · etiket · belge · THP · kaynak |
|---|---|
| personel-maas | `maas-ucret` Maaş ve ücretler · dekont · 791 · THP · `sgk-isveren-primi` SGK işveren primi · dekont · 791 · `kidem-ihbar` Kıdem ve ihbar tazminatı · dekont · 791 · `personel-yemek-yol` Personel yemek ve yol yardımı · makbuz · 791 · `usta-ogretici-ucreti` Usta öğretici / ek ders ücreti · dekont · 791 · OÖİKY · `personel-egitimi` Hizmet içi eğitim ve seminer · fatura · 793 |
| mutfak-gida | `gida-alimi` Gıda ve mutfak malzemesi · fatura · 790 · OÖİKY 67 · `yemek-hizmeti` Yemek / catering hizmeti alımı · fatura · 793 · ÖÖKY 53/5 · `icme-suyu` İçme suyu · fatura · 790 · `mutfak-sarf` Mutfak sarf malzemesi · fatura · 790 |
| kirtasiye-egitim | `kirtasiye` Kırtasiye · fatura · 790 · ÖÖKY 53/5 · `egitim-materyali` Eğitici oyuncak ve materyal · fatura · 790 · `kitap-yayin` Kitap ve yayın · fatura · 790 · `sanat-malzemesi` Sanat ve etkinlik sarf malzemesi · fatura · 790 |
| fatura-kira | `bina-kirasi` Bina kirası · dekont · 793 · `site-aidati` Site / apartman aidatı · makbuz · 794 · `elektrik` Elektrik · fatura · 793 · `dogalgaz-isinma` Doğalgaz / ısınma · fatura · 793 · `su-faturasi` Su · fatura · 793 · `internet-telefon` İnternet ve telefon · fatura · 793 |
| temizlik-hijyen | `temizlik-malzemesi` Temizlik malzemesi · fatura · 790 · OÖİKY 67 · `temizlik-hizmeti` Temizlik hizmeti alımı · fatura · 793 · `ilaclama-dezenfeksiyon` İlaçlama ve dezenfeksiyon · fatura · 793 · `hijyen-sarf` Hijyen sarf (sabun, havlu, bez) · fatura · 790 |
| bakim-onarim | `bina-onarim` Bina bakım ve küçük onarım · fatura · 793 · OÖİKY 69 · `tesisat-onarim` Tesisat, elektrik ve ısıtma onarımı · fatura · 793 · `bahce-oyun-alani` Bahçe ve oyun alanı bakımı · fatura · 793 · `demirbas-onarim` Demirbaş ve cihaz onarımı · fatura · 793 |
| ulasim-servis | `servis-hizmeti` Öğrenci servisi hizmet alımı · fatura · 793 · ÖÖKY 53/5 · `yakit` Yakıt · fatura · 790 · `arac-bakim-sigorta-mtv` Araç bakım, sigorta ve MTV · fatura · 794 · `ulasim-diger` Diğer ulaşım (taksi, toplu taşıma) · makbuz · 793 |
| saglik-guvenlik | `ilk-yardim-malzemesi` İlk yardım ve sağlık malzemesi · fatura · 790 · `saglik-hizmeti` Hemşire / sağlık hizmeti alımı · fatura · 793 · `isg-hizmeti` İş sağlığı ve güvenliği hizmeti · fatura · 793 · `guvenlik-hizmeti` Güvenlik hizmeti ve kamera · fatura · 793 · `yangin-guvenligi` Yangın tüpü ve alarm bakımı · fatura · 793 |
| vergi-harc-sigorta | `vergi-resim-harc` Vergi, resim ve harçlar · makbuz · 795 · `ruhsat-belge-harci` Kurum açma, ruhsat ve belge harçları · makbuz · 795 · `bina-sigortasi` Bina ve işyeri sigortası · fatura · 794 · `ogrenci-ferdi-kaza` Öğrenci ferdi kaza sigortası · fatura · 794 · `sorumluluk-sigortasi` İşveren / mesleki sorumluluk sigortası · fatura · 794 |
| finansman-banka | `banka-masrafi` Banka masrafı ve EFT ücreti · dekont · 797 · `pos-komisyonu` POS ve kart komisyonu · dekont · 797 · `kredi-faizi` Kredi faizi · dekont · 797 · `gecikme-faizi-ceza` Gecikme faizi ve ceza · dekont · 797 |
| demirbas-yatirim | `mobilya-donanim` Mobilya ve sınıf donanımı · fatura · 796 · `bilgisayar-elektronik` Bilgisayar ve elektronik · fatura · 796 · `oyun-grubu` Oyun grubu ve bahçe donanımı · fatura · 796 · `tadilat-buyuk-onarim` Tadilat ve büyük onarım · fatura · 796 |
| tanitim-danismanlik | `reklam-tanitim` Reklam ve tanıtım · fatura · 793 · `yazilim-abonelik` Yazılım ve web abonelikleri · fatura · 793 · `mali-musavirlik` Mali müşavirlik · fatura · 793 · `hukuk-danismanligi` Hukuk danışmanlığı · fatura · 793 · `noter-posta-kargo` Noter, posta ve kargo · makbuz · 794 |
| etkinlik | `gezi-gideri` Gezi ve ulaşım · fatura · 793 · `kutlama-mezuniyet` Kutlama, mezuniyet ve yıl sonu gösterisi · fatura · 794 · `etkinlik-malzemesi` Etkinlik malzemesi · fatura · 790 · `kiyafet-kostum` Kıyafet ve kostüm · fatura · 790 · ÖÖKY 53/5 |
| diger | `temsil-agirlama` Temsil ve ağırlama · fatura · 794 · `diger-gider` Diğer gider · fatura · 794 |

**GELİR (23 kalem; aidat, yemek ve servis ücretleri BU LİSTEDE YOK — K-G99-5)**

| Grup | slug · etiket · belge · THP · kaynak |
|---|---|
| meb-destek | `egitim-ogretim-destegi` Eğitim ve öğretim desteği ödemesi · dekont · 602 · 5580 md. 12, ÖÖKY Ek md. 2 (Kasım %35, Şubat %35, Haziran %30) · `diger-kamu-destegi` Diğer kamu destek ve teşvikleri (İŞKUR, KOSGEB) · dekont · 602 |
| bagis | `nakdi-bagis` Nakdi bağış · makbuz · 679 · OAB 15/a, 16 · `ayni-bagis` Ayni bağış (değer takdiri) · makbuz · 679 · `sartli-bagis` Şartlı bağış · makbuz · 679 — üçünün açıklamasında: "Veliden bağış adı altında ücret alınamaz (ÖÖKY 54/b)." |
| kermes-oab | `kermes-geliri` Kermes geliri · makbuz · 649 · OAB 15/c · `oab-katkisi` Okul-aile birliği katkısı · dekont · 649 · `kampanya-geliri` Kampanya ve bağış toplama etkinliği · makbuz · 649 |
| etkinlik | `etkinlik-geliri` Etkinlik ve gösteri geliri · makbuz · 649 · OAB 15/c · `yaz-okulu-kulup` Yaz okulu, kulüp ve atölye geliri · fatura · 600 · `gezi-katilim-payi` Gezi katılım payı · makbuz · 649 |
| kira-geliri | `salon-alan-kiralama` Salon ve alan kiralama · fatura · 649 · OAB 15/b · `kantin-isletme` Kantin / büfe işletme geliri · fatura · 649 · OAB 15/b |
| sponsorluk | `sponsorluk-geliri` Sponsorluk · fatura · 649 · `reklam-geliri` Reklam ve ilan geliri · fatura · 649 |
| finansal-gelir | `faiz-geliri` Banka faizi ve nema · dekont · 642 · `kur-farki-geliri` Kur farkı geliri · dekont · 646 · `vade-farki-geliri` Vade ve gecikme farkı · dekont · 642 |
| tazminat-iade-satis | `sigorta-tazminati` Sigorta tazminatı · dekont · 679 · `tedarikci-iadesi` Tedarikçi iadesi ve geri ödeme · dekont · 649 · `demirbas-satisi` Demirbaş ve hurda satışı · fatura · 679 · `materyal-satisi` Kıyafet ve materyal satışı · fatura · 600 · ÖÖKY 53/5 (53/6: ders kitabı adıyla ücret alınamaz) |
| diger | `diger-gelir` Diğer gelir · makbuz · 649 |

THP kodları öneridir; kalem düzenleme formunda değiştirilebilir. Bir okulun mali müşaviri 7/A
(740/770) kullanıyorsa kodu kendisi yazar.

### 4.5 RPC sözleşmeleri

**`save_finance_item(p_org uuid, p jsonb) returns jsonb`** — `expense.manage` kapısı → abonelik
→ girdi. Anahtarlar (camelCase): `slug` (yoksa oluştur: sunucu `ozel-N` üretir, G45 kalıbı; varsa
o satır güncellenir, bulunamazsa `gecersiz_girdi`), `tur`, `grup` (yalnız oluşturmada; mevcut
satırda değişmez, farklı gönderilirse `gecersiz_girdi`), `etiket`, `aciklama`,
`varsayilanBelgeTuru`, `thpKodu`, `aktif`, `sira`. Sistem kaleminde de etiket, açıklama, belge
türü, THP, aktif ve sıra düzenlenebilir. Okul başına tür başına en fazla 100 okul-özel kalem
(`gecersiz_durum`). Dönüş `{ slug }`. Audit `finance_item.saved` diff `{slug, tur, grup, aktif,
sistem_turu}`.

**`save_expense` / `save_income`** (create or replace, imza aynı) — `p_data`'ya `kalem`
(ZORUNLU), `paymentMethod` (isteğe bağlı), `counterparty` (isteğe bağlı) gelir; `category`
anahtarı artık OKUNMAZ: grup, kalemin katalog satırından türetilir. Kalem kapısı eski kategori
kapısının yerindedir (açıklama → kalem → tutar → tarih → belge → ödeme yöntemi → karşı taraf →
lokasyon). Kalem kuralı: aynı okulda, doğru türde (`gider`/`gelir`) var olmalı; pasif kalem yalnız
düzenlemede ve satırın mevcut kalemi aynıysa kabul edilir (kalem değişiyorsa pasif olan
reddedilir). Update dalı `file_*` kolonlarına dokunmaz. Audit diff `{amount, category, kalem}`;
`description`, `document_no`, `counterparty` yazılmaz.

**`delete_expense` / `delete_income`** değişmez (soft delete; dosya kalır).
**`get_finance_summary`** değişmez; genişleyen `category` kümesi aynı sorgulardan geçer.

### 4.6 Denetim izi

Yeni aksiyonlar `@shared/audit-actions`: `finance_item.saved`, `finance_document.uploaded`,
`finance_document.deleted` (EF service-role ile yazar; diff `{entry_type, entry_id}` — dosya adı ve
yolu YAZILMAZ, veri minimizasyonu). Mevcut `income.saved`/`expense.saved` diff'ine `kalem`
eklenir.

## 5. Kanıt belgesi — kova ve Edge Function

- Kova `finance-documents`: `public=false`, `file_size_limit=10485760`, `allowed_mime_types`
  `application/pdf, image/jpeg, image/png, image/webp`. `storage.objects` politikası
  YAZILMAZ (dekont kovası TASARIM KARARI 2 — RLS açık + politika yok = kimse erişemez; her
  erişim EF'in service-role istemcisinden). Yol: `{organization_id}/{income|expense}/{entry_id}/{uuid}.{ext}`.
- EF `supabase/functions/manage-finance-documents/index.ts` (`manage-driver-documents` klonu;
  `corsUygula`, `reportError`, `ERROR_STATUS` + `DESTEK_HATA_KODLARI`, HMAC `upload_sig`,
  `magicByteGecerli`). Aksiyonlar:
  - `request-upload` `{organization_id, scope: 'income'|'expense', entry_id, file_name,
    content_type}` → `{path, token, upload_sig}`.
  - `finalize` `{path, upload_sig}` → nesne var mı, boyut ≤ 10 MB, magic-byte; satırın `file_*`
    kolonlarını yazar; satırda eski dosya varsa YENİ yazıldıktan sonra eski nesne silinir
    (değiştir). Dönüş `{path}`. Audit `finance_document.uploaded`.
  - `sign-view` `{path}` → `{url}` (3600 sn).
  - `delete` `{path}` → nesne silinir, kolonlar NULL'lanır. Audit `finance_document.deleted`.
- Yetki her aksiyonda yeniden: `resolveRole` → `ROL_KUMELERI.adminlerVeMuhasebe`; yazma
  aksiyonlarında `destekKesmeKodu`; abonelik (destek oturumunda atlanır); kayıt erişimi
  KULLANICI istemcisiyle `incomes`/`expenses` SELECT (RLS: org + lokasyon + silik değil). Silik
  kayıt EF'ten görünmez; dosyası depoda kalır (K-G99-3).
- `file_mime` ve uzantı yoldan türetilir, istemci beyanı yalnız uzantı seçiminde kullanılır;
  `file_name` istemci adı, 120 karaktere kısaltılır, yol ayracı temizlenir.
- Yerel edge runtime EF modülünü önbellekler: e2e öncesi `docker restart
  supabase_edge_runtime_anaokulu` (hafıza dersi).

## 6. Ekran — `/finance/analytics`

### 6.1 Başlık ve dönem

`PageContainer` eylemleri: **Dönem seçici** (Radix Select: Bu ay · Geçen ay · Son 3 ay · Son 12
ay [varsayılan] · Eğitim yılı · Özel aralık; "Özel" seçilince iki `DatePicker`, başlangıç ≤
bitiş) · **Gelir Ekle** · **Gider Ekle** · **Excel'e aktar** · **Kalemler**. Eğitim yılı
`useCariYil` ile okulun cari yılından 1 Ağustos–31 Temmuz olarak türetilir (G80 K6). Dönem
hesabı saf yardımcı `donemAraligi(secim, bugun, cariYil, ozel?)` (`features/finance/donem.ts`; `api.ts` yalnız `sonOnIkiAyAraligi`i yeniden dışa aktarır; yerel takvim
bileşenleriyle, `toISOString` yok). Seçim bileşen durumunda tutulur; URL ya da depolama yok.
Özet kartları, grafikler, kampüs kırılımı ve iki defter seçili aralığı kullanır; `fetchExpenses`/
`fetchIncomes` sunucuda tarih aralığıyla süzer (`gte`/`lte`).

### 6.2 Form (ekle ve düzenle, aynı bileşen; Sheet içinde)

Sıra: **Kalem** (gruplu Radix `Select`: en üstte "Sık kullanılanlar" = görünen defterde en çok
geçen 5 kalem, altında grup başlıklarıyla aktif kalemler; `SelectGroup`/`SelectLabel`; klavyeyle
yazarak atlama) → **Grup** (salt-okunur accent pili, kalemden türer) → **Açıklama** (boşsa kalem
adıyla ön-dolar, 200) → **Tutar** → **Tarih** → **Belge türü** (kalemin varsayılanıyla ön-dolar,
değiştirilebilir) + **Belge no** → **Ödeme yöntemi** (Select, isteğe bağlı: Nakit / Havale-EFT /
Kart) → **Karşı taraf** (Input, isteğe bağlı, 120) → **Belge dosyası** (`FileTrigger` "Dosya
seç"; seçilince ad + boyut, "Kaldır"; tür ve boyut ön kontrolü; düzenlemede mevcut dosya adı +
"Görüntüle" + "Değiştir" + "Kaldır"). Kaydet: önce RPC, sonra dosya (request-upload →
`uploadToSignedUrl` → finalize); dosya adımı düşerse kayıt belgesiz kalır, toast uyarır,
düzenlemeden eklenir. Düzenleme `p_expense`/`p_income` ile aynı RPC. Kopyala: satırdaki değerler
yeni forma taşınır (tarih bugün, dosya YOK, belge no boş).

### 6.3 Defterler (gelir ve gider kartları)

Filtre çubuğu: Grup (Select, "Tüm gruplar"), Kalem (gruba göre daralır, "Tüm kalemler"), Arama
(açıklama, karşı taraf, belge no; `@shared/turkish-search` normalizasyonu). Başlıkta sayaç "N
kayıt · ₺ toplam" süzülen kümeden. Satır: kalem pili (grup tonu) + grup adı, tarih, belge rozeti
(dosya varsa düğme "Belgeyi görüntüle" → sign-view → yeni sekme; dosya yoksa nötr "Dosya yok";
tür · no metni korunur), karşı taraf, kampüs pili, tutar; eylem menüsü (`DropdownMenu`): Düzenle ·
Kopyala · Sil (ConfirmDialog). Boş durum: süzgeç doluysa "Bu süzgeçle kayıt yok" + "Süzgeci
temizle"; süzgeç boşsa mevcut boş durum.

### 6.4 Kalemler paneli (Sheet, `expense.manage`)

Sekme (`Tabs`): Gider · Gelir. Grup başlıklı liste; satırda etiket, belge türü, THP kodu, aktif
anahtarı (`Switch`, anında `save_finance_item`), "Düzenle". "Yeni kalem" formu: tür (sekmeden),
grup (Select), etiket, açıklama, varsayılan belge türü, THP kodu. Sistem kalemi silinmez,
grup değiştirilemez (form salt-okunur gösterir). Kayıt sonrası katalog ve formlardaki kalem
listesi yenilenir (`financeKeys.items`).

### 6.5 Durumlar, erişilebilirlik, mobil

Dört durum korunur (yetkisiz / yükleniyor / hata / içerik; katalog sorgusu da üçlüye katılır).
Tüm metinler `FINANCE_METIN`; katalog etiketleri DB'den. Simge düğmeleri `aria-label`; Select ve
Input `FormField` ile etiketli; dosya girişi `FileTrigger` (sr-only input + düğme). 320 px'te
yatay taşma yok; Sheet `sm:w-96`. Ham `<button>`/`<input>`, ham hex, `dark:` yok; kategori
pilleri accent tonu (Badge değil). Yeni `components/ui/*` bileşeni yok.

## 7. Analitik, pano ve Excel

- `get_finance_summary` dönüş şekli değişmez; dönem seçici başlangıç/bitiş geçirir. Gider
  kategori grafiği 14, gelir grafiği 9 + aidat grubu gösterebilir; `EXPENSE_CATEGORY_ACCENT_CLASSES`
  ve `INCOME_CATEGORY_ACCENT_CLASSES` yeni gruplar için accent tonlarından (purple, orange, pink,
  sky, amber, blue, natural-accent, nötr) atanır; ton tekrarı serbest, nötr yalnız `diger`.
- Pano `finans-bloklari.tsx` ve showcase genişleyen listeyi tipten alır; davranış değişmez.
- Excel: `features/finance/finans-excel.ts` saf kurucu + `lib/excel.ts` (dinamik exceljs, çok
  sayfalı yol `data-export/uret.ts` kalıbı). Dosya `gelir-gider-defteri_<başlangıç>_<bitiş>_<üretim tarihi>.xlsx` (son parça `lib/excel.ts`
  `workbookIndir`in eklediği UTC günü); başlık satırları: okul adı, dönem, kampüs süzgeci (üretim
  tarihi yalnız dosya adında — Koşu D uzlaştırması 2026-10-02). Sayfa "Gelir" ve "Gider";
  kolonlar: Tarih · Kalem · Grup · THP kodu · Açıklama · Karşı taraf · Ödeme yöntemi · Belge türü ·
  Belge no · Dosya (Var/Yok) · Tutar; son satır toplam. Defterdeki süzgeç uygulanır (süzülen küme
  dışa aktarılır). Aidat sayfası YOK (Aidat modülünün kendi dışa aktarması).
- Veri dışa aktarma paketi (`data-export/paketler.ts`): gider ve gelir sayfalarına `kalem`,
  `payment_method`, `counterparty`, `file_name`; gider sayfasına eksik `location_id`,
  `document_type`, `document_no`; yeni sayfa `mali.finance_items` (katalog).

## 8. Güvenlik, çok kiracılılık, bekçiler

- Yeni tablo ve kolonlar §4; yeni fonksiyonlar üçlü revoke + dar grant (`authenticated,
  service_role`); yalnız-DEFINER-içi yardımcılar service_role'den de revoke (G40).
- pgTAP 66 (`mfa_aal2_kapisi`), 90 (`destek_yazma_bekci`), 95 (grant paritesi; authenticated'a
  yazma hakkı verilmediğinden #8'in dokuz kalemlik listesi değişmez), 86 (literal rol yok).
- EF: `ef-cors-guard.test.ts` EF sayısı 25 → 26; `destek-kesme-bekci.test.ts` BEKLENEN
  tablosuna `manage-finance-documents` (kesme çağrısı sayısı `grep -c` ile ölçülür), satır sayısı
  13 → 14, toplam yeniden ölçülür. `kart-basligi-paritesi.test.ts` eşiği taranan dosya sayısıyla
  yeniden ölçülür. Audit aksiyon kaydı bekçisi varsa yeni üç aksiyonla güncellenir.
- Deno kapısı: `npx -y deno@2.9.6 check supabase/functions/manage-finance-documents/index.ts`.
- KVKK: karşı taraf serbest metin (gerçek kişi adı olabilir) → denetim izine ve EF loglarına
  yazılmaz; dosya adı loglanmaz; görüntüleme bağlantısı 1 saat.
- Migration damgaları `20260928100000`'den büyük: `20261001100000_g99_finans_kalem_katalogu.sql`
  (tablo, tohum, trigger, backfill, `save_finance_item`) ve
  `20261001110000_g99_gelir_gider_kolonlar.sql` (kolonlar, CHECK genişlemesi, FK, kova,
  `save_expense`/`save_income` yeniden tanım + ACL blokları, kolon grant'ı). Her ikisinin başında
  geri alma SQL'i. CLAUDE.md'deki "en büyük damga" notu güncellenir.

## 9. Test planı

- pgTAP yeni `136_g99_finans_katalog.sql`: tohum sayıları (gider 61, gelir 23) ve yeni okulda
  trigger; RLS (owner ve accounting görür, teacher ve parent görmez, org izolasyonu); mfa
  politikası; `save_finance_item` kapıları (yetkisiz / abonelik_yok / gecersiz_girdi / slug
  üretimi `ozel-1` / grup değişmez / sistem kalemi pasifleştirilir / 100 sınırı);
  `save_expense`/`save_income` kalem kuralları (grup türetme, yanlış tür, başka okulun kalemi,
  pasif kalem oluşturmada ret ve düzenlemede aynı kalemle kabul, `category` anahtarının
  yoksayılması), `paymentMethod`/`counterparty` sınırları, update'in `file_*` kolonlarını
  korumasi, audit diff'inde `kalem`; kova satırı (mime, boyut) ve kovaya politika YOKLUĞU;
  `expenses` kolon grant'ı; yeni fonksiyonlarda PUBLIC/anon/authenticated EXECUTE yok. K4
  sahte-yeşil kuralı: her negatifin pozitif ikizi.
- pgTAP `40_expenses.sql` ve `81_g30_gelir.sql`: fikstür ve RPC çağrıları `kalem` taşır,
  `plan()` güncellenir; `get_finance_summary` beklentileri değişmez.
- Vitest: `finance-api.test.ts` (yeni fonksiyonlar, `donemAraligi` altı seçenek + İstanbul
  kenarları, `sikKullanilanKalemler`), `routes/finance-analytics.test.tsx` (dönem seçici,
  süzgeç, düzenle, kopyala, dosya akışı mock'ları, kalemler paneli), `kalem-secici.test.tsx`,
  `finans-excel.test.ts` (kolonlar, toplam, süzgeç), bekçi sayıları, `data-export` kolon
  testleri, showcase/design-guard yeşil.
- e2e yeni `apps/web/e2e/gelir-gider.spec.ts` (seed okulu, owner): dönem "Bu ay" → gider ekle
  (kalem seç, dosya `setInputFiles` ile PDF) → satırda belge rozeti ve "Belgeyi görüntüle" → tutarı
  düzenle → kopyala → grup süzgeci → Excel indir (`waitForEvent('download')`) → Kalemler
  panelinde okul-özel kalem ekle ve formda seç. Locator'lar kart/dialog kapsayıcısı ya da
  `exact: true` (hafıza dersi). Mevcut `operasyon.spec.ts` Senaryo 1 kalem seçimiyle güncellenir.
- Kapı sırası: `db reset` → `test db` → tüm e2e (hafıza dersi), EF değiştiği için önce edge
  runtime yeniden başlatılır.

## 10. Belge güncellemeleri

`teknik-mimari.md`: §7.2n (incomes DDL + `finance_items`), §7.2 RPC envanteri (yeni ve
değişen satırlar), EF envanteri (26), §9.7/§11.1 #25a ekran tanımı, §19 karar satırları (K-G99-1…6
+ "K-A4 kalktı"), §4.6 kolon grant notu. CLAUDE.md migration damgası notu. Yardım merkezi konusu
`muhasebe-gelir-gider` adımları (kalem, dosya, dönem, Excel). `docs/audit/99-gelir-gider-muhasebe.md`
kapanışta (Fable). Hafıza kaydı `g99-gelir-gider-muhasebe`.

## 11. Yapılmayacaklar

KDV alanı · çoklu dosya · otomatik tekrarlayan kayıt · aidat, yemek ve servisin elle gelir girişi ·
bütçe/plan karşılaştırması · dış muhasebe entegrasyonu · okul silinince depo dosyası temizliği
(dekont kovasıyla aynı durum; ayrı iş) · Ayarlar altında katalog sayfası · arama kutulu combobox
bileşeni (ertelendi; gruplu Select 45+ kalemde klavye aramasıyla yeterli) · dönem seçiminin URL'de
taşınması.

## 12. Değerlendirilen seçenekler

| Konu | Seçilen | Elenen ve nedeni |
|---|---|---|
| Kalem modeli | Grup kodda sabit + kalem veritabanı kataloğu | Grup da veritabanında: grafik renkleri ve pano etiketleri dinamik, iki sorgu, CHECK kaybı. Sabit liste: kullanıcı reddetti. |
| Dosya saklama | Üç kolon tabloda (tek dosya) | Ayrı belge tablosu: çoklu dosya için anlamlı, tek dosyada fazladan RLS/tablo. |
| Dosya yazma yolu | EF service-role ile kolonları yazar | İstemcinin RPC'ye `filePath` göndermesi: başka okulun yolunu işaret edebilir; sunucu yazımı yapısal olarak güvenli. |
| Kalem seçici | Gruplu Radix Select + sık kullanılanlar | Arama kutulu combobox: yeni ui bileşeni + showcase + bekçi; ertelendi. |
| Katalog yönetimi | Gelir-Gider ekranında Sheet | Ayarlar sayfası: muhasebe rolü hub'ı görmez, rota ağacı ve yönlendirme bekçileri büyür. |
| Dönem kaynağı | Bileşen durumu | URL parametresi: paylaşım ihtiyacı yok, komut kutusu hedefi değil. |
