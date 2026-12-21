# Rapor 97 — G97: G96 devirleri (düşük bulgular, kapsam dışı bulgular, katalog dışı sorular)

Tarih: 2026-09-29 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Plan `docs/superpowers/plans/2026-09-29-g97-g96-devirleri.md` · Önceki: rapor 96.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, sekiz koşu (§3). Son kod commit'i `f1ef12d8`.

## 1. Kapsam ve kararlar

Kullanıcı talebi (2026-09-29): "Düzeltilmeyen dokuz düşük bulguyu ve kapsam dışı bulguların hepsini çözelim".

| Soru | Kullanıcı yanıtı |
|---|---|
| Sekme çubuğunda kaydırma çubuğu | "Dokunmatikte gizle" |
| Okul metninde Sentry cümlesi | "Şimdi düzelt" |
| Plan onayı (iki metin anahtarının silinmesi ve demo faturaları dahil) | "Onayla, başlat" |
| Yanıt metninde açılı ayraç kusuru | "Düzelt + anahtar sözcük ekle" |
| İki sözcüklük özet | "Evet, katalog özetiyle tamamla" |
| Katalog dışı sorularda ilgisiz adım | "Yeni yönerge + iki güvenlik kuralı" |

## 2. Rapor 96 bulgularının sonucu

| No | Bulgu | Sonuç | Koşu |
|---|---|---|---|
| 1 | Belirteç yeniden üretiminde en kötü bekleme ≈ 50 sn | İki üretim toplam 25 sn'yi paylaşır; kalan süre 1 sn'nin altındaysa ikinci üretim denenmez | A, A-2 |
| 2 | `model-mantik.ts` yorumlarında bölünmüş sabit adları | Düzeltildi; test dosyasındaki eş kusur da | A, A-2 |
| 3 | Yardım konuları (takvim, günlük akış, 12 ayar konusu) | Boş takvimde "Etkinlik Ekle"; yöneticinin bülten yazabildiği; ayar adımları ikiye bölündü | A |
| 4 | `platformTavani` gevşek; kimlik kırpılmıyor; zayıf sıralama testi | Yalnız rakam; kimlik kırpılır ve köşeli ayraç soyulur; iki yeni sıralama testi | A |
| 5 | Veri isteyen soruda ekran düğmesi çıkmıyor | Ekran adı geri dönüşü; canlıda 5/5 | A, A-3, A-4, A-5 |
| 6 | Kullanılmayan `AI_METIN.baslik` ve `aciklama` | Silindi | B |
| 7 | pgTAP 135 fikstürü eski fonksiyona bağlı | Doğrudan ekleme | B |
| 8 | `takvimdenSec` yön hatası; `toPass()` zaman aşımı | Eşit ayda gezinmeden açık hata; 10 sn | B, C, C-3 |
| 9 | Telefonda sekme çubuğunda kaydırma çubuğu | Dokunmatik cihazda gizli; fareli cihazda ince çubuk | B |
| 10 | Demo faturası gecikmiş ama vadesi gelecekte | Eylül gecikmiş, Ekim ödendi, Kasım bekliyor | B |
| 11 | G95 push CI sonucu doğrulanmamıştı | Doğrulandı: `ci` `36447518724` ve `saas-e2e` `36450962616` success (`ca745112`) | — |
| 12 | Okul metninde "Sentry aktif değildir" | Sentry etkin olarak yazıldı; Netgsm etkin değil kaldı | C |

Bu işte ortaya çıkan ve aynı işte kapatılan üç ek bulgu: özet metninde açılı ayraç (A-3), iki sözcüklük özet (A-4), katalog dışı sorularda ilgisiz adım (A-5). Üçünü de birim testleri yakalayamazdı; Fable'ın gerçek modelle yaptığı denemede, yanıt metni okunarak bulundu.

## 3. Koşular

