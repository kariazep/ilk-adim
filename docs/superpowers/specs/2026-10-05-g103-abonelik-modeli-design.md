# G103 — Abonelik Modeli, Fiyat Listesi ve Abonelik Sayfası Tasarımı

Tarih: 2026-10-05 · Sürüm 3 (bağımsız doğrulama `wf_04eb3971-add` bulguları ve kullanıcının
K-G103-5…8 kararları işlendi) · Durum: **kullanıcı onayladı** (2026-10-05). Sürüm 4 (2026-10-05,
kapanış süpürmesi): kullanıcının K-G103-9…12 kararları ve §4.6'ya durum × görsel öğe tablosu
eklendi; A / B / C koşuları Sürüm 3'e göre uygulandı. Bağlayıcı çerçeve:
`teknik-mimari.md` §4.6 (grant modeli), §6 (abonelik ve paket modeli), §7.1 (platform tabloları),
§9 (tasarım sistemi), §11.1 #20 / #23c / #23d, CLAUDE.md "Orkestrasyon".

## 0. Amaç

Bugün dört paketin fiyatı canlıda 0 ₺, şema yalnız aylık fiyat tutuyor, abonelik sayfası paketleri
dört sütunlu düz bir tabloyla gösteriyor ve talep formunda süre seçilemiyor. Bu iş:

1. Paketleri **öğrenci sayısına göre dört kademeye** ayırır ve rakip araştırmasına dayanan
   **fiyat listesini** yükler.
2. **Aylık + yıllık** dönemi (yıllıkta 10 ay öde, 12 ay kullan) şemaya, talep akışına ve platform
   paneline taşır.
3. Ücretsiz denemeyi **30 güne** çıkarır.
4. `/settings/abonelik/plan` sayfasını yeniden kurar: durum kartı, fiyat merdiveni, ödeme adımları,
   sık sorulan sorular.

Başarı ölçütü: 38 öğrencili bir okulun kurucusu sayfayı açtığında kaç günü kaldığını, sınırının ne
kadarının dolduğunu ve kendisine uyan paketin aylık ve yıllık fiyatını tek ekranda görür; iki
tıklamayla "Standart · Yıllık" talebi bırakır. Platform yöneticisi talebi kuyruğunda dönemiyle
görür; ödeme ulaşınca "Yıllık" seçtiğinde bitiş tarihi kendiliğinden dolar ve tek akışta uygular.

## 1. Kullanıcı kararları (2026-10-05)

