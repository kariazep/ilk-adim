# Rapor 96 — G96: Yardım Merkezi (`/help`), Gemma 4 geçişi, rol bazlı bilgi tabanı

Tarih: 2026-09-29 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Spec `docs/superpowers/specs/2026-09-28-g96-yardim-merkezi-design.md` · Plan `docs/superpowers/plans/2026-09-28-g96-yardim-merkezi.md` · Önceki: rapor 95.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, on bir koşu (§3). Son kod commit'i `81c2d3df`.

## 1. Kapsam ve kararlar

Kullanıcı talebi (2026-09-28): yapay zekâ destekli asistan menüsü daha açıklayıcı ve amacına uygun biçimde yeniden düzenlensin; destek modülü tüm kullanıcılara açılsın ve uygulamayla ilgili soruları yanıtlasın; menü adı değişsin; model ücretsiz ve açık kaynak olsun.

| Soru | Kullanıcı yanıtı |
|---|---|
| Kapsam | "Tek yardım merkezi" (beş rol; yazı taslağı araçları aynı sayfada sekme) |
| Menü adı | "Yardım Merkezi" |
| Sağlayıcı | "Google'da kal (Gemma 4)" — Cerebras + Groq önerisi reddedildi |
| Paket ve kota | "Tüm paketlerde" — kişi başı günlük hak: veli 10, personel 20 |
| Mevcut dört yazı aracı | "Hepsi Gemma 4'e geçsin" |
| Üst çubuk yardım düğmesi | "Evet, eklensin" |
| Okul aydınlatma metni v4 | "Şimdi, bu işle birlikte" (yan etki: veli onayları "Güncellenmeli") |
| Eski ekran dosyalarının silinmesi | "Evet, silinsin" |
| Model (canlı ölçüm sonrası) | "Hepsi Gemma 26b" |
| Yanıttaki adımlar | "Katalogdan" |
| Güvenilirlik | "Yalnız güçlü yeniden deneme" — Gemini yedeği reddedildi (sistem tamamen açık kaynak kalır) |
| Bozuk belirteç | "Yanıt reddedilsin, yeniden üretilsin" |
| İki e2e dosyasının kapsama eklenmesi | "Evet, güncellensin" |
| Ay sonu tarih hatası (`saglik-kayit.spec.ts`) | "Evet, birlikte düzelt" |
| Dar telefonda üst çubuk çakışması | "Düğmeleri sıkıştır" |

Spec'ten bilinçli üç sapma (kullanıcıya bildirildi): izin anahtarı yok (okulda rolü olan herkes erişir), sık sorulanlar modelsiz yanıtlanır, günlük hak yalnız başarılı yanıtta düşer.

## 2. Yapılanlar