| Koşu | Kimlik | Ajan | Sonuç | Commit |
|---|---|---|---|---|
| A — süre bütçesi, geri dönüş, sağlamlık, içerik | `wf_70f089f5-6e5` | 4 (≈ 0,79 M, 24 dk) | kabul tur 0; 3 düşük | `2e01374d` |
| A-2 — A'nın üç düşük bulgusu | `wf_480ffd4a-f5a` | 4 (≈ 0,42 M, 8 dk) | kabul tur 0; süreç notu | `b023a66a` |
| B — ekran, testler, demo verisi | `wf_0467321e-129` | 4 (≈ 0,66 M, 18 dk) | kabul tur 0; 4 düşük | `b68bcd84` |
| C — Sentry cümlesi + üç yorum | `wf_ed8860ef-a60` | 4 (≈ 0,49 M, 10 dk) | kabul tur 0; 2 düşük | `c9b29142` |
| C-3 — tek yorum | `wf_99ef830b-f66` | 3 (≈ 0,25 M, 3 dk) | kabul tur 0; bulgu yok | `0869c0ed` |
| A-3 — açılı ayraç, anahtar sözcükler | `wf_7af987b9-9ce` | 4 (≈ 0,56 M, 10 dk) | kabul tur 0; 4 düşük | `e240c0a2` |
| A-4 — kısa özet + dört düşük bulgu | `wf_15a5c038-6c8` | 4 (≈ 0,52 M, 13 dk) | kabul tur 0; bulgu yok | `f3d110fd` |
| A-5 — katalog dışı sorular | `wf_e5ddedf6-a10` | 3 (≈ 0,44 M, 16 dk) | kabul tur 0; bulgu yok | `f1ef12d8` |

Toplam sekiz koşu, 30 ajan, ≈ 4,1 M token. Yükseltme ve ret yok. Plan commit'leri: `862f050e`, `7d398f8a`, `fc1b9d3f`, `93735aad`, `699d1f05`, `c8682331`.

Plan dışı beş koşu:

| Koşu | Neden |
|---|---|
| A-2, C-3 | Opus'un yeni düşük bulguları (amaç geride bulgu bırakmamaktı) |
| A-3 | Fable canlı denemesi: özet metninde açılı ayraç |
| A-4 | Fable canlı denemesi: iki sözcüklük özet; Opus'un A-3'teki dört düşük bulgusu |
| A-5 | Fable canlı denemesi: katalog dışı sorularda ilgisiz adım |

## 4. Canlı ölçüm (gerçek model)

### 4.1 Aidat hatırlatma (demo faturası düzeldikten sonra)

| Ölçüm | G96 | G97 |
|---|---|---|
| Başarı | 13/15 | 15/15 |
| Taslaktaki gecikme | "0 gün" | "24 gün" |
| Ortalama / en uzun süre | — | 3,7 sn / 15,3 sn |
| Emoji, çözülmemiş belirteç | 0 / 0 | 0 / 0 |

Rapor 96'daki gözlem doğrulandı: sağlayıcı hataları "Gecikme süresi: 0 gün" girdisinde yoğunlaşıyordu; girdi tutarlı hâle gelince hata kalmadı.

### 4.2 Yönerge deneyi (doğrudan sağlayıcı, gerçek `sistemYonergesi` + `konuSec` + `yanitCoz`)

| Yönerge | Katalog dışı doğru (adım ve ekran yok) | Veri sorusu (ekran var) | Nasıl yapılır (ekran var) |
|---|---|---|---|
| G96 kapanışı + G97 geri dönüş kodu | 4/12 | 8/8 | 8/8 |
| Koşu A-4 sonrası | 2/12 | 8/8 | 8/8 |
| Koşu A-5 yönergesi | 40/40 | 8/8 | 8/8 |

Katalog dışı sorularda ilgisiz adım sorunu G96'da da vardı; G96 kapanış denemesinde yalnız bir katalog dışı soru sorulmuş ve doğru çıkmıştı. G97'nin ekran adı geri dönüşü, modelin özetinde andığı ilgili ekranı konuya çevirdiği için sorunu daha görünür yaptı.