| No | Karar | Seçim |
|---|---|---|
| K-G103-1 | Fiyat modeli | **Öğrenci kademeli:** dört paket, fark yalnız öğrenci sayısı; tüm özellikler her pakette. |
| K-G103-2 | Fiyat düzeyi | **Pazar ortası** (KDV dahil): aylık 890 / 1.590 / 2.490 / 3.490 ₺; yıllık 8.900 / 15.900 / 24.900 / 34.900 ₺. |
| K-G103-3 | Süreler | **Aylık + Yıllık.** Yıllık fiyat = 10 × aylık ("2 ay bizden", ≈ %16,7). |
| K-G103-4 | Deneme | **30 gün** (bugün 14). |
| K-G103-5 | Ödeme bilgisinin iletilmesi | **E-posta ile.** Okul talebi gönderir; ödeme bilgilerini işletmeci e-posta ile iletir; ödeme ulaşınca panelden "Uygula ve sonuçlandır". Sayfada banka bilgisi gösterilmez. |
| K-G103-6 | Yıllık ödemede iptal | **Kullanılmayan tam aylar iade edilir.** |
| K-G103-7 | Ek bulgular | İkisi de bu işe girer: deneme şeridinde "siz" hitabı; `admin_create_plan` özellik anahtarı denetimi. |
| K-G103-8 | Tasarım onayı | "Onaylıyorum, planı yaz". |
| K-G103-9 | Kapanış süpürmesi (Koşu D; rapor 103 §7'deki açık bulgular) | **"Hepsini gider (Önerilen)".** |
| K-G103-10 | Abonelik sayfası metinleri giriş paketinde (≈ 2,4 KB) | **"Yorum düzeltilsin (Önerilen)":** metinler başka dosyaya TAŞINMAZ; yalnız yanlış yorumlar düzeltilir. |
| K-G103-11 | Ücretli okulda daha küçük paketin "Size uygun" diye vurgulanması | **"Küçüğü vurgulama (Önerilen)":** yayındaki ücretli pakette olan okulda mevcut paketten küçük paket öne çıkarılmaz (§4.6 md. 2). |
| K-G103-12 | Tüketicisiz `fetchAdminSubscriptionRequests` | **"Sil (Önerilen)".** |

Öneri metninde sunulan ya da bu belgeyle önerilen varsayılanlar (inceleme sırasında değiştirilebilir):

| No | Varsayılan |
|---|---|
| V-1 | Paket adları: Başlangıç (25) · Standart (50) · Gelişmiş (100) · Pro (150) · Kurumsal (150'den fazla, teklif usulü). |
| V-2 | Personel hesabı tüm ücretli paketlerde sınırsız. |
| V-3 | Fiyatlar okul sayfasında **KDV dahil** gösterilir. |
| V-4 | Deneme paketinin sınırları değişmez (30 öğrenci, 5 personel): altı pgTAP dosyası bu iki sınırı fikstür olarak kullanıyor. Sonucu: 30'dan büyük okul denemede en çok 30 öğrenci girebilir; sayfa önerisini "şu an kayıtlı N öğrenciye göre" diye yazar ve denemede bunu ayrıca hatırlatır (§4.5). |
| V-5 | Mevcut denemeler kendiliğinden uzatılmaz; isteyen okulun süresi panelden uzatılır. |
| V-6 | Günlük yapay zekâ isteği: Başlangıç 30 · Standart 50 · Gelişmiş 100 · Pro 100 · Kurumsal 100 (panelden değiştirilebilir). |

## 2. Bugünkü durum (koddan ve canlı veritabanından ölçüldü; doğrulama iş akışıyla yeniden okundu)

- **Şema:** `plans (code, name, price_monthly, currency, max_children, max_staff, features,
  is_active, ai_daily_limit)`; `subscriptions (plan_code, status, current_period_end, seats, note,
  feature_overrides)`; `subscription_requests (type, target_plan_code, note, status, …)`. Yıllık
  fiyat, fatura dönemi, sıra ve "teklif usulü" bilgisi yok.
- **Canlı veri (salt-okunur sorgu, 2026-10-04):** dört paketin de `price_monthly` değeri 0; 3 okul,
  üçü de `trial` (2'sinin süresi dolmuş), aktif öğrenci 0. Ödeme yapan müşteri yok.
- **Zorlanan paket farkı:** yalnız `fees`, `lottery`, `ai` bayrakları ve `max_children` /
  `max_staff` / `ai_daily_limit`.
- **Deneme süresi** iki işlevde sabit: `create_organization_with_setup` (`…g96_hukuki_metin_v4.sql:455`)
  ve `admin_create_organization` (aynı dosya `:552`).
- **Okul sayfası** (`routes/settings/abonelik/plan.tsx`): paket adı + bitiş tarihi + durum rozeti,
  iki düz metin kullanım kartı, tek "Abonelik talebi oluştur" düğmesi, deneme hatırlatmaları,
  talep geçmişi, dört sütunlu karşılaştırma tablosu. Sıra istemcide sabit dizi (`PLAN_TIER_ORDER`).
- **Paket okuyucuları:** kullanıcı istemcisiyle `plans` gömen üç yer var — `fetchSubscription`
  (`subscription/api.ts:35`), `fetchOrgFeatures` (`fees/api.ts:655`), `ai-assistant` Edge Function
  (`index.ts:330`).
- **Görünürlük kusuru (doğrulandı):** `plans_select` yalnız `is_active` satırları gösterir
  (`platform.sql:206`). Abonesi olan paket yayından kaldırılırsa gömülü `plans` NULL gelir,
  `fetchSubscription` NULL döner (`api.ts:71`), `isExpired(null)` doğru çıkar ve okul "aboneliğiniz
  bitti" ekranına düşer. Panel ise "mevcut aboneler etkilenmez" diyor.
- **Testlerin paket satırlarına bağımlılığı:** `starter` yaklaşık 10 pgTAP dosyasında "özelliksiz
  paket" fikstürü; `pro` 34 dosyada; `trial` sınırları altı dosyada. `01_platform.sql:29` ve `:61`
  yayındaki paket sayısını 4 bekler.
- **Paket adı taşıyan metinler:** yedi sözlük dosyasında "Pro pakette" geçiyor (yardım, aidat,
  kura, asistan ×2, gelişim, resmî yazı, hatırlatma). Yardım Merkezi'ndeki rozet yapay zekâ
  **açıkken** görünür.

## 3. Araştırma özeti (2026-10-05)

İş akışı `wf_c7945a80-7f0`: iki araştırmacı (Türkiye / yurt dışı) + denetçi. 76 ürün; 192 fiyat ve
süre iddiası kaynağından yeniden okundu — 165 doğrulandı, 18 düzeltildi, 9'u doğrulanamadı ya da
çelişkili çıktı ve kullanılmadı. Kur: TCMB 02.10.2026 döviz alış (USD 48,97 · EUR 55,08).

### 3.1 Türkiye'de fiyatını açık yazan doğrudan rakipler

| Ürün | Model | 50 öğrenci, aylık | 50 öğrenci, yıllık toplam | Deneme | KDV |
|---|---|---|---|---|---|
| [Anaokulu Kreş Cepte](https://anaokulu-kres-cepte.com/abonelik-paketleri/) | Öğrenci başı 40 ₺/ay; 3 / 6 / 10 aylık peşinde 37 / 34 / 30 ₺; 10 aylıkta +2 ay hediye | 2.000 ₺ | 15.000 ₺ | 15 gün | dahil |
| [Mini Kreş](https://minikres.com/fiyatlandirma) | Öğrenci başı; Mini (10–40 öğrenci) 26 / 23 ₺, Pro (40+) 40 / 35 ₺ (aylık / yıllık) | 2.000 ₺ | ≈ 21.000 ₺ | 14 gün | dahil |
| [Kreş Takibi](https://krestakibi.com/fiyatlar) | Öğrenci başı 25 ₺/ay; 10 aylık peşinde 20 ₺ | 1.250 ₺ | 10.000 ₺ | 15 gün | dahil |
| [Kreş Cepte](https://krescepte.com/) | Kurum başı sabit: 1.999,99 ₺/ay, 19.999,99 ₺/yıl ("2 ay bedava") | 2.000 ₺ | 20.000 ₺ | 7 gün | belirtilmemiş (uygulama mağazası kuralı gereği dahil) |
| [KreşimCepte](https://kresimcepte.com/) | Öğrenci başı 50 ₺/ay, 500 ₺/yıl | 2.500 ₺ | 25.000 ₺ | belirtilmemiş | belirtilmemiş |
| [K12NET](https://k12.net.tr/fiyatlar/) | Yıllık 15.000 ₺ (50 öğrenciye kadar) + ek öğrenci başı 100 ₺/yıl | yok | 15.000 ₺ | belirtilmemiş | belirtilmemiş |

En büyük yerli oyuncu Ekid+ (kendi beyanı 1000+ kurum) fiyat yayımlamıyor.

### 3.2 Ortancalar ve bizim liste

| Okul büyüklüğü | Rakip ortancası, aylık | Rakip ortancası, yıllık | Bizim aylık | Bizim yıllık |
|---|---|---|---|---|
| 25 öğrenci | 1.000 ₺ | 10.000 ₺ | 890 ₺ | 8.900 ₺ |
| 50 öğrenci | 2.000 ₺ | 17.500 ₺ | 1.590 ₺ | 15.900 ₺ |
| 100 öğrenci | 3.250 ₺ | 25.000 ₺ | 2.490 ₺ | 24.900 ₺ |
| 150 öğrenci | 4.875 ₺ | 37.500 ₺ | 3.490 ₺ | 34.900 ₺ |

25 öğrenci satırı aynı altı üründen bu belgede hesaplandı; diğer üçü denetçinin sentezinden.

### 3.3 Tasarımı belirleyen bulgular

- **Model:** açık fiyatlı 9 yerli abonelikten 6'sı öğrenci başı, 1'i kurum sabit, 1'i kapasite
  kademesi, 1'i taban + ek öğrenci. Öğrenci eşiği olarak 50 (6 ürün) ve 100 (5 ürün) yaygın.
- **Süre:** aylık + yıllık birlikte baskın. Yıllık indirim veren 10 yerli üründen 6'sı "10 öde 12
  kullan / 2 ay hediye" kalıbını kullanıyor; yıllık indirim ortancası %16,7. 3–6 aylık ara dönem 9
  üründen 2'sinde. "Eğitim yılı lisansı" adıyla satan ürün 76'da 0.
- **Deneme:** Türkiye ortancası 14 gün (7 gün – 3 ay), yurt dışı ortancası 30 gün; kart istenmiyor.
- **Norm:** kurulum ücreti yok; kanal kart + havale/EFT.
- **Okul büyüklüğü:** MEB 2024/25: 8.643 özel okul öncesi kurum, 327.735 öğrenci; ortalama 37,9
  ([kaynak](https://sgb.meb.gov.tr/istatistik_k/31.pdf)).
- **Yurt dışı:** fiyat duyarlı pazarlarda 50 öğrenci ortancası ≈ 3.280 ₺/ay, ABD / Batı Avrupa'da
  ≈ 4.775 ₺/ay. Yerli ortanca bunun yaklaşık %42'si; TL fiyatı yerli pazara göre kondu.

### 3.4 Verinin sınırları

Örneklem küçük (aralıklara 5–6 ürün girdi; 24 yerli okul öncesi ürünün 12'si fiyat gizliyor). KDV
tabanı karışık. Sayfaların çoğu tarihsiz; 2026-27 okul ücreti artış tavanı %30,74–43,92 olduğundan
rakip fiyatları kısa sürede değişebilir. Ham veri oturum kayıtlarında
(`subagents/workflows/wf_c7945a80-7f0/journal.jsonl`); kapanış raporuna kaynak adresleriyle girecek.

## 4. Tasarım

### 4.1 Paket kataloğu

| Kod | Ad | Öğrenci | Personel | Aylık | Yıllık | AI isteği / gün | Sıra | Durum |
|---|---|---|---|---|---|---|---|---|
| `trial` | Deneme | 30 | 5 | 0 | yok | 20 | 0 | satıra dokunulmaz |
| `baslangic` | Başlangıç | 25 | sınırsız | 890 | 8.900 | 30 | 10 | **yeni** |
| `standart` | Standart | 50 | sınırsız | 1.590 | 15.900 | 50 | 20 | **yeni** |
| `gelismis` | Gelişmiş | 100 | sınırsız | 2.490 | 24.900 | 100 | 30 | **yeni** |
| `pro` | Pro | 150 | sınırsız (25'ten) | 3.490 | 34.900 | 100 | 40 | güncellenir |
| `enterprise` | Kurumsal | sınırsız | sınırsız | 0 (gösterilmez) | yok | 100 | 50 | `price_on_request = true` |
| `starter` | Başlangıç (eski) | 50 | 8 | 0 | yok | kapalı | 90 | yayından kalkar, yalnız adı ve sırası değişir |

Ücretli beş paketin `features` değeri `{"fees": true, "lottery": true, "ai": true}`.

**Neden yeni kodlar:** `starter` satırının özellikleri açılırsa ya da sınırı değişirse onu
"özelliksiz paket" olarak kullanan pgTAP dosyaları kırılır. Yeni kademeler yeni kodlarla eklenir;
`starter` anlamca dokunulmadan yayından kaldırılır (canlıda abonesi yok). `pro` satırında yalnız
fiyat, personel sınırı ve sıra değişir.

**Fiyatın yeri:** onaylanan ilk liste migration ile yüklenir; sonraki değişiklikler platform
panelinden yapılır. Uygulama kodunda fiyat sabiti yoktur. `teknik-mimari.md` §6.1 fiyat tutmamaya
devam eder.

### 4.2 Şema değişiklikleri

| Tablo | Kolon / kısıt | Tip | Anlam |
|---|---|---|---|
| `plans` | `price_yearly` | `numeric(12,2)`, NULL, `>= 0` | Yıllık paket toplamı; NULL = yıllık seçenek yok. |
| `plans` | `sort_order` | `int not null default 0` | Fiyat merdivenindeki sıra. `PLAN_TIER_ORDER` kalkar. |
| `plans` | `price_on_request` | `boolean not null default false` | Teklif usulü; fiyat gösterilmez. |
| `subscriptions` | `billing_period` | `text`, NULL, `in ('monthly','yearly')` | Fatura dönemi. |
| `subscriptions` | kısıt | `plan_code <> 'trial' or billing_period is null` | Deneme satırı dönem taşımaz. |
| `subscription_requests` | `billing_period` | `text`, NULL, `in ('monthly','yearly')` | Okulun istediği dönem. |
| `subscription_requests` | kısıt | `type <> 'cancel' or billing_period is null` | İptal talebi dönem taşımaz. |

Grant: `plans` ve `subscription_requests` tablo düzeyinde okunuyor, yeni kolonlar kendiliğinden
görünür. `subscriptions` kolon düzeyinde açık (`…borc_turu.sql:560-564`), bu yüzden
`grant select (billing_period) on public.subscriptions to authenticated` yazılır; `note` ve `seats`
kapalı kalır. Kullanıcıya görünen dönem adı etiket eşlemesinden gelir (`monthly` → "Aylık",
`yearly` → "Yıllık").

### 4.3 Dönemin (`billing_period`) anlamı

| Durum | Kural |
|---|---|
| Deneme aboneliği | Her zaman NULL (kısıt). Deneme satırına ya da `trial` hedefine dönem verilirse `gecersiz_girdi`. |
| Süre uzatma, dönem verilmedi | Mevcut dönem korunur. |
| Süre uzatma, dönem verildi | Dönem güncellenir. |
| Paket değiştirme, dönem verildi | Yeni satıra yazılır. |
| Paket değiştirme, dönem verilmedi (toplu işlem dahil) | Önceki açık satırın dönemi devralınır; önceki satır denemeyse NULL. |
| Okul talebi, yıllık | Hedef paketin (uzatmada mevcut paketin) yıllık fiyatı yoksa `gecersiz_girdi`. Denemedeki okulun uzatma talebi dönem taşımaz. |
| MRR | Yıllık dönemde `coalesce(price_yearly / 12, price_monthly)`, diğer her durumda `price_monthly`. Teklif usulü aboneler 0 sayılır. |

### 4.4 İşlev değişiklikleri

| İşlev | Güncel tanım | Değişiklik | Yöntem | ACL |
|---|---|---|---|---|
| `create_organization_with_setup(p jsonb)` | g96 `:381-490` | `interval '14 days'` → `'30 days'` | `create or replace` | `authenticated`, `service_role` |
| `admin_create_organization(p jsonb)` | g96 `:500-606` | deneme 30 gün; ücretli pakette isteğe bağlı `billing_period` anahtarı | `create or replace` | yalnız `authenticated` |
| `create_subscription_request` | g36 `:73-137` | + `p_billing_period text default null`; §4.3 doğrulamaları | eski imza `drop`, yenisi `create` | `authenticated`, `service_role` |
| `admin_change_plan` | g43 `:86-144` | + `p_billing_period text default null`; §4.3 devralma | `drop` + `create` | `authenticated`, `service_role` |
| `admin_extend_subscription` | g43 `:32-80` | + `p_billing_period text default null` | `drop` + `create` | `authenticated`, `service_role` |
| `admin_update_plan` | g60b `:28-98` | altı konumsal parametre → `(p jsonb)` | `drop` + `create` | `authenticated`, `service_role` |
| `admin_create_plan(p jsonb)` | g70 `:547-630` | + `price_yearly`, `sort_order`, `price_on_request`; özellik anahtarları `admin_update_plan` ile aynı kapalı listeye karşı denetlenir (K-G103-7; parite bekçisi bu işlevi de tarar) | `create or replace` | yalnız `authenticated` |
| `admin_search_subscription_requests(p jsonb)` | g91 `:1670-1757` | dönüşe `billing_period`, `mevcut_bitis` | dönüş tipi değiştiği için `drop` + `create` | yalnız `authenticated` |
| `admin_dashboard_stats()` | g91 `:186-268` | MRR §4.3 | `create or replace` | değişmez |
| `admin_get_organization(uuid)` | g92 `:59-140` | abonelik geçmişine `billing_period`; okuma izi korunur | `create or replace` | değişmez |

`admin_update_plan(p jsonb)` kuralları: `code` zorunlu; `name` isteğe bağlı (verilmezse ad
değişmez); `price_monthly`, `price_yearly`, `max_children`, `max_staff`, `ai_daily_limit`,
`features`, `sort_order`, `price_on_request` anahtarlarının **hepsi her çağrıda bulunmalı** (değeri
NULL olabilenler NULL gönderilir); eksik ya da bilinmeyen üst düzey anahtar `gecersiz_girdi`.
Parite bekçisi (`platform-sabit-sql-paritesi.test.ts`) nedeniyle gövdede tam bir tane
`not in ('fees','lottery','ai','parent_portal','excel_export','multi_branch')` listesi bulunur, üst
düzey anahtar denetimi başka bir yapıyla yazılır, gövde `$$` ile tırnaklanır.

Ortak kurallar: her `admin_*` gövdesinde sıra bayrak kapısı → `raise exception 'mfa_gerekli'` →
girdi denetimi (G91 bekçisi her işlevi NULL argümanla çağırır; sayım 46 kalır, dosya değişmez).
`drop` edilen dört işlevde eski imza gerçekten düşer (PostgREST belirsizliği olmasın); her yeniden
tanımın ardından G40 üçlü revoke ve tablodaki grant yazılır. `admin_bulk_change_plan` ve
`admin_bulk_extend_subscription` değişmez; iç çağrıları konumsal olduğundan yeni varsayılanlı
parametreyle çalışır. Yeni `admin_*` işlevi ve yeni denetim aksiyonu yok; `subscription_request.created`,
`subscription.plan_changed`, `subscription.extended` satırlarının `diff` alanına `billing_period`
eklenir.

Dağıtım notu: canlıda sıra migration → Edge Function → web. Migration ile Edge Function arasındaki
kısa pencerede panelin "paket düzenle" eylemi hata verir; yalnız platform yöneticisini etkiler.

### 4.5 Paket görünürlük kuralı

`authenticated` rolüne ikinci bir izin verici politika:
`plans_abone_select`: `code in (select s.plan_code from subscriptions s where s.organization_id in
(select public.current_org_ids()))`. `anon` bu politikayı görmez (yalnız `to authenticated`).
Alt sorgu yalnız `authenticated`'e açık kolonları okur; `subscriptions` politikaları `plans`'a
başvurmadığı için özyineleme yok. Üç paket okuyucusunu (§2) kod değişikliği olmadan düzeltir.

Yan etkisi: okul artık yayından kalkmış kendi paketini de okuyabilir. Bu yüzden okul tarafındaki
liste sorgusu `is_active = true` süzgecini kendisi taşır; platformun "Paket değiştir" diyaloğu
yönetici sorgusuna ve yayın süzgecine geçer; iki tarafın sorgu anahtarı ayrılır.

### 4.6 Okul tarafı — `/settings/abonelik/plan`

Yalnız kurucu görür; abonelik kapısından muaftır (değişmez).

```
┌ Aboneliğiniz ───────────────────────────────────── [Aktif] ┐
│ Standart · Yıllık                                           │
│ Bitiş 14.09.2027 · 344 gün kaldı                            │
│ Öğrenci   38 / 50   ▓▓▓▓▓▓▓▓▓▓▓▓░░░░                        │
│ Personel  9 · sınırsız                                      │
│ [Süreyi uzat]   [Paketi değiştir]   [İptal talebi]          │
└─────────────────────────────────────────────────────────────┘
Paketler
Öğrenci sayınıza göre tek fiyat. Tüm özellikler her pakette.
┌─────────────────────────────────────────────────────────────┐
│ Başlangıç     25 öğrenciye kadar                            │
│ Aylık ₺890    Yıllık ₺8.900 · 2 ay bizden      (sınır aşılır)│
├─────────────────────────────────────────────────────────────┤
│▌Standart      50 öğrenciye kadar        Mevcut paketiniz    │
│▌Aylık ₺1.590  Yıllık ₺15.900 · 2 ay bizden   [Süreyi uzat]  │
│▌Şu an kayıtlı 38 öğrencinize uygun                          │
├─────────────────────────────────────────────────────────────┤
│ Gelişmiş      100 öğrenciye kadar                           │
│ Aylık ₺2.490  Yıllık ₺24.900 · 2 ay bizden          [Seç]   │
├─────────────────────────────────────────────────────────────┤
│ Pro           150 öğrenciye kadar                           │
│ Aylık ₺3.490  Yıllık ₺34.900 · 2 ay bizden          [Seç]   │
├─────────────────────────────────────────────────────────────┤
│ Kurumsal      150'den fazla öğrenci                         │
│ Size özel teklif                          [Teklif isteyin]  │
└─────────────────────────────────────────────────────────────┘
Fiyatlara KDV dahildir · Kurulum ücreti yok
▸ Her pakette neler var?
Ödeme nasıl yapılır? (üç adım)
Talepleriniz · Deneme hatırlatmaları (yalnız denemede)
▸ Sık sorulan sorular
```

**1. Durum kartı.** Paket adı, dönem etiketi, bitiş tarihi ve kalan gün. Kalan gün 14 ve altında
uyarı, 3 ve altında ya da süre dolmuşsa tehlike tonunda (üst şeritteki deneme uyarısıyla aynı
eşik). Öğrenci kullanımı `IlerlemeCubugu` ile:
%80'e kadar varsayılan, %80–99 uyarı, %100 tehlike. Personel sınırı NULL ise çubuk yerine
"sınırsız" yazılır. Dönem NULL ise dönem etiketi gösterilmez.

| Durum | Karttaki eylemler |
|---|---|
| Ücretli, yayındaki paket | "Süreyi uzat" · "Paketi değiştir" (merdivene kaydırır) · "İptal talebi" |
| Deneme | "Paket seç" (merdivene kaydırır) · "Deneme süresini uzatma talebi"; iptal yok |
| Süresi dolmuş | Tehlike tonunda bilgi kutusu; eylemler duruma göre yukarıdaki gibi |
| Paket artık satışta değil | "Paketiniz artık satışta değil, yeni bir paket seçin" bilgisi · yalnız "Paket seç" |
| Bekleyen talep var | Karttaki ve merdivendeki tüm düğmeler kapalı; bilgi kutusu |

%80 uyarısında önerilen "bir üst paket", mevcut paketten **daha büyük öğrenci sınırı** olan en küçük
yayındaki pakettir. Denemede bu öneri gösterilmez.

**Durum × görsel öğe tablosu (Sürüm 4, K-G103-9).** Sürüm 3 "süresi dolmuş" durumu için rozeti
tanımlamamıştı; hiçbir iş `subscriptions.status` değerini süre dolunca değiştirmediği için süresi
dolmuş ücretli abonelik "Aktif" rozetiyle görünüyordu. Kural: "süresi dolmuş" = bitiş tarihi geçmiş.

| Durum (`status` + bitiş) | Rozet | Süre satırı | Bilgi kutusu |
|---|---|---|---|
| `active` ya da `trialing`, bitiş gelecekte | durum etiketi ("Aktif" başarı tonu / "Deneme" bilgi tonu) — değişmez | "Bitiş {tarih} · {N} gün kaldı" (≤ 14 uyarı, ≤ 3 tehlike; bitiş bugünse "Bugün bitiyor") — değişmez | yalnız sınır uyarısı (ücretli, %80 ve üzeri) — değişmez |
| `active` ya da `trialing`, bitiş geçmiş | **"Süresi doldu", tehlike tonu** (durum etiketi yerine) | **"Bitiş {tarih}"**, tehlike tonunda; "· Süresi doldu" eki yazılmaz (rozet söylüyor) | tehlike kutusu ("Aboneliğinizin süresi doldu. …") — değişmez |
| `past_due` (her bitişte) | durum etiketi ("Ödeme Gecikti", tehlike tonu) — değişmez | bitiş geçmişse "Bitiş {tarih} · Süresi doldu" (tehlike), değilse kalan gün — değişmez | bitiş geçmişse tehlike kutusu — değişmez |
| `cancelled` (her bitişte) | durum etiketi ("İptal Edildi", nötr ton) — değişmez | "Bitiş {tarih} · Süresi doldu" (tehlike) — değişmez | tehlike kutusu — değişmez |

Eylem düğmeleri bu tablodan etkilenmez (yukarıdaki eylem tablosu geçerlidir).

**2. Fiyat merdiveni.** Tablo değil, satır listesidir (her genişlikte aynı yapı; dar ekranda satır
içi öğeler alt alta düşer). Satırlar: yayındaki, `trial` olmayan paketler, `sort_order` sırasıyla.
Her satır aylık ve yıllık fiyatı yan yana taşır; aylık / yıllık geçiş düğmesi yoktur.

- Fiyat biçimi uygulamanın geri kalanıyla aynıdır (₺ önde); tam sayıda kuruş gösterilmez.
- Yıllık fiyatın yanında avantaj etiketi **satır bazında** hesaplanır: `12 − yıllık / aylık` tam
  sayıysa "N ay bizden", değilse yüzde; aylık fiyat 0 ya da yıllık NULL ise etiket yok.
- **"Size uygun" satırı** tek kuralla bulunur: öğrenci sınırı kayıtlı öğrenci sayısını karşılayan
  en küçük yayındaki paket; hiçbiri karşılamıyorsa teklif usulü paket. Sol çizgi ve
  `natural-accent-bg` zeminiyle vurgulanır, "Şu an kayıtlı N öğrencinize uygun" notu taşır. Bu bir
  durum rozeti değildir, `Badge` tonu almaz. Denemede ek not: "Deneme paketi en çok 30 öğrenci
  alır; okulunuz daha büyükse paketi gerçek öğrenci sayınıza göre seçin."
  **Sürüm 4 (K-G103-11):** okul yayındaki ücretli bir paketteyse (deneme değil ve paketi merdivende
  listeleniyor) mevcut paketten **daha küçük** öğrenci sınırlı paket vurgulanmaz: kuralın bulduğu
  aday mevcut paketten küçükse vurgu **mevcut pakete** geçer (mevcut paket öğrenci sayısını zaten
  karşılıyordur); aday mevcut paketten büyükse (öğrenci sayısı mevcut sınırı aşıyor) aday
  vurgulanır. Deneme okulunda ve paketi satıştan kalkmış okulda kural değişmez. Kayıtlı öğrencisi
  olmayan okulda hiçbir satır vurgulanmaz (değişmez). Sınırsız (NULL) en büyük sayılır.
- Mevcut paket satırında düğme "Süreyi uzat" olur.
- Öğrenci sınırı kayıtlı öğrenci sayısının altında kalan paketlerin düğmesi kapalıdır; nedeni yazılır.
- Teklif usulü satır fiyat yerine "Size özel teklif" ve "Teklif isteyin" düğmesi taşır.

**3. Her pakette neler var** (`KatlanirBolum`, kapalı başlar): modüller dört başlıkta düz liste.
Bayraklı üç modül veriden okunur: tüm paketlerde açıksa "Tüm paketlerde", değilse hangi
paketlerde olduğu yazılır. Günlük yapay zekâ isteği sınırı paket paket gösterilir.

**4. Ödeme nasıl yapılır:** üç adımlı sıralı liste; metinler §8.

**5. Talepleriniz:** bugünkü `TalepKarti`; satıra dönem etiketi eklenir. Hedef paketin adı
okunamıyorsa "Eski paket" yazılır.

**6. Deneme hatırlatmaları:** bugünkü kart, yalnız denemede.

**7. Sık sorulan sorular** (`KatlanirBolum`): metinler §8.

Dört durum: yetkisiz · yükleniyor · hata · boş. Paket listesi ve dönem bilgisi kendi sorgularıyla
yüklenir; hataları sayfanın kalanını kilitlemez.

**Uygulama sınırları.**

- Yalnız mevcut `components/ui` parçaları kullanılır (`Card`, `Badge`, `Button`, `IlerlemeCubugu`,
  `KatlanirBolum`, `UyariKutusu`, `RadioGroup`, `Dialog`, `Skeleton`, `EmptyState`). Yeni `ui/`
  bileşeni açılmaz; showcase değişmez. Düğmeler `primary` / `secondary`; yeni varyant yok.
- Yeni dosyalar `features/subscription/components/` altında: `abonelik-ozeti.tsx`,
  `fiyat-merdiveni.tsx`, `paket-icerigi.tsx`, `odeme-adimlari.tsx`, `sik-sorulanlar.tsx`.
  `plan-comparison.tsx` ve iki test dosyası kalkar (silme, plan onayına dahil).
- Ayar araması çıpası `id="ayar-abonelik"` çift tırnaklı literal olarak `plan.tsx` içinde kalır
  (bekçi yalnız rota dosyasını tarar); arama dizinine yeni kayıt eklenmez (43 kalır).
- Dönem, uygulama geneli abonelik kapısının sorgusuna eklenmez; sayfaya özel ayrı sorguyla okunur.
- Tüm yeni metinler `SUBSCRIPTION_EKRAN_METIN` altındadır. ⚠ Sürüm 3'teki "tembel yüklenen"
  nitelemesi Koşu B ölçümüyle YANLIŞ çıktı: `subscription/messages.ts` tek modül olarak giriş
  paketindedir (ekran metinleri ≈ 2,4 KB gzip; ilk yükleme 245,60 KB, bütçe 260 KB). K-G103-10:
  metinler taşınmaz, dosyadaki yanlış yorumlar düzeltilir.
- Saf mantık `features/subscription/paket-mantik.ts` içinde, `zod` içe aktarmadan (e2e zincir
  bekçisi): `listelenenPaketler` · `onerilenPaket` · `birUstPaket` · `talepTuruTuret` ·
  `yillikAvantaj` · `yillikAylikKarsiligi` · `kalanGun` · `sureTonu` · `kullanimTonu`. Bugün iki
  kez yazılı gün yuvarlaması `kalanGun`'a iner.

### 4.7 Talep akışı

`TalepOlusturDialog` açılışta doldurulur ve her açılışta yeniden kurulur:

| Giriş | Tür | Hedef paket | Dönem |
|---|---|---|---|
| Merdivende "Seç" | öğrenci sınırı mevcut paketten küçükse `downgrade`, büyük ya da eşitse `upgrade` (sınırsız en büyük sayılır); deneme ya da satışta olmayan paketten her geçiş `upgrade` | seçilen satır | seçilir; varsayılan yıllık |
| "Süreyi uzat" | `extend` | gönderilmez | seçilir; varsayılan mevcut dönem, yoksa yıllık |
| "Deneme süresini uzatma talebi" | `extend` | gönderilmez | yok |
| "Teklif isteyin" | `upgrade` | teklif usulü paket | yok |
| "İptal talebi" | `cancel` | gönderilmez | yok |

Dönem `RadioGroup` ile seçilir; paketin yıllık fiyatı yoksa yıllık seçenek kapalıdır. Formda
seçimin özeti durur ("Standart · Yıllık · ₺15.900, KDV dahil"). Org başına tek bekleyen talep
kuralı değişmez.

### 4.8 Platform paneli

- **Paketler (`/admin/plans`):** kartta aylık ve yıllık fiyat, sıra, teklif usulü bilgisi; kartlar
  yayında olanlar önce, sonra `sort_order`. `PlanDuzenleDialog`'a paket adı, yıllık fiyat (boş =
  yıllık yok), sıra (yeni pakette önerili değer) ve "Teklif usulü" anahtarı eklenir; fiyat
  etiketleri "(KDV dahil)" taşır.
- **Süre uzat / paket değiştir diyalogları:** "Dönem" seçimi (Aylık / Yıllık / belirtilmedi).
  Dönem seçilince bitiş tarihi kendiliğinden dolar: uzatmada `max(bugün, mevcut bitiş)` + dönem,
  paket değiştirmede bugün + dönem; takvim ayı / yılı eklenir, ay sonu kıstırılır. Tarih elle
  değiştirilebilir. Paket değiştirme diyaloğu mevcut bitişi ve kalan günü gösterir, yalnız
  yayındaki paketleri listeler.
- **Talepler (`/admin/requests`):** satırda istenen dönem. "Uygula ve sonuçlandır" ilgili diyaloğu
  paket ve dönem dolu açar.
- **Okul detayı › Abonelik:** geçmiş satırlarında dönem.
- **Genel Bakış:** MRR §4.3'e göre; karta bunu söyleyen dipnot.
- **Yeni okul aç:** ücretli pakette isteğe bağlı dönem.
- **Edge Function `platform-admin`:** `extend`, `change_plan`, `update_plan` yeni alanları doğrular
  ve iletir; `get_org` abonelik geçmişine dönemi ekler. Excel dışa aktarma kolonları değişmez.

### 4.9 Bağlı yüzeyler

| Yüzey | Değişiklik |
|---|---|
| `features/auth/messages.ts:170`, `features/onboarding/messages.ts:53` | "14 gün" → "30 gün". |
| `features/legal/metinler.ts:66` + `surumler.ts` + `legal/README.md` | Kullanım Koşulları'nda "on dört günlük" → "otuz günlük"; yalnız `kullanim_kosullari` sürümü `v0.3-2026-10` olur. Başka cümleye dokunulmaz. |
| Yedi "Pro pakette" metni (`help`, `fees`, `lottery`, `assistant` ×2, `development`, `official-letter`, `reminders`) | Paket adı taşımayan cümle ("Bu modül paketinizde açık değil…"); Yardım Merkezi rozeti kalkar. Ölçüt: `src` altında "Pro pakette" kalmaz. |
| `help-center/icerik/konular-yonetici.ts` | "Abonelik planını görüntüleme" konusunun adımları ve etiketleri yeni düğme adlarıyla (etiket bekçisi). |
| `features/settings/ayar-dizini.ts`, `features/settings/messages.ts` | Abonelik sayfasının açıklama metni. |
| `supabase/seed.sql:49`, `e2e/temel-akis.spec.ts:63` | 14 gün → 30 gün. |
| `teknik-mimari.md` | §6.1 paket tablosu (fiyatsız) ve politika paragrafı, §6.2 dönem ve deneme, §7.1 şema, §11.1 #20 / #23c / #23d, §19 karar satırı. |
| `CLAUDE.md` | "En büyük migration damgası" satırı. |

## 5. Kenar durumlar

- **Öğrenci sayısı 150'yi aşıyor:** "Size uygun" Kurumsal satırıdır.
- **Yıllık fiyatı olmayan paket:** yıllık alan çizgi; talepte yıllık seçenek kapalı; sunucu da reddeder.
- **Süresi dolmuş ya da iptal edilmiş abonelik:** sayfa açılır, talep oluşturulabilir.
- **Eski biçimli talep (dönemsiz):** panel "dönem belirtilmedi" gösterir.
- **Toplu paket değiştirme:** dönem devralınır (§4.3); toplu diyalog değişmez.
- **Paket adı çakışması:** eski paket "Başlangıç (eski)" adını alır.

## 6. Test stratejisi

- **pgTAP, yeni `138_g103_abonelik_modeli.sql`:** kolonlar ve kısıtlar · `plans_abone_select`
  (önce politika olmadan kırmızı görülür; üye — kurucu ve öğretmen — kendi yayından kalkmış
  paketini görür; başka okul ve `anon` görmez) · `billing_period` kolonu okunur, `note` / `seats`
  42501 · kayıt akışı ve `admin_create_organization` 30 gün · `create_subscription_request` dönem
  kuralları ve eski imzanın düştüğü · `admin_change_plan` devralma ve `admin_extend_subscription`
  koruma davranışı, deneme reddi · `admin_update_plan(jsonb)` eksik ve bilinmeyen anahtar ·
  `admin_search_subscription_requests` yeni kolonlar · MRR yıllık / 12 ve geri düşüş · katalog.
- **pgTAP, güncellenen:** `01` (`:29`, `:61`: 4 → 6) · `07` (`:59-61`) · `24` (`:120`, `:122`
  imza dizileri; `:281` öncesi `starter` fikstürde yayına alınır) · `87` (`:69`, `:122`, `:126`,
  `:143`, `:146`, `:152`, `:155`, `:197`, `:200`) · `88` (`:46`, `:129`, `:132`, `:249` + eski imza
  için `hasnt_function`) · `92` (`:478`) · `110` (`:443`, `:453`, `:456`, `:459`) · `118` (`:529`).
  `133`, `95`, `134`, `135` değişmez, kapıda yeşil kalmalıdır. İddia gevşetilmez.
- **vitest:** `paket-mantik` · `subscription-api` · sayfa (dört durum, deneme, süresi dolmuş,
  bekleyen talep, %80 uyarısı, "Size uygun", satışta olmayan paket) · talep diyaloğu (beş giriş) ·
  platform: paket diyaloğu ve kartları, talepler, okul detayı, dönem seçince tarih dolması, tarih
  yardımcısı · bekçiler: `platform-sabit-sql-paritesi`, `ayar-rotalari-bekci`, `yardim-icerik`,
  `kart-basligi-paritesi`, `design-guard`, `turkce-yerel-guard`, e2e zincir ve fikstür bekçileri,
  `check:bundle`.
- **e2e:** yeni `abonelik.spec.ts` — kurucu sayfayı açar → merdivende ücretli paketler + Kurumsal →
  "Standart · Yıllık" talebi → talep kartında "Yıllık" → platform yöneticisi talebi dönemiyle görür,
  uygular → okul sayfasında "Standart · Yıllık · Aktif". Spec kendi okulunu `?okul=` ile süzer,
  fiyat sabitine bağlanmaz. Kapıda tüm e2e spec'leri koşulur.
- **Görsel doğrulama:** iki tema × 375 / 768 / 1280 px; dört durum + deneme + süresi dolmuş +
  bekleyen talep.

## 7. Kapsam dışı

Çevrim içi ödeme (iyzico, v1.3) · herkese açık fiyat sayfası (`plans` kimliksiz okunabiliyor,
altyapı hazır) · ödeme / fatura geçmişi defteri · öğrenci başı fiyat modeli · 3–6 aylık dönemler ·
dışa aktarmalarda dönem kolonu · deneme paketi sınırlarının büyütülmesi · çok kampüs ölçütünün
pakete bağlanması · yenileme fiyat güvencesi · satış anındaki fiyatın talepte saklanması (MRR ve
talep özeti güncel katalog fiyatını kullanır; fiyat değişince geçmiş MRR de değişir).

Kullanıcı kararıyla (K-G103-7) kapsama alınan iki bulgu: `admin_create_plan` özellik anahtarlarını
kapalı listeye karşı denetlemiyordu (g70 `:606-609`) — `admin_update_plan` ile aynı döngü eklenir
ve parite bekçisi bu işlevi de tarar · AppShell deneme şeridi ikinci tekil hitap kullanıyordu
("Deneme süren … bitiyor", `subscription/messages.ts:49`) — "Deneme süreniz {tarih} tarihinde
bitiyor." olur.

## 8. Sayfa metinleri (K-G103-5 ve K-G103-6'ya göre)

| Yer | Metin |
|---|---|
| Ödeme adımı 1 | "Paketinizi ve dönemi seçip talebinizi gönderin." |
| Ödeme adımı 2 | "Ödeme bilgilerini (havale ya da EFT) kayıtlı e-posta adresinize göndeririz." |
| Ödeme adımı 3 | "Ödemeniz ulaştığında paketinizi etkinleştirir, talebinizi bu sayfada sonuçlandırırız." |
| SSS — sınır | "Öğrenci sayınız paket sınırına ulaşırsa yeni öğrenci ekleyemezsiniz; mevcut kayıtlar etkilenmez. Daha büyük bir pakete geçmek için talep oluşturun." |
| SSS — yıl içi değişiklik | "Paketinizi dönem bitmeden değiştirebilirsiniz. Yeni tutar ve bitiş tarihi ödeme bilgileriyle birlikte size bildirilir." |
| SSS — süre biterse | "Erişim kapanır; verileriniz hemen silinmez. Saklama süreleri Kullanım Koşulları'nda yazılıdır. Aboneliğinizi yenilediğinizde kaldığınız yerden devam edersiniz." |
| SSS — fatura | "Her ödeme için fatura düzenlenir." |
| SSS — iptal | "İptal talebinizi bu sayfadan iletebilirsiniz. Yıllık ödemelerde kullanılmayan tam aylar iade edilir; iade tutarı talebinizin yanıtında bildirilir." |
| Güven satırı | "Fiyatlara KDV dahildir · Kurulum ücreti yok · Yıllık ödemede kullanılmayan aylar iade edilir" |

İade kuralı Kullanım Koşulları'nda yazılı değildir; metin hukukçu incelemesine girerken bu kural
da eklenmelidir (işletmecinin işi, bu işin kapsamı dışında).

## 9. Geri alma

Her migration başında yalnız `--` satırlarıyla geri alma bloğu yazılır (parite bekçisi `/* */`
içini silmez). Sıra:

1. İşlevler eski gövde ve eski ACL ile geri yüklenir (taban dosya ve satır aralıkları §4.4'te);
   yeni imzalar düşürülür.
2. `plans_abone_select` politikası ve yeni kısıtlar düşürülür; kolon grant'ı geri alınır.
3. Katalog: yeni üç paket **silinmez** (abonelik ve talep tablolarının yabancı anahtar hedefi),
   `is_active = false` yapılır; `starter` adı, yayını ve sırası, `pro` fiyatı ve personel sınırı,
   `enterprise` bayrağı eski değerine döner.
4. Kolonlar en son düşürülür.

Edge Function ve web aynı anda geri alınmalıdır (`admin_update_plan` sözleşmesi iki tarafta da
değişiyor).

## 10. Riskler

- `admin_update_plan` imza değişikliği üç pgTAP dosyasına, Edge Function'a ve parite bekçisine
  dokunur; hepsi aynı koşuda güncellenmezse kapı kırmızı kalır.
- Aynı koşuda güncellenmesi gereken çiftler: migration ↔ etkilenen pgTAP dosyaları; sözlük
  anahtarları ↔ yardım konusu; onboarding metni ↔ `temel-akis.spec.ts`.
- Hukuki metin değişikliği yalnız süreyi günceller; metin hukukçu incelemesi beklemeye devam eder.
- Fiyatlar rakip sayfalarının 2026-10-05 hâline dayanır; liste yılda en az bir kez gözden
  geçirilmelidir.
- Deneme sınırı 30 öğrenci olduğu için büyük okullara "Size uygun" önerisi denemede eksik kalır;
  sayfa bunu yazıyla telafi eder (V-4).
