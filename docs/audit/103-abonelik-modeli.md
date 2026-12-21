# Rapor 103 — G103: Abonelik modeli, fiyat listesi ve abonelik sayfası

Tarih: 2026-10-04 / 2026-10-05 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Spec `docs/superpowers/specs/2026-10-05-g103-abonelik-modeli-design.md` (`94a71ad4`, Sürüm 3) · Plan `docs/superpowers/plans/2026-10-05-g103-abonelik-modeli.md` (`5c5db9c6`; onay kaydı `c9249e22`; koşu sonuç kaydı `b8356d30`).
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, üç koşu (A, B, C) + kapanış sonrası iki süpürme koşusu (D ve D-1 — §8); beşi de ilk denetimde kabul edildi, düzeltme turu ve devir yok. Kod commit'leri: `e9494d25` (A), `e9feed21` (B), `2792b38c` (C), `2f6bc137` (D), `87197948` (D-1).

## 1. Kapsam ve kararlar

Kullanıcı talebi (2026-10-04): "Abonelik süreleri ve modelleri için benzer uygulamaları inceleyerek önerilerini sun ve bu doğrultuda yeni bir düzenleme yapalım. Abonelik sayfasını daha profesyonel ve kullanışlı bir hale getirelim. Abonelik fiyatlarını da aynı amaçla kullanılan uygulamaların ücretlerini araştırarak benzer fiyat aralıklarında yeniden belirleyelim."

Keşif (kod + canlı veritabanında salt-okunur sorgu, 2026-10-04): dört paketin de fiyatı 0 ₺ idi; 3 okul vardı, üçü de denemedeydi (ikisinin süresi dolmuş), ödeme yapan müşteri yoktu — paketler serbestçe yeniden kurulabildi. Şema yalnız aylık fiyat tutuyordu, talepte süre seçilemiyordu, abonelik sayfası paketleri dört sütunlu düz bir tabloyla gösteriyordu.

| No | Soru | Kullanıcı yanıtı (birebir) |
|---|---|---|
| K-G103-1 | Okullardan ücret hangi modele göre alınsın | "Öğrenci kademeli (Önerilen)" |
| K-G103-2 | Fiyat düzeyi pazarın neresinde olsun | "Pazar ortası (Önerilen)" |
| K-G103-3 | Hangi abonelik süreleri sunulsun | "Aylık + Yıllık (Önerilen)" |
| K-G103-4 | Ücretsiz deneme süresi | "30 güne çıkar" |
| K-G103-5 | Ödeme bilgileri okula nasıl ulaşsın | "E-posta ile iletirim (Önerilen)" |
| K-G103-6 | Yıllık ödeyen okul yıl ortasında iptal isterse | "Kalan aylar iade edilir" |
| K-G103-7 | Kapsam dışı iki bulgudan hangileri eklensin | "Deneme şeridinde 'siz' hitabı, Yeni pakette özellik denetimi" |
| K-G103-8 | Tasarım dokümanı onayı | "Onaylıyorum, planı yaz (Önerilen)" |
| Plan onayı | Uygulama planı | "Onayla, Koşu A'yı başlat (Önerilen)" |
| K-G103-9 | Kapanış süpürmesi (Koşu D) başlatılsın mı | "Hepsini gider (Önerilen)" |
| K-G103-10 | Abonelik sayfası metinleri giriş paketinde; ne yapılsın | "Yorum düzeltilsin (Önerilen)" |
| K-G103-11 | Ücretli okulda daha küçük paket "Size uygun" diye vurgulansın mı | "Küçüğü vurgulama (Önerilen)" |
| K-G103-12 | Tüketicisiz `fetchAdminSubscriptionRequests` silinsin mi | "Sil (Önerilen)" |

Onaylanan liste (KDV dahil; yıllık = 10 × aylık, "2 ay bizden"):

| Paket | Kod | Öğrenci | Personel | Aylık | Yıllık | Yapay zekâ isteği / gün |
|---|---|---|---|---|---|---|
| Başlangıç | `baslangic` (yeni) | 25 | sınırsız | 890 ₺ | 8.900 ₺ | 30 |
| Standart | `standart` (yeni) | 50 | sınırsız | 1.590 ₺ | 15.900 ₺ | 50 |
| Gelişmiş | `gelismis` (yeni) | 100 | sınırsız | 2.490 ₺ | 24.900 ₺ | 100 |
| Pro | `pro` (güncellendi) | 150 | sınırsız | 3.490 ₺ | 34.900 ₺ | 100 |
| Kurumsal | `enterprise` | sınırsız | sınırsız | teklif usulü | teklif usulü | 100 |
| Deneme | `trial` (dokunulmadı) | 30 | 5 | 0 | yok | 20 |
| Başlangıç (eski) | `starter` (yayından kalktı) | 50 | 8 | 0 | yok | kapalı |