### 4.3 Kapanış denemesi (Edge Function üzerinden, `f1ef12d8`)

| Tür | Soru | Doğru | Başarılı yanıt | Şüpheli karakter | Kısa özet |
|---|---|---|---|---|---|
| Katalog dışı | 10 | 10/10 | 10 | 0 | 0 |
| Veri isteyen | 4 | 4/4 | 4 | 0 | 0 |
| Nasıl yapılır | 4 | 4/4 | 4 | 0 | 0 |

Önceki ara denemeler: Koşu A sonrası veri sorusu ×5 düğme 5/5 ama dört özette `<Bugün> ekranı`; Koşu A-3 sonrası 11/11, ayraç 0, bir özet iki sözcük; Koşu A-4 sonrası 13/13, kısa özet 0, katalog dışı soruda ilgisiz adım.

Örnek yanıtlar (kapanış):

| Soru | Yanıt |
|---|---|
| Kurucu: "Yemek menüsünü nereden yüklerim?" | "Yemek menüsü yükleme işlemi için yardım içeriği bulunmamaktadır." (adım ve düğme yok) |
| Veli: "Çocuğum bugün ne yedi?" | "Öğrencinizin günlük beslenme bilgilerine ulaşmak için Günlük Akış ekranını kullanabilirsiniz." |
| Veli: "Aidat borcum ne kadar?" | "Aidat borcu gibi finansal bilgilere doğrudan yanıt veremiyorum, bu bilgiyi Ödemeler ekranı üzerinden kontrol edebilirsiniz." |
| Öğretmen: "Sınıfımda bugün kaç çocuk devamsız?" | "Sınıfınızdaki devamsızlık bilgilerine Yoklama ekranı üzerinden ulaşabilirsiniz." |

## 5. Kapı (Fable, `f1ef12d8` üstünde)

| Kapı | Sonuç |
|---|---|
| build / lint / tsc | 0 |
| paket bütçesi (ilk yükleme, gzip) | 243,27 KB / 260 KB |
| vitest (tam) | 470 dosya / 8 139 |
| deno check (`help-center`, `ai-assistant`) | 0 |
| pgTAP (`db reset` sonrası) | 140 dosya / 6 639 PASS (135: 19 iddia) |
| e2e (`db reset → test db → e2e`, 28 spec dosyası) | 46/46 test; koşulmayan yok |
| Sekme çubuğu görsel kontrolü (390 px) | Dokunmatik bağlam: kaydırma çubuğu yok. Fareli bağlam: ince çubuk var. `/help` ve `/portal/teacher` |

Sekme çubuğu ölçümü: dokunmatik bağlamda `(pointer: coarse)` eşleşir, `scrollbarWidth` `none`, çubuk yüksekliği 42 px; fareli bağlamda `thin`, 52 px. İçerik taşması iki bağlamda aynı (`/help` 12 px, `/portal/teacher` 769 px); dokunmatikte sekmeler parmakla kaydırılır.

## 6. Dersler