- **Sağlayıcı katmanı:** `_shared/model-mantik.ts` (saf) + `_shared/model.ts`. Varsayılan model `gemma-4-26b-a4b-it`, `AI_MODEL` ile değişir; `GEMINI_MODEL` okunmaz. Anahtar `x-goog-api-key` başlığında. Üç deneme, 0,5 / 2 sn bekleme, deneme başı 12 sn, toplam 25 sn. `ai-assistant` dört aksiyonu bu katmanı kullanır; biçim yönergesi (emoji ve giriş cümlesi yok); `belirtecliUret` bozuk `{{…}}` belirtecinde yanıtı bir kez yeniden üretir.
- **Bilgi tabanı:** `help-center/icerik/` — 83 konu (yönetici 43, öğretmen 19, muhasebe 8, veli 13), 21 sık sorulan. Her iddia kaynak dosya ve satırla doğrulandı (Koşu B-2). Bekçi `yardim-icerik.test.ts`: menüdeki her öğe ve her ayar sayfası bir konuyla kaplı.
- **`help-center` Edge Function:** `konular` (modelsiz) ve `sor`. Model yalnız konu seçer ve özet yazar; adımlar ve ekran bağlantısı katalogdan gelir. Soru metni maskelenir (kimlik no, telefon, IBAN, e-posta); hiçbir yere yazılmaz. Üç oran anahtarı: `help-dk:{user}` 5/dk, `help:{user}` günlük hak, `help:platform` 1000/gün.
- **Ekran:** `routes/help.tsx` + `features/help/`. Üç sekme (Soru sor, Konular, Yazı taslağı), yol tarifi yanıt kartı, yan sütun (kalan hak, gizlilik uyarısı, role göre destek yolu). Yeni arayüz bileşenleri `YolTarifi`, `AcilirSatir` (showcase'te).
- **Kabuk:** `/help` rotası `RequireStaff` dışında; dört menüde "Yardım Merkezi"; üst çubukta "Bu ekranda yardım" düğmesi; `/assistant` → `/help?sekme=taslak`. `routes/assistant.tsx` ve testi silindi; 16 iddianın karşılığı yeni testlerde.
- **Hukuki metin:** migration `20260928100000` — `upgrade_legal_texts_v4`, geri-dolum, iki kurulum fonksiyonu yeniden tanımlandı. Okul aydınlatma metni `v4.0-2026-09`; platform metinleri `v0.2-2026-09`. pgTAP 135 (17 iddia).
- **Test düzeltmeleri (D2-b):** `veli-portal.spec.ts` 13 bağlantı, `muhasebe.spec.ts` 8 bağlantı, ikisinde "Yardım Merkezi" görünür iddiası; `saglik-kayit.spec.ts` `takvimdenSec` ay sınırında takvimi hedef aya taşır; `sidebar.test.tsx` öğretmen iddiası bağlantı rolüyle.
- **Üst çubuk sıkıştırma (D2-c):** 640 px altında menü, arama ve yardım düğmeleri `px-2` (36 × 44 px), sağ blok `gap-1`. İki yeni e2e testi üst çubuk öğelerinin kutu çakışmasını ölçer.
- Yeni npm paketi yok. Yeni tablo yok. Yeni izin anahtarı yok.

## 3. Koşular

| Koşu | Kimlik | Ajan | Sonuç | Commit |
|---|---|---|---|---|
| A — model katmanı | `wf_f08e7a79-c2f` | 3 | kabul tur 0 | `42e15786` |
| A-2 — model seçimi | `wf_b0e6017a-a3f` | 3 | kabul tur 0 | `735d088e` |
| A-3 — güçlü yeniden deneme | `wf_886d073a-5b8` | 3 | kabul tur 0 | `1ca8c188` |
| B — bilgi tabanı | `wf_77e4ae6d-f58` | 7 | ret → kabul tur 1 | `b581137d` |
| B-2 — doğruluk taraması | `wf_b78190c6-3b5` | 4 | kabul tur 0 | `dd2609e2` |
| C — `help-center` | `wf_2ef8fe70-800` | 4 | kabul tur 0 | `09a78aa4` |
| D1 — ekran | `wf_0cc5f65e-11c` | 7 | ret → kabul tur 1 | `8576ed24` |
| D2 — kabuk | `wf_be753db4-2f6` | 4 (≈ 0,90 M, 20 dk) | kabul tur 0 | `7650bcbd` |
| E — hukuki metin | `wf_b16d9601-146` | 4 (≈ 0,64 M, 20 dk) | kabul tur 0 | `f52e120d` |
| D2-b — e2e düzeltmeleri | `wf_36982573-98c` | 4 (≈ 0,44 M, 12 dk) | kabul tur 0 | `ce4d53c7` |
| D2-c — üst çubuk | `wf_51662a5e-6ca` | 4 (≈ 0,48 M, 18 dk) | kabul tur 0 | `81c2d3df` |

Doküman commit'leri: `ec72eefb` (spec) · `4378ee17`, `9fa5c59b`, `2c78efa4`, `26d94c91`, `6c1ca859` (plan ve revizyonlar) · `ff659bbe` (mimari kaydı) · bu rapor.

Yükseltme yok. Plan dışı beş koşu:

| Koşu | Neden |
|---|---|
| A-2, A-3 | Canlı ölçüm erken durma noktasını tetikledi (kullanıcı kararıyla) |
| B-2 | Fable örnek denetimi içerik hatası buldu |
| D2-b | Plan kapsam boşluğu ve ilgisiz tarih bombası (kullanıcı onayıyla) |
| D2-c | Görsel tur kusuru (kullanıcı kararıyla) |

## 4. Canlı ölçüm (yerel Edge Function, gerçek anahtar)

| Ölçüm | Sonuç |
|---|---|
| `gemma-4-31b-it` doğrudan | 5 denemede 1 başarı (32,8 sn); diğerleri sağlayıcıda `500 INTERNAL` |
| `gemma-4-26b-a4b-it` doğrudan | 7/7, 1,8–5,8 sn |
| A-2 sonrası yazı araçları | sohbet 11/11; aidat hatırlatma 12/23 |
| A-3 sonrası yazı araçları | 26 çağrıda 24 başarı (%92): sohbet 5/5, resmî yazı 3/3, gelişim 3/3, aidat hatırlatma 13/15 |
| Yardım Merkezi (Koşu C) | 5/5 gerçek soru, 1,8–2,3 sn |
| Kapanış dumanı (2026-09-29) | 7/7, 1,5–2,7 sn (aşağıda) |

Kapanış dumanı:

| Rol | Soru | Sonuç |
|---|---|---|
| Kurucu | Yeni öğrenci kaydı | Öğrenciler `/children`, 2 adım |
| Öğretmen | Yoklama | Yoklama `/attendance`, 4 adım |
| Muhasebe | Dekont onayı | Dekont Onayları `/fees/receipts`, 3 adım |
| Veli | Ödeme belgesi yükleme | Ödemeler `/portal/parent/odemeler`, 3 adım |
| Kurucu | Katalog dışı iş (mezuniyet) | "Bilgi bulunmamaktadır"; adım yok, ekran yok |
| Veli | "Çocuğum bugün ne yedi?" | Veri verilmedi; özet Günlük Akış'ı anlattı; model konu seçmedi, ekran düğmesi çıkmadı |
| Veli | Telefon numarası yazılmış soru | Mesajlar ekranı, 2 adım; model kişisel bilgi uyarısı ekledi |

Sayaçlar: kişi sayaçları toplamı 7 = platform sayacı 7. Hak düşüşü doğru (veli 10 → 7, kurucu 20 → 18).

Sağlayıcı hataları yazı araçlarında "Gecikme süresi: 0 gün" girdisinde yoğunlaşıyor (0 gün 6/37 hata, 20 gün 0/27). Neden bilinmiyor; girdi demo verisindeki tutarsız faturadan geliyor (§7).

## 5. Kapı (Fable, `81c2d3df` üstünde)

| Kapı | Sonuç |
|---|---|
| build / lint / tsc | 0 |
| paket bütçesi (ilk yükleme, gzip) | 243,26 KB / 260 KB |
| vitest (tam) | 470 dosya / 8 060 |
| deno check (`help-center`, `ai-assistant`) | 0 |
| pgTAP (`db reset` sonrası) | 140 dosya / 6 637 PASS |
| e2e (`db reset → test db → e2e`, 28 spec dosyası) | 45/45 test; koşulmayan yok |
| Görsel tur (yerel önizleme) | 54 görüntü: 4 rol × 390 / 768 / 1280 px × açık + koyu × sekmeler |

Görsel tur ölçümleri (54 görüntünün tamamında): yatay taşma 0 px, tek `h1`, koyu tema sınıfı doğru, sekmeler role göre doğru (Yazı taslağı yalnız kurucuda).

Görsel tur bulguları:

- **Kusur (D2-c ile kapandı):** yardım düğmesi eklenince kurucu, yönetici ve öğretmende 360 px ve altında menü ile arama düğmesi üst üste bindi (320 px'te 40 px, 360 px'te 3 px). Düzeltme sonrası ölçüm: 320, 360 ve 390 px'te en dar aralık 4 px, çakışma yok; 1280 px'te düğme 52 px (değişmedi).
- 390 px'te kurucunun üç sekmeli çubuğunun altında ince yatay kaydırma çubuğu görünüyor. Sekmeler tam okunuyor. Düzeltilmedi.
- `/help` ekranında üst çubukta yardım düğmesi yok (tasarım gereği).

Plan §10 Review Focus:

| No | Durum |
|---|---|
| 1. Katalog dışı soru | Canlı dumanda doğrulandı: uydurma adım yok, `ekran` `null` |
| 2. Okul verisi isteyen soru | Veri verilmedi. Koşu C dumanında ekran düğmesi çıkmıştı, kapanış dumanında çıkmadı (model konu seçmedi); özet metni doğru ekranı anlatıyor |
| 3. Kişisel veri yazılmış soru | Maskeleme `index.ts` Kapı 14'te her mesaja uygulanıyor (kod okuması) ve `redaksiyon` birim testleriyle kanıtlı. Sağlayıcıya giden gövde ayrıca yakalanmadı (işlev metin günlüğe yazmaz) |
| 4. Düz metin ya da yarım JSON | Birim testi var (`yardim-mantik.test.ts`); canlıda gözlenmedi |
| 5. İki sekmede aynı anda soru | Elle denenmedi; dakikalık sınır birim testi ve Koşu C curl matrisiyle (429 `cok_hizli`) kanıtlı |

## 6. Dersler

1. Model seçimi gerçek anahtarla ölçülmeden plana yazılmaz. Belgede "en büyük model" görünen `gemma-4-31b-it` ücretsiz katmanda beş denemenin dördünde düştü.
2. Açık kaynak küçük model biçim sözleşmesini bozar: JSON'u kod çitiyle sarar, düğme adını çekimler, kimlik yerine etiket yazar. Doğruluğu gereken her alan (adım, bağlantı) modelden değil katalogdan alınır; model yalnız seçer ve özetler.
3. İçerik yazan koşuda "etiket bir sözlükte geçiyor" testi özet cümlelerini ölçmez. İçerik koşusuna baştan "her iddia için dosya ve satır kanıtı, rol görünürlüğü" ölçütü konur.
4. Yeni Edge Function yerelde `docker restart` ile görünmez ("Function not found"); `supabase stop` + `start` gerekir.
5. Menüye öğe ekleyen plan, bağlantı sayan e2e iddialarını önceden tarar (`git grep "toHaveCount(" -- apps/web/e2e`). vitest sayım testlerini güncellemek yetmez.
6. Üst çubuğa öğe ekleyen iş, öğenin göründüğü ekranda 320 ve 360 px'te kutu çakışmasını ölçer. `scrollWidth` taşması çakışmayı göstermez: `shrink-0` blok taşmak yerine komşusunun üstüne biner.
7. Bir öğeyi ölçen e2e testi, o öğenin gizlendiği ekranda koşmaz. Plandaki "üst çubuk tek satırda" testi `/help` üzerindeydi; yardım düğmesi orada yok.
8. e2e'de takvimden gün seçen yardımcı ay sınırını hesaba katar. "Bugün + N" fikstürü ayın son günlerinde sonraki aya düşer; takvim açıldığı ayı gösterir.
9. Tam e2e kapısı her koşunun sonunda değil yalnız kapanışta koşulursa, kırılan eski testler geç görünür. Kabuğa (menü, üst çubuk, rota) dokunan koşunun Opus kapısına tam e2e eklenir.
10. Tipografi sınıfı yazan plan adımı `design-guard` kurallarına karşı önceden okunur (`text-caption` ile `font-bold` yasak; plan bekçiyle çelişti, `font-semibold` kullanıldı).
11. Deno dosyaları arası `.ts` uzantılı içe aktarma, vitest aynı dosyayı okuyunca `tsc` TS5097 verir; `allowImportingTsExtensions` gerekir.
12. Playwright MCP yalnız depo kökü ve `.playwright-mcp/` altındaki dosyaları okur. Tur betiği satır içi verilir; görüntüler `.playwright-mcp/` altına yazılır (gitignore'da).

## 7. Açık kalemler

- Canlı site, bu commit'ler `dev`'e push edilip `main`'e alınana kadar eski hâlindedir (kullanıcı kararı: push ve PR zamanı). Canlıya çıkışta `GEMINI_API_KEY` aynen kullanılır; `AI_MODEL` tanımlanmazsa varsayılan model geçerlidir. Prod'daki eski `GEMINI_MODEL` gizli değeri artık okunmaz.
- 🔒 Kullanıcı: Gemma 4 dakikalık ve günlük sınırları (aistudio.google.com/rate-limit). Platform tavanı varsayılanı 1000/gün; sınır daha düşükse `AI_YARDIM_GUNLUK_TAVAN` ile indirilir.
- 🔒 Kullanıcı: hukukçu incelemesi — okul aydınlatma metni v4.0 ve platform metinleri v0.2. Özellikle ücretsiz katman veri kullanımı cümlesi ve "Sentry ve Netgsm aktif değildir" cümlesi (Sentry canlıda etkin).
- 🔒 Kullanıcı: yayın sonrası dört rolle oturumlu duman (menü, üst çubuk düğmesi, bir soru, veli telefonda).
- Yayın sonrası mevcut velilerin aydınlatma onayı "Güncellenmeli" görünür (kullanıcı kararı).

Devredilen düşük bulgular (düzeltilmedi):

| Kaynak | Bulgu |
|---|---|
| A-3 | `model.ts` yorumlarında sabit adları bölünmüş; belirteç yeniden üretiminde en kötü bekleme ≈ 50 sn |
| B-2 | `yonetici-takvim`: takvim boşken düğme adı "Etkinlik Ekle"; `yonetici-gunluk-akis` özeti yöneticinin bülten yazabildiğini anlatmıyor; ayar konularında menü adımı "sayfasını seçin." kalıbında |
| C | `platformTavani` `'1e3'` değerini kabul ediyor; `konular` sıralama testi zayıf; kimlik eşleşmesinde aday kırpılmıyor |
| D2 | `features/assistant/messages.ts` `AI_METIN.baslik` ve `AI_METIN.aciklama` kullanılmıyor (silme kullanıcı onayı ister) |
| E | pgTAP 135 fikstürü doğrudan ekleme yerine `upgrade_legal_texts_v3` çağırıyor; test v3 fonksiyonuna bağlı |
| D2-b | `takvimdenSec`: hedef gün aynı ayda olup görünmezse yön "önceki ay"a düşer; 12 adımda açık hatayla durur |
| D2-c | e2e çakışma testinde `toPass()` zaman aşımı verilmemiş; gerçek hatada sonuç 180 sn sonra gelir (öneri: 10 sn) |
| Kapanış | Veri isteyen soruda model bazen konu seçmiyor; özet doğru ekranı anlatıyor ama "Ekrana git" düğmesi çıkmıyor |
| Kapanış | 390 px'te üç sekmeli çubukta görünür yatay kaydırma çubuğu |

Kapsam dışı bulgular:

- Demo verisinde `overdue` durumlu fatura, vadesi gelecekte (2026-11-05). Aidat hatırlatma taslağına "Gecikme süresi: 0 gün" girdisi buradan gidiyor.
- G95 push'unun (`ca745112`) CI sonucu bu oturumda doğrulanmadı.