Bağlayıcı tasarım kararları:

- **Kapasite kademesi, öğrenci başı değil.** Tahsilat havale / EFT ile elle yapılıyor; öğrenci başı model her ay yeniden hesap gerektirirdi ve öğrenci sınırını denetleyen altı işleve dokunurdu. Dört sabit kademe aynı adaleti tek fiyatla verir.
- **Yeni kademeler yeni kodlarla.** `starter` satırı yaklaşık on pgTAP dosyasında "özelliksiz paket" fikstürü; satır anlamca dokunulmadan yayından kaldırıldı.
- **Fiyat veritabanında, kodda değil.** İlk liste migration ile yüklenir, sonraki değişiklikler `/admin/plans` panelinden yapılır; `teknik-mimari.md` fiyat tutmaz.
- **Dönem iki tabloda yaşar** (`subscriptions.billing_period`, `subscription_requests.billing_period`); anlam kuralları spec §4.3 ve `teknik-mimari.md` §6.2 tablosunda.
- **Görünürlük kusuru kapatıldı.** Abonesi olan paket yayından kaldırılınca okul "aboneliğiniz bitti" ekranına düşüyordu (yerel veritabanında, geri alınan işlemde ölçüldü: kurucunun `plans` satırı 1 → 0). Yeni politika `plans_abone_select` okula kendi paket satırını her durumda okutur.

## 2. Araştırma

İş akışı `wf_c7945a80-7f0` (iki araştırmacı + denetçi; 6 ajan çağrısı, 2,55 M token). 76 ürün tarandı; 192 fiyat ve süre iddiası kaynağından yeniden okundu: 165 doğrulandı, 18 düzeltildi, 9'u doğrulanamadığı ya da çelişkili çıktığı için kullanılmadı. Kur: TCMB 02.10.2026 döviz alış (USD 48,97 · EUR 55,08).

Türkiye'de fiyatını açık yazan doğrudan rakipler:

| Ürün | Model | 50 öğrenci, aylık | 50 öğrenci, yıllık | Deneme | Kaynak |
|---|---|---|---|---|---|
| Anaokulu Kreş Cepte | Öğrenci başı 40 ₺/ay; 3 / 6 / 10 aylık peşinde 37 / 34 / 30 ₺; 10 aylıkta +2 ay hediye | 2.000 ₺ | 15.000 ₺ | 15 gün | https://anaokulu-kres-cepte.com/abonelik-paketleri/ |
| Mini Kreş | Öğrenci başı; Mini (10–40) 26 / 23 ₺, Pro (40+) 40 / 35 ₺ (aylık / yıllık) | 2.000 ₺ | ≈ 21.000 ₺ | 14 gün | https://minikres.com/fiyatlandirma |
| Kreş Takibi | Öğrenci başı 25 ₺/ay; 10 aylık peşinde 20 ₺ | 1.250 ₺ | 10.000 ₺ | 15 gün | https://krestakibi.com/fiyatlar |
| Kreş Cepte | Kurum başı sabit 1.999,99 ₺/ay, 19.999,99 ₺/yıl ("2 ay bedava") | 2.000 ₺ | 20.000 ₺ | 7 gün | https://krescepte.com/ |
| KreşimCepte | Öğrenci başı 50 ₺/ay, 500 ₺/yıl (KDV belirtilmemiş) | 2.500 ₺ | 25.000 ₺ | belirtilmemiş | https://kresimcepte.com/ |
| K12NET | Yıllık 15.000 ₺ (50 öğrenciye kadar) + ek öğrenci başı 100 ₺/yıl | yok | 15.000 ₺ | belirtilmemiş | https://k12.net.tr/fiyatlar/ |