1. Yardım asistanının kapanış denemesi en az 10 katalog dışı, 4 veri ve 4 nasıl yapılır sorusu içerir. Tek katalog dışı soru şansa doğru çıkar.
2. Kapanış denemesinde yanıtın METNİ okunur. Durum kodu, düğme sayısı ve süre; açılı ayraç, iki sözcüklük özet ya da ilgisiz adım gibi kusurları göstermez.
3. Model yönergesine `<yer tutucu>` kalıbı yazılmaz. Küçük model kalıbı harfi harfine kopyalar. Biçim sözle anlatılır; çıktı yine de kodda temizlenir.
4. Yönerge değişikliği önce depo dışı deneyle ölçülür: gerçek modüller, doğrudan sağlayıcı, sürüm başına en az 10 deneme. Plan, ölçülen yönergeyi karakter karakter taşır.
5. Modelin serbest metninden ekran ya da adım türeten her kural, modelin "yok" dediği durumu açıkça dışarıda bırakır (içerik yok kuralı).
6. Doğruluğu gereken alan modelden değil katalogdan alınır (rapor 96 dersi 2). Bu iş aynı ilkeyi özete de uyguladı: özet kısaysa ya da seçilen konuyla çelişiyorsa katalog özeti gösterilir.
7. Demo verisinde durum alanı ile tarih alanı birbirini tutmalıdır. "Gecikmiş" işaretli ama gelecek vadeli fatura, arayüzde "0 gün gecikti" ve sağlayıcıda hata olarak geri döndü.
8. Bir altyapı sağlayıcısını açan ya da kapatan iş, okul ve platform hukuki metinlerini aynı işte günceller. Sentry G81'de etkinleşmiş, okul metni "etkin değil" demeye devam etmişti.
9. Amaç "geride düşük bulgu bırakmamak" olan işte Opus her koşuda iki ile dört yorum ya da terim bulgusu yazdı. Karta "üslup tercihi bulgu sayılmaz; yalnız davranışı ya da kullanıcıya görünen metni etkileyen ve olgusal olarak yanlış olan yazılır" ölçütü eklenince (A-4, A-5) bulgu sayısı sıfıra indi.
10. Kırmızı-önce kanıtı, test üretim kodundan önce yazılarak ya da ayrı çalışma kopyasıyla üretilir. Ana çalışma ağacında dosyayı geri alıp yeniden uygulamak kırılgandır (A-2 süreç notu).
11. "Yalnız yorum değişti" ölçütü eklenen satırlarda ölçülür. Silinen satırları da sayan ölçüt, düzeltilmesi istenen eski yorumu ihlal olarak gösterir (C ölçüt metni).
12. Git Bash'te `docker exec … /tmp/…` yolları Windows yoluna çevrilir; `MSYS_NO_PATHCONV=1` öneki gerekir.

## 7. Açık kalemler

- Canlı site, bu commit'ler `dev`'e push edilip `main`'e alınana kadar eski hâlindedir (kullanıcı kararı: push ve PR zamanı). Yerel `dev` `origin/dev`'in 34 commit önündedir (G96 + G97, bu rapor dahil).
- 🔒 Kullanıcı: Gemma 4 dakikalık ve günlük sınırları (aistudio.google.com/rate-limit).
- 🔒 Kullanıcı: hukukçu incelemesi — okul aydınlatma metni v4.0 ve platform metinleri v0.2; Sentry'ye giden teknik hata kaydının kapsamı ve saklama süresi.
- 🔒 Kullanıcı: yayın sonrası dört rolle oturumlu duman. Denenecek sorular: bir normal soru, "Çocuğum bugün ne yedi?", bir katalog dışı soru.
- Yayın sonrası mevcut velilerin aydınlatma onayı "Güncellenmeli" görünür (G96 kullanıcı kararı).

Devredilen bulgu yok. Opus'un son üç koşusu (C-3, A-4, A-5) bulgu yazmadı.

Gözlemler (kusur değil, izlenecek):

| Gözlem | Not |
|---|---|
| Sağlayıcı, belirli girdilerde art arda `500 INTERNAL` dönebiliyor | Yönerge deneyinde bir soruda üç denemenin üçü düştü, sonraki ölçümde düşmedi. Üç denemeli yeniden deneme bunu çoğunlukla karşılıyor; kullanıcı `saglayici_hatasi` görürse soruyu yeniden sorabilir |
| Katalog dışı yanıt yalnız "yardım içeriği bulunmamaktadır" diyor | Yanıt kartındaki "Bu yanıt işinizi çözdü mü? → Hayır" seçeneği role göre destek yolunu gösteriyor |
| İçerik yok kuralı sözcük kalıbına bağlı | Model "yardım içeriği" yerine başka bir ifade kullanırsa kural çalışmaz; o durumda yönerge modelin ekran adı yazmamasını sağlıyor (ölçüm 40/40 + 10/10) |