En büyük yerli oyuncu Ekid+ (kendi beyanı 1000+ kurum) fiyat yayımlamıyor (https://www.ekidplus.com/llms-full.txt). Karşılaştırma için bakılan genel okul / kurs yazılımları: DersDers 2.400 ₺/ay (https://dersders.tr/), Eduthon 2.100 ₺/ay (https://eduthon.com.tr/prices), Lumo 3.299 ₺/ay (https://lumosoft.net/fiyatlar).

| Okul büyüklüğü | Rakip ortancası, aylık | Rakip ortancası, yıllık | Bizim aylık | Bizim yıllık |
|---|---|---|---|---|
| 25 öğrenci | 1.000 ₺ | 10.000 ₺ | 890 ₺ | 8.900 ₺ |
| 50 öğrenci | 2.000 ₺ | 17.500 ₺ | 1.590 ₺ | 15.900 ₺ |
| 100 öğrenci | 3.250 ₺ | 25.000 ₺ | 2.490 ₺ | 24.900 ₺ |
| 150 öğrenci | 4.875 ₺ | 37.500 ₺ | 3.490 ₺ | 34.900 ₺ |

25 öğrenci satırı aynı altı üründen Fable tarafından hesaplandı; diğer üçü denetçinin sentezinden.

Tasarımı belirleyen bulgular:

- **Model:** açık fiyatlı dokuz yerli abonelikten altısı öğrenci başı, biri kurum sabit, biri kapasite kademesi, biri taban + ek öğrenci. Öğrenci eşiği olarak 50 ve 100 yaygın.
- **Süre:** aylık + yıllık birlikte sunmak baskın düzen. Yıllık indirim veren on yerli üründen altısı "10 öde 12 kullan / 2 ay hediye" kalıbını kullanıyor; indirim ortancası %16,7. Üç–altı aylık ara dönem dokuz üründen ikisinde; "eğitim yılı lisansı" adıyla satan ürün yok.
- **Deneme:** Türkiye ortancası 14 gün, yurt dışı ortancası 30 gün; kart istenmiyor.
- **Okul büyüklüğü:** MEB 2024/25 — 8.643 özel okul öncesi kurum, 327.735 öğrenci, ortalama 37,9 (https://sgb.meb.gov.tr/istatistik_k/31.pdf). 50 öğrencili okulda yazılım ücreti aidat gelirinin yaklaşık binde 2–6'sı.
- **Yurt dışı:** fiyat duyarlı pazarlarda 50 öğrenci ortancası ≈ 3.280 ₺/ay (ör. Kinderpedia https://www.kinderpedia.co/en/pricing, Kidplace https://kidplace.pl/cennik/), ABD / Batı Avrupa'da ≈ 4.775 ₺/ay (ör. Famly https://www.famly.co/pricing). Yerli ortanca bunun yaklaşık %42'si; TL fiyatı yerli pazara göre kondu.

Verinin sınırları: örneklem küçük (aralıklara 5–6 ürün girdi; 24 yerli okul öncesi ürünün 12'si fiyat gizliyor), KDV tabanı karışık, sayfaların çoğu tarihsiz. 2026-27 okul ücreti artış tavanı %30,74–43,92 olduğundan rakip fiyatları kısa sürede değişebilir; liste yılda en az bir kez gözden geçirilmeli. Ham veri (46 ürünlük tablo, kaynak adresleriyle): oturum kaydı `subagents/workflows/wf_c7945a80-7f0/journal.jsonl`.

## 3. Mimari (özet)

- **Veri (Koşu A):** `20261005100000_g103_abonelik_sema.sql` — `plans.price_yearly` / `sort_order` / `price_on_request`; `subscriptions.billing_period` ve `subscription_requests.billing_period` (`monthly` / `yearly`; deneme satırı ve iptal talebi dönem taşımaz; `subscriptions` için kolon grant'ı); politika `plans_abone_select` (yalnız `authenticated`); katalog verisi. `20261005110000_g103_abonelik_rpc.sql` — on işlev: deneme 30 gün (`create_organization_with_setup`, `admin_create_organization`); `create_subscription_request`, `admin_change_plan`, `admin_extend_subscription` varsayılanlı `p_billing_period` ile; `admin_update_plan(p jsonb)`; `admin_create_plan` üç yeni anahtar + özellik anahtarı denetimi; `admin_search_subscription_requests` dönüşünde dönem ve mevcut bitiş; `admin_dashboard_stats` MRR (yıllık / 12, teklif usulü 0); `admin_get_organization` geçmişte dönem. İmzası değişen beş işlev `drop` + `create`; on işlevde üçlü revoke; yeni `admin_*` işlevi yok (G91 sayımı 46). pgTAP: yeni `138_g103_abonelik_modeli.sql` (61 iddia) + sekiz dosya güncellendi.
- **Edge Function (Koşu A):** `platform-admin` — `extend`, `change_plan`, `update_plan` yeni alanları doğrular ve iletir; `get_org` geçmişe dönemi ekler. `@shared/abonelik` dönem sabiti, tipi ve etiket eşlemesi (ekranda veritabanı değeri yazılmaz).
- **Deneme 30 gün (Koşu A):** giriş ve kayıt metinleri, Kullanım Koşulları `v0.3-2026-10` (yalnız süre cümlesi; mevcut kullanıcılar yeniden onaya zorlanmaz), seed ve e2e sabiti.
- **Okul sayfası (Koşu B):** `/settings/abonelik/plan` yeniden kuruldu — durum kartı (`abonelik-ozeti`), fiyat merdiveni (`fiyat-merdiveni`; tablo değil satır listesi, "Size uygun" satırı), paket içeriği, ödeme adımları, talepler, deneme hatırlatmaları, sık sorulan sorular. Talep diyaloğu beş girişten dolu açılır; okul yalnız dönemi ve notu seçer. Saf karar mantığı `paket-mantik.ts` içinde birim testli. Yeni `components/ui` bileşeni açılmadı; `plan-comparison.tsx` ve iki testi kalktı.
- **Platform paneli (Koşu B):** paketlerde yıllık fiyat, sıra, teklif usulü ve ad düzenleme; süre uzat / paket değiştir / okul aç diyaloglarında "Dönem" (seçilince bitiş tarihi kendiliğinden dolar; `donem-tarih.ts` İstanbul günü ve ay sonu kıstırma); talepler tablosunda dönem; "Uygula" diyaloğu paket + dönem + tarih dolu açılır; pano MRR dipnotu.
- **Metinler, belge, e2e (Koşu C):** yedi "Pro pakette" metni paket adsız oldu, Yardım Merkezi paket rozeti kalktı; `teknik-mimari.md` §6.1, §6.2, §7.1, §11.1, §11.2, §19; yeni `apps/web/e2e/abonelik.spec.ts` (kurucu paket seçer → platform uygular → okul "Standart · Yıllık · Aktif" görür).

## 4. Koşular

| Aşama | Workflow | Sonuç | Commit | Not |
|---|---|---|---|---|
| Araştırma | `wf_c7945a80-7f0` | 6 ajan, 2,55 M token | — | 76 ürün; 192 iddiadan 165'i doğrulandı |
| Tasarım doğrulaması | `wf_04eb3971-add` | 3 ajan, 1,64 M token | `94a71ad4` | 63 bulgu, 62'si tasarıma işlendi |
| Plan doğrulaması | `wf_9ac39aeb-836` | 2 ajan, 1,15 M token | `5c5db9c6` | 37 bulgu (8 yüksek, 14 orta, 15 düşük), hepsi plana işlendi |
| A — veri, sunucu, deneme 30 gün | `wf_e1abe325-241` | kabul (tur 0); 1,56 M token | `e9494d25` | 24 dosya |
| B — okul sayfası ve platform paneli | `wf_7a86f478-c47` | kabul (tur 0); 2,32 M token | `e9feed21` | 47 dosya; Fable görsel doğrulaması |
| C — metinler, belge, e2e | `wf_b8fa6158-24f` | kabul (tur 0); 1,59 M token | `2792b38c` | 11 dosya; 30. e2e spec'i |
| D — kapanış süpürmesi (§8) | `wf_27731196-e9f` | kabul (tur 0); 1,48 M token | `2f6bc137` | 25 dosya; Fable görsel doğrulaması |
| D-1 — kalan üç düşük kalem (§8) | `wf_328fdf05-e6d` | kabul (tur 0); 0,75 M token | `87197948` | 4 dosya; davranış değişmedi |

Devirler: yok (beş koşuda da `kartDisiYonlendirilen` boş).

Fable bulguları (denetçinin Fable'a yazdıkları):

- **Koşu B, orta — plan varsayımı yanlış.** Plan ve tasarım "`SUBSCRIPTION_EKRAN_METIN` tembel yüklenir" diyordu. Ölçüm: `subscription/messages.ts` tek modül olarak giriş paketindedir (derleyici bir modülü parçalara bölmez); ekran metinleri giriş betiğinde ≈ 2,44 KB gzip tutar, bu işin net katkısı ≈ 1,5 KB. Varsayım G103'ten önce de yanlıştı. Bütçe yeterli olduğu için kabul ölçütü ihlal edilmedi; metinlerin ayrı modüle taşınması kullanıcı kararıdır (§7).
- **Koşu C, düşük — kart etiketi hatası (Fable).** Kart "`:6665` (§11.1 #20)" dedi; satır gerçekte §11.2 "#### 20 · Abonelik" maddesidir ve planın Yasaklar — C bölge listesinde yoktu. Sonnet-B üç satırlık anlatımı kartın açık isteğiyle güncelledi; içerik koda uyuyor. Fable kabul etti; plandaki bölge listesinin dışına çıkan tek değişiklik budur.
- **Koşu C, düşük — §19 satırındaki paket boyutu** Koşu B ölçümüydü (245,62 KB); kapanışta 245,60 KB olarak düzeltildi.
- **Koşu C, düşük — yasak yüzünden dokunulmayan iki bayat anlatım:** `teknik-mimari.md` §7.2t satırı eski `admin_update_plan` imzasını anlatıyor; §7.1 `plans` bloğunda G60b'nin `ai_daily_limit` kolonu yok (§7).

Denetçinin kabul ettiği plan dışı küçük sapmalar (Koşu B): `paket-mantik.denemedeMi` (paket `trial` ya da durum `trialing`); `platform-admin/components/donem-select.tsx` (üç diyaloğun ortak dönem seçimi); `talep.alanlar.tur` ve `talep.alanlar.hedefPaket` anahtarlarının silinmesi (tüketicisi kalmadı); talepler yüklenirken düğmelerin kapanmaması (sunucu `zaten_var` ile korur).

## 5. Kapılar (kapanış)

Fable kapıları (2026-10-05, kod HEAD `87197948` — Koşu D-1 sonrası; yerel Supabase 2.116.0):

| Kapı | Sonuç |
|---|---|
| `tsc --noEmit` | 0 |
| `npm run lint` (web + shared) | 0 |
| `npm run build` | 0 |
| `npm run check:bundle` | 245,66 KB ≤ 260 KB (Koşu A sonrası 243,31 KB; Koşu C sonrası 245,60 KB) |
| Tam vitest | 484 dosya / 8880 test yeşil (Koşu C sonrası 8859, Koşu D sonrası 8879) |
| `deno check` (`platform-admin`, `help-center`, `trial-emails`) | 0 |
| `node .claude/araclar/tablo-tara.js teknik-mimari.md` | risk sayaçları 0 |
| `db reset` → `test db` (pgTAP; Opus kapısı) | 143 dosya / 6902 test PASS |
| Tüm e2e (30 spec; Opus kapısı) | 51 / 51 yeşil; `abonelik.spec` ardışık iki koşu ve üç tekrar yeşil |

Fable görsel doğrulaması (Koşu B commit'i, gerçek tarayıcı, yerel yığın): okul sayfası altı durumda (deneme, bekleyen talep, ücretli + yıllık, öğrenci sınırı dolu, süresi dolmuş, satışta olmayan paket), iki temada ve 375 / 768 / 1280 px genişlikte; platformda paketler, paket düzenleme, talepler, "Uygula" diyaloğu ve pano. Yatay taşma, konsol hatası ve başarısız istek yok. Talep gönder → platformda "Uygula" → okulda "Standart · Yıllık · Aktif" akışı uçtan uca çalıştı (abonelik satırı `standart`, `active`, `yearly`, bitiş İstanbul gün sonu). Görsel doğrulama bir tasarım boşluğu buldu (§7 madde 3).

## 6. Dersler

- **"Tembel yüklenir" iddiası ölçülmeden yazılmaz.** Giriş tarafından içe aktarılan bir modül tümüyle giriş paketine girer; ayrı `export` ayırmak yetmez. Ölçüm: `npm run build` sonrası giriş betiğinde ayırt edici bir metni aramak.
- **Kartta satır numarasıyla birlikte verilen bölüm etiketi de ölçülür.** `:6665` için "§11.1" yazıldı, satır §11.2'deydi; satırın üstündeki en yakın başlık okunmadan etiket yazılmaz.
- **Durum tablosu her görsel öğeyi kapsamalı.** Tasarım "süresi dolmuş" için kutuyu ve eylemleri tanımladı, rozeti tanımlamadı; birim testleri ve denetim bunu yakalayamadı, gerçek tarayıcıdaki bakış yakaladı. Tabloya rozet, metin, kutu ve düğme ayrı sütun olarak yazılmalı.
- **Koşu sürerken depoya hiçbir dosya yazılmaz.** Denetçi `git status` çıktısında yalnız kapsam dosyalarını bekler; plan notu, rapor taslağı ve hafıza ya koşudan önce commit edilir ya da depo dışında tutulur.
- **Kart biçimi işe yaradı:** onay notu + plan satır aralığı + özet + ölçülmüş çapraz bağımlılık listesi + paralel `tsc` kuralı ile üç koşu da tur 0 kabul aldı.
- **Yerel görsel doğrulama:** platform girişi için bir seed hesabına TOTP faktörü kurulup bayrak `psql` ile verilebilir; ikinci faktör AAL2 ister, yeniden koşmadan önce faktör silinir. Paket değiştirme ikinci bir abonelik satırı açar; durum kuran `update` yalnız açık satırı hedeflemeli ya da `db reset` kullanılmalı.

## 7. Açık kalemler ve 🔒 kullanıcı adımları

İlk kapanıştaki açık bulgular (kapanış süpürmesi adayıydı). **Durum, Koşu D sonrası:** 1, 3, 4, 5, 8 ve 9 giderildi; 2 — yorumlar düzeltildi, metinler taşınmadı (K-G103-10); 6 — `teknik-mimari.md` §11.2 başlığı dışında giderildi (e-posta şablonundaki not Koşu D-1'de); 7 — istemci işlevi silindi (K-G103-12), sunucu tarafı duruyor; ürün gözlemi — kural K-G103-11 ile değişti. Bugün açık kalanlar §8'in sonundadır.

1. `supabase/migrations/20261005110000_g103_abonelik_rpc.sql` geri alma yorumu: `admin_create_plan` taban aralığı `create function` ile başlar ve 1. adımda düşürülmez; "`create or replace function` olarak uygulanır" notu eksik (Koşu A, düşük; ileri migration'ı etkilemez).
2. `apps/web/src/features/subscription/messages.ts` `:36-44`, `:58` ve `:301-305` yorumları "giriş paketine girmez" diyor; ölçümle yanlış. Karar: yorumlar düzeltilir ya da ekran metinleri ayrı bir modüle taşınır (≈ 2,4 KB gzip kazanç).
3. Süresi dolmuş ücretli abonelikte durum rozeti "Aktif" kalıyor, altında "Süresi doldu" yazıyor: hiçbir iş `subscriptions.status` değerini süre dolunca değiştirmez. Öneri: süre dolmuşsa rozet de "Süresi doldu" (tehlike tonu) olsun (`abonelik-ozeti.tsx`).
4. `platform-admin/components/okul-ac-dialog.tsx` dönem bitişini ham tarih olarak gönderiyor; abonelik seçilen günün İstanbul 03:00'ünde bitiyor (G70'ten beri; diğer diyaloglar gün sonunu gönderir).
5. Paket değiştir diyaloğunda talebin hedef paketi sonradan yayından kalktıysa seçim boş görünür ama "Kaydet" açık kalır (sunucu reddeder).
6. Bu işin bayatlattığı yorumlar ve anlatımlar: `supabase/tests/database/110_g60b_operator_araclari.sql:3`, `88_g36_talep_merkezi.sql` bölüm numaraları, `apps/web/tests/features/dashboard/kampus-kirilimi.test.tsx:4`, `supabase/functions/trial-emails/sablon.ts:34`, `fees` / `lottery` / `assistant` sözlüklerindeki "starter" yorumları, `teknik-mimari.md` §7.2t (eski imza), §7.1 (`ai_daily_limit` eksik) ve §11.2 #20 başlığındaki eski rota.
7. `platform-admin/api/requests.ts` `fetchAdminSubscriptionRequests` tüketicisiz ölü kod (silme kullanıcı onayı ister).
8. Pano şeridi "Aboneliğiniz {tarih}'te sona eriyor": tarihten sonra kesme işaretli ek her tarihte doğru okunmaz (G103 öncesi metin).
9. `apps/web/e2e/global-setup.ts` ısınma listesinde `platform-admin` yok; edge yeniden başlatıldıktan sonraki ilk paket değiştirme çağrısı soğuk kalabilir (yeni spec 30 sn pay bırakıyor).

Ürün gözlemi (karar kullanıcıda): "Size uygun" kuralı kayıtlı öğrenci sayısını karşılayan en küçük paketi vurgular; ücretli bir okulun öğrenci sayısı daha küçük pakete sığıyorsa sayfa o küçük paketi öne çıkarır (ör. Standart'taki 3 öğrencili okula Başlangıç).

Bilinçli olarak kapsam dışı bırakılanlar (tasarım §7, kullanıcı onaylı): çevrim içi ödeme (iyzico, v1.3), herkese açık fiyat sayfası, ödeme / fatura geçmişi defteri, dışa aktarmalarda dönem kolonu, deneme paketi sınırlarının büyütülmesi, satış anındaki fiyatın talepte saklanması (MRR güncel katalog fiyatını kullanır).

🔒 Kullanıcı adımları:

- **Yayın kararı.** Push ve deploy yapılmadı. Yayında sıra migration → Edge Function → web; aradaki kısa pencerede yalnız platformdaki "paket düzenle" hata verir. Yayınla birlikte fiyat listesi okul sayfasında görünür; yayından sonra `/admin/plans` ekranında beş paketin fiyatı kontrol edilir.
- **Ödeme bilgisi e-postası.** Okul talep gönderince ödeme bilgisini (banka, IBAN, tutar, açıklama) işletmeci kendi e-posta şablonuyla iletir; ürün bu e-postayı göndermez.
- **İade kuralı.** "Yıllık ödemede kullanılmayan tam aylar iade edilir" sayfada yazıyor, Kullanım Koşulları'nda yazmıyor; hukukçu incelemesinde eklenmeli.
- **Canlıdaki deneme okulları.** Mevcut denemeler kendiliğinden 30 güne uzamaz; istenirse `/admin/organizations` ekranından "Süre uzat" ile uzatılır.
- **"Başlangıç (eski)" paketi.** Canlıda abonesi yok; istenirse yayından sonra `/admin/plans` ekranından silinebilir (isteğe bağlı).
- **Oturumlu canlı duman** (yayından sonra, kurucu + platform yöneticisi): abonelik sayfası (deneme kartı, merdiven, "Size uygun"), "Standart · Yıllık" talebi, platformda "Uygula" ve "Sonuçlandır", okulda "Aktif" görünümü, Yardım Merkezi'nde "Abonelik planını görüntüleme" konusu, 375 px genişlik.
- **Fiyat listesi** yılda en az bir kez rakip sayfalarıyla karşılaştırılır.

## 8. Kapanış sonrası — Koşu D (2026-10-05)

Kullanıcı, §7'deki açık bulgular için dört karar verdi (K-G103-9…12; yanıtlar §1 tablosunda birebir). Tasarım dokümanı Sürüm 4'e çıktı (durum × görsel öğe tablosu, "Size uygun" kuralına ücretli okul istisnası; commit `1d984121`), plan §7 yazıldı ve tek koşu açıldı: `wf_27731196-e9f`, kabul (tur 0), devir yok, 25 dosya, commit `2f6bc137`.

| Madde | Değişiklik |
|---|---|
| D1 — durum rozeti | Bitişi geçmiş `active` / `trialing` abonelikte rozet "Süresi doldu" (tehlike tonu); süre satırı yalnız "Bitiş {tarih}". `past_due` ve `cancelled` kendi etiketini taşımaya devam eder. |
| D2 — "Size uygun" (K-G103-11) | `onerilenPaket(planlar, ogrenciSayisi, mevcutKod?)`: yayındaki ücretli paketteki okulda mevcut paketten küçük paket vurgulanmaz; vurgu mevcut pakete geçer. Öğrenci sayısı mevcut sınırı aşıyorsa bir büyük paket vurgulanır. Deneme okulunda ve paketi satıştan kalkmış okulda kural aynı. |
| D3 — metin ve yorumlar | Pano şeridi "Aboneliğiniz {tarih} tarihinde sona eriyor."; `subscription/messages.ts` yorumları ölçülen gerçeğe göre (metinler taşınmadı — K-G103-10); rpc migration'ının geri alma notu; iki pgTAP dosyasının yorumları; tarayıcı testi ısınma listesine `platform-admin`. |
| D4 — okul aç | Ücretli pakette dönem bitişi İstanbul gün sonu olarak gider (önceden seçilen günün 03:00'ü). Yan etkisi: bugünün tarihi artık geçerli bir bitiştir. |
| D5 — paket değiştir | Seçili paket yayındaki listede değilse uyarı gösterilir ve "Kaydet" kapalıdır. |
| D6 — ölü kod (K-G103-12) | İstemci işlevi `fetchAdminSubscriptionRequests` silindi. |
| D7 — yorumlar ve belge | Üç sözlük dosyasındaki "starter" yorumları; `teknik-mimari.md` §6.2, §7.1 (`ai_daily_limit`), §7.2t notu, §11.1 #20 ve #23d. |

Kapılar (kod HEAD `2f6bc137`): §5 tablosundaki değerler bu koşudan sonrasına aittir. Fable görsel doğrulaması (gerçek tarayıcı, yerel yığın): süresi dolmuş `active` ve `trialing` abonelikte rozet ve süre satırı (açık tema 1280 px, koyu tema 375 px); `past_due` + süresi dolmuş durumda değişmeyen görünüm; Standart'taki 3 öğrencili okulda vurgu Standart satırında, deneme okulunda Başlangıç satırında; talebin hedef paketi yayından kaldırıldığında "Uygula" diyaloğunda uyarı + kapalı "Kaydet", listeden paket seçilince uyarının kalkması. Yatay taşma yok.

Fable bulguları (dördü de düşük; denetçinin Fable'a yazdıkları):

- **Plan kusuru — e-posta şablonu yorumu.** Plan "`trial-emails/sablon.ts:33-35` yorumu" dedi; o satırlar TS yorumu değil, dışa aktarılan şablon dizgesinin içindeki HTML yorumudur ve `emails/deneme-bitis.html` ile birebir eşlik testine bağlıdır. Yasak gereği dokunulmadı; dosya başına açıklayıcı not eklendi. Yorum gönderimden önce çıkarıldığı için alıcı görmez.
- **Plan çelişkisi — `abonelik.spec.ts` başlık yorumu.** D3 ısınma listesini değiştirdi, e2e yasağı ise spec'teki "ısınma listesinde yoktur" cümlesinin düzeltilmesini engelledi; cümle bayat kaldı (davranışı etkilemez).
- **`teknik-mimari.md` §7.4** "eski talep listesi yolu hâlâ kullanılır" diyordu; kapanışta Fable tarafından düzeltildi (istemci tüketicisi kalmadı; sunucu tarafı duruyor).
- **Plan §D7(b) kaynak hatası.** `ai_daily_limit` kolonu G60b ile değil `20260805100000_ai_daily_limit.sql` ile gelmişti; teslimat doğru kaynağı yazdı, plan metni kapanışta düzeltildi.

Ders: kart "yalnız yorum" dediği satırın gerçekten yorum olduğunu ölçmeli (şablon dizgesi içindeki HTML yorumu koddur ve eşlik testine bağlı olabilir); bir maddeyi değiştiren kart, o maddeyi anan diğer dosyaları da kapsamına almalı ya da yasağından çıkarmalı.

Koşu D'den sonra açık kalan üç düşük kalem kullanıcının onayıyla ("Evet, mini koşu aç (Önerilen)") **Koşu D-1**'de kapandı — `wf_328fdf05-e6d`, kabul (tur 0), devir yok, dört dosya, commit `87197948`; davranış değişmedi:

- `apps/web/tests/routes/settings-subscription.test.tsx`: yeni test — `past_due` ve aynı gün süresi dolmuş abonelikte süre satırı "Bitiş {tarih} · Süresi doldu" yazar, "Bugün bitiyor" yazmaz. D1'den sonra mevcut "5 saat önce dolmuş" testi bu önceliği korumuyordu; mutasyon kanıtı: öncelik ters çevrilince yalnız yeni test düştü (1 başarısız / 61 geçti), geri alınınca 62 yeşil.
- `emails/deneme-bitis.html` + `supabase/functions/trial-emails/sablon.ts`: şablonun başındaki HTML notunda eski şerit metni ve eski sayfa adresi güncellendi (iki dosya birebir; eşlik testi yeşil; not gönderimden önce çıkarıldığı için e-posta aynı).
- `apps/web/e2e/abonelik.spec.ts`: "ısınma listesinde yoktur" yorumu düzeltildi; bekleme süreleri aynı.

Fable bulgusu (D-1, düşük): kabul ölçütündeki `grep -c "Deneme süren "` sayımı tabanda da 0 dönüyordu (eski metinde sözcük satır sonundaydı), yani değişikliği ayırt etmiyordu; denetçi ayırt edici sayımları kendisi koştu ve hepsi geçti. Ders: grep ölçütü yazılmadan önce tabanda "kırmızı" döndüğü ölçülür.

Bugün açık kalanlar (davranışı etkilemez):

1. Sunucu tarafında tüketicisiz kalanlar: Edge Function `platform-admin`'in `list_requests` dalı ve `admin_list_subscription_requests` RPC'si (kaldırma ayrı karar; migration ve pgTAP değişikliği gerektirir).
2. `teknik-mimari.md` §11.2 başlıkları G55'ten beri eski sayfa adreslerini taşıyor (ör. "20 · Abonelik" başlığı).
3. Bilgi (G103 öncesi davranış): `past_due` durumundaki okulda üst çubuk sayaç RPC'si `get_pending_counts` `abonelik_yok` döner (kapısı yalnız `active` / `trialing` kabul eder); görsel doğrulamada konsolda 400 olarak görüldü.
