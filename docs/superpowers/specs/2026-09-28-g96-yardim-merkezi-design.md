# G96 — Yardım Merkezi Tasarımı

Tarih: 2026-09-28 · Durum: tasarım bölümleri sohbet içinde onaylandı, bu belge kullanıcı
incelemesini bekliyor. Bağlayıcı çerçeve: `teknik-mimari.md` §9 (tasarım sistemi), §8.9 (oran
sınırı), §11.1 #29 (AI asistan), §16 (KVKK), CLAUDE.md "Orkestrasyon".

Görsel taslak (etkileşimli, dört rol + üç durum): https://claude.ai/artifact/B3oUy3TFMA8WdGu9SpfBje

## 0. Amaç

Bugünkü "Asistan" ekranı yalnız Kurucu ve Yönetici'ye açık bir metin taslağı aracıdır; uygulamanın
nasıl kullanılacağına dair soru yanıtlamaz. Bu iş onu, beş rolün tamamına açık, uygulamayla ilgili
soruları role göre yanıtlayan bir **Yardım Merkezi**'ne dönüştürür ve yapay zekâ modelini ücretsiz,
açık kaynaklı bir modele taşır.

Başarı ölçütü: bir veli "Aidat dekontunu nasıl yüklerim?" diye sorduğunda adım adım doğru yol
tarifini ve ilgili ekrana giden düğmeyi alır; bir öğretmen aynı ekranda kendi menüsüne ait
konuları görür; günlük hak dolsa ya da yapay zekâya ulaşılamasa bile konular okunabilir kalır.

## 1. Kullanıcı kararları (2026-09-28)

| No | Karar | Seçim |
|---|---|---|
| K1 | Kapsam | Tek Yardım Merkezi; Kurucu, Yönetici, Öğretmen, Muhasebe, Veli. Yazı taslağı araçları aynı sayfada ayrı sekme (yalnız Kurucu/Yönetici). |
| K2 | Menü adı | **Yardım Merkezi** |
| K3 | Sağlayıcı ve model | Google Gemini API üzerinden **Gemma 4** (Apache 2.0). Ücretsiz katmanın veri kullanım riski bildirildi, kullanıcı bu seçeneği tercih etti. Model kimliği REVİZE (2026-09-28, canlı ölçüm sonrası): `gemma-4-31b-it` ücretsiz katmanda kararsız çıktı (5 denemede 1 başarı, 32 sn); varsayılan **`gemma-4-26b-a4b-it`** (7 / 7, 2–6 sn). |
| K9 | Yanıt adımları | Yardım yanıtında adımlar ve ekran bağlantısı modelden değil katalogdaki konudan alınır; model konuyu seçer ve özeti yazar (2026-09-28, ölçümde model düğme adını bozduğu için). |
| K4 | Paket ve kota | Yardım tüm paketlerde açık; kişi başı günlük sınır (veli 10, personel 20). |
| K5 | Mevcut yapay zekâ araçları | Dördü de (sohbet taslağı, gelişim raporu, aidat hatırlatma, resmî yazı) Gemma 4'e geçer. |
| K6 | Bilgi kaynağı | Elle yazılmış, rol bazlı yardım konuları. Otomatik belge araması (RAG) ve "yalnız model" reddedildi. |
| K7 | Üst çubuk | Her ekranda duran yardım düğmesi eklenir; o ekranın konusunu açar. |
| K8 | Ekran tasarımı | Yukarıdaki görsel taslak onaylandı ("yol tarifi" yanıt biçimi, üç sekme, sağ sütun). |

## 2. Bugünkü durum (koddan doğrulandı)

- `/assistant` rotası, menüde "Asistan"; izin `assistant.use` (owner, admin); `ai` paket özelliği
  (Pro ve deneme). Ekran: `apps/web/src/routes/assistant.tsx`.
- `ai-assistant` Edge Function dört aksiyon taşır: `chat`, `development-report`,
  `finance-reminder`, `official-letter`. Model çağrısı `callGemini` fonksiyonunda, model adı
  `GEMINI_MODEL` ortam değişkeninden (varsayılan `gemini-3.6-flash`).
- Kota `assistant:{org_id}` anahtarıyla okul başına günlüktür (`plans.ai_daily_limit`).
- Destek talepleri ayrı modüldür: `/settings/abonelik/destek`, yalnız Kurucu ve Yönetici.
- Okul düzeyindeki aydınlatma metni (v3.0-2026-09) sağlayıcıyı "Google Gemini" olarak adlandırır.
  Platform aydınlatma metni (`features/legal/metinler.ts`, v0.1-2026-09) yapay zekâ özelliğinin
  hesap verisi işlemediğini, okulun işlevi olduğunu söyler.
- Bekçi testi `apps/web/tests/ai-prompt-guard.test.ts` kaynakta Gemini adres ve uç adını arar.

## 3. Araştırma özeti

Kendi sunucuda model çalıştırmak ücretsiz değildir. Ücretsiz yol, açık ağırlıklı bir modeli
ücretsiz kotayla sunan bir sağlayıcıdır.

| Sağlayıcı | Model | Ücretsiz kota | Veriyle eğitim |
|---|---|---|---|
| Cerebras | gpt-oss-120b | 1M token/gün, 5 istek/dk | Yok |
| Groq | gpt-oss-120b | 200K token/gün, 30 istek/dk | Yok |
| Cloudflare Workers AI | gpt-oss-20b | 10.000 neuron/gün | Yok |
| OpenRouter | çeşitli | 50 istek/gün | Modele göre |
| Mistral | Mistral ailesi | Var | Eğitime izin şart |
| **Google (seçilen)** | **Gemma 4** | Proje bazlı, AI Studio'da görünür | **Ücretsiz katmanda var** |

Gemma 4 hakkında doğrulananlar: 2 Nisan 2026'da Apache 2.0 lisansıyla yayımlandı; 140'tan fazla
dil destekler; Gemini API'de `gemma-4-31b-it` ve `gemma-4-26b-a4b-it` kimlikleriyle, mevcut
anahtar ve mevcut adresle çağrılır; sistem yönergesini destekler; "düşünme" (thinking) çıktısı
üretebilir.

Doğrulanamayanlar (uygulamada gerçek anahtarla ölçülecek): Gemma 4'ün ücretsiz katman dakikalık
ve günlük sınırları (Google artık yayımlamıyor), JSON çıktı kipinin Gemma için desteklenip
desteklenmediği, düşünme çıktısını kısan ayarın adı.

Türkçe kalitesi: Cetvel karşılaştırmasında genel amaçlı büyük modeller Türkçeye özel küçük
modellerden iyi sonuç verdi; bu yüzden ailenin büyük üyesi (`31b`) seçildi.

Veri riski: Gemini API ücretsiz katman şartlarına göre gönderilen metin Google ürünlerinin
geliştirilmesinde kullanılabilir ve insan gözden geçirenlerce okunabilir. Muafiyet yalnız AEA,
İngiltere ve İsviçre içindir. Bu risk bugünkü Gemini kullanımında da geçerlidir. Ücretli katmana
geçiş kod değişikliği gerektirmez.

Kaynaklar: Gemini API şartları (ai.google.dev/gemini-api/terms) · Gemma on Gemini API
(ai.google.dev/gemma/docs/core/gemma_on_gemini_api) · Gemini API oran sınırları
(ai.google.dev/gemini-api/docs/rate-limits) · Groq oran sınırları ve veri politikası
(console.groq.com/docs) · Cerebras oran sınırları (inference-docs.cerebras.ai) · Cloudflare
Workers AI fiyat ve veri kullanımı (developers.cloudflare.com/workers-ai) · OpenRouter sınırları
(openrouter.ai/docs) · Cetvel (arxiv.org/abs/2508.16431).

## 4. Mimari

### 4.1 Model katmanı

- Yeni ortak dosya `supabase/functions/_shared/model.ts`. Tek dışa açık fonksiyon:
  `modelCagir(sistemYonergesi, icerikler)` → `{ kind: 'ok', text } | { kind: 'error', status, error }`.
  `callGemini`'nin bugünkü sözleşmesi ve hata kodları aynen korunur.
- Model adı yeni `AI_MODEL` ortam değişkeninden okunur, varsayılan `gemma-4-26b-a4b-it`. Eski
  `GEMINI_MODEL` değişkeni artık okunmaz; böylece canlıdaki eski gizli değer yeni modeli ezmez.
  Geri dönüş: `AI_MODEL=gemini-3.6-flash`.
- Anahtar adı değişmez: `GEMINI_API_KEY`. Anahtar adres satırında değil `x-goog-api-key`
  başlığında taşınır.
- Yanıtta `thought: true` işaretli parçalar metne katılmaz. Gemma modellerinde istek
  `thinkingLevel: 'minimal'` ile gider (ölçümde süreyi ve token harcamasını düşürdü).
- Sağlayıcı 500, 502, 503 ya da 504 dönerse bir kez yeniden denenir; ağ hatası ve zaman
  aşımında yeniden deneme yoktur.
- Dört taslak yönergesine ortak biçim kuralı eklenir: emoji yok, giriş ya da kapanış
  açıklaması yok.
- Zaman aşımı 10 saniyeden 20 saniyeye çıkar (Gemma ücretsiz katmanda daha yavaş olabilir).
- Akış (streaming) yok; SDK yok, REST kalır.
- `ai-assistant` dört aksiyonu bu fonksiyonu kullanır; kapı sırası, rol kümeleri, redaksiyon ve
  ad belirteçleri değişmez.
- Sağlayıcı değişirse yalnız bu dosya ve ortam değişkenleri değişir. Yedek sağlayıcı zinciri bu
  işin kapsamında yoktur.

### 4.2 `help-center` Edge Function

Yeni fonksiyon `supabase/functions/help-center/`. İki aksiyon:

**`konular`** — model çağrısı yapmaz, hak harcamaz.
- Girdi: `{ organization_id, action: 'konular' }`.
- Kapılar: kimlik → rol (beş rolden biri) → aktif abonelik (deneme dahil).
- Çıktı: çağıranın rolüne ait konu grupları, sık sorulanlar ve o günkü hak durumu:
  `{ data: { gruplar, sss, hak: { limit, kalan } } }`.
- Destek oturumunda (platform yöneticisinin okul gözünden bakması) salt-okuma kipinde de çalışır.

**`sor`** — soruyu modele iletir.
- Girdi: `{ organization_id, action: 'sor', mesajlar }`. `mesajlar` 1–6 eleman, her biri
  `{ rol: 'kullanici' | 'yardim', metin }`, toplam en çok 4.000 karakter, son eleman `kullanici`,
  tek soru en çok 500 karakter.
- Kapı sırası: kimlik → rol → destek oturumu salt-okuma kesmesi → aktif abonelik → dakikalık
  sınır → günlük hak ve platform tavanı (ön bakış) → girdi doğrulama → redaksiyon → konu seçimi →
  model çağrısı → yanıt ayrıştırma → sayaç artışı.
- Çıktı: `{ data: { yanit: { ozet, adimlar, ekran, konular }, kalan } }`.
  - `ozet`: bir iki cümle; modelin yazdığı tek alan.
  - Model ayrıca soruyu en iyi karşılayan TEK konunun kimliğini seçer (`konu`). Sunucu bu
    kimliği rolün kataloğuna karşı çözer.
  - `adimlar`: çözülen konunun katalogdaki adımları, AYNEN. Konu çözülemezse boş.
  - `ekran`: çözülen konunun `{ etiket, yol }` değeri; çözülemezse `null`. Model adres ya da
    düğme adı uyduramaz.
  - `konular`: yanıtın dayandığı konuların kimlik ve başlıkları.
- Model JSON biçiminde yanıt vermeye yönergeyle yönlendirilir. Ayrıştırıcı hoşgörülüdür: kod çiti
  ayıklanır; konu kimliği yerine konu başlığı ya da ekran adı gelirse eşleştirilir; JSON
  çözülemezse metnin tamamı `ozet` olur, `adimlar` boş kalır.

Hata kodları (hiçbiri ötekinin alt dizesi değildir):

| Kod | HTTP | Anlam |
|---|---|---|
| `yetkisiz` | 401 | Oturum yok ya da okulda rol yok |
| `gecersiz_girdi` | 400 | Gövde ya da mesajlar hatalı |
| `abonelik_yok` | 402 | Aktif ya da deneme aboneliği yok |
| `salt_okuma` | 403 | Destek oturumu salt-okuma kipinde soru soramaz |
| `icerik_engellendi` | 422 | Sağlayıcı güvenlik süzgeci |
| `cok_hizli` | 429 | Dakikalık sınır |
| `hiz_siniri` | 429 | Kişinin günlük hakkı doldu |
| `yardim_yogun` | 429 | Platform günlük tavanı doldu |
| `saglayici_hatasi` | 503 | Modele ulaşılamadı, zaman aşımı, anahtar yok |
| `bilinmeyen` | 500 | Beklenmeyen hata (Sentry'ye gider, soru metni gitmez) |

### 4.3 Bilgi tabanı

- Konum: `supabase/functions/help-center/icerik/`. Dosyalar içe aktarma satırı taşımayan saf
  TypeScript'tir; böylece hem fonksiyon hem vitest doğrudan okuyabilir. İkiz kopya yoktur.
- Konu yapısı: `{ id, roller, grup, baslik, ozet, adimlar, ekran: { etiket, yol }, anahtarlar }`.
  Aynı iş farklı rolde farklı ekrandaysa (örneğin Mesajlar) rol başına ayrı konu yazılır.
- Gruplar kullanıcının kendi menü kategorilerini yansıtır. Veli menüsü düz liste olduğundan
  veliye dört tematik grup yazılır (günlük takip, okulla iletişim, ödeme ve belgeler, sağlık ve
  servis).
- Sık sorulanlar her rol için dört ile altı hazır sorudur ve bir konuya bağlıdır. Tıklanınca
  yanıt bilgi tabanından gelir; model çağrılmaz, hak harcanmaz.
- Konu seçimi: soru küçük harfe çevrilir, Türkçe ekler için sözcüklerin ilk beş harfi üzerinden
  başlık, özet ve anahtar sözcüklerle eşleştirilir; en yüksek puanlı dört konu modele verilir.
  Buna ek olarak rolün tüm ekranlarının tek satırlık haritası her istekte gider. Gömme
  (embedding) ve vektör tablosu yoktur.
- Sistem yönergesi sabittir ve sunucudadır: yalnız verilen konulardan yanıtla; bilmiyorsan
  bilmediğini söyle ve yönlendir; okul verisine erişimin yok, öğrenciye ya da veliye özel bilgi
  verme, ilgili ekranı göster; kişisel veri yazılırsa işleme ve hatırlat; yanıt Türkçe, kısa,
  jargonsuz.
- Bekçi testi: dört menü ağacındaki (yönetici, öğretmen, muhasebe, veli) her öğenin yolu o rolün
  en az bir konusunda `ekran.yol` olarak geçmelidir. Menüye öğe eklenip konu yazılmazsa test
  kırmızı olur.

### 4.4 Kota

| Anahtar | Sınır | Pencere | Sayım |
|---|---|---|---|
| `help-dk:{user_id}` | 5 | 60 sn | İstek başında artar |
| `help:{user_id}` | Veli 10, personel 20 | 1 gün | Yalnız başarılı yanıtta artar |
| `help:platform` | `AI_YARDIM_GUNLUK_TAVAN`, varsayılan 1.000 | 1 gün | Yalnız başarılı yanıtta artar |

- Günlük hak başarılı yanıtta sayılır: modele ulaşılamazsa kullanıcının hakkı düşmez. Eşzamanlı
  istek patlamasını dakikalık sınır tutar.
- Yazı taslağı sekmesi bugünkü `assistant:{org_id}` havuzunu ve `plans.ai_daily_limit` sınırını
  kullanmaya devam eder.
- Varsayılan tavan, Google'ın gerçek sınırı öğrenilince ayarlanır (bkz. §9).

### 4.5 KVKK ve güvenlik

- Her soru modele gitmeden `redakteEt` süzgecinden geçer (kimlik numarası, telefon, IBAN,
  e-posta).
- Model okul verisine erişmez; istekle birlikte öğrenci, veli ya da finans verisi gönderilmez.
- Sohbet sunucuda saklanmaz; tarayıcıda yalnız sayfa açıkken tutulur.
- Hata kaydına soru metni yazılmaz.
- Ekranda kalıcı uyarı: kişisel bilgi yazmayın, yazdıklarınız yapay zekâ sağlayıcısına gider.
- Anahtar yalnız sunucudadır. İstemci sağlayıcıya doğrudan bağlanmaz; içerik güvenlik politikası
  (CSP) değişmez.

## 5. Ekran tasarımı

### 5.1 Rota ve menü

- Yeni rota `/help`, uygulama kabuğunun doğrudan çocuğu (veli dahil herkes ulaşır), aktif
  abonelik kapısının içinde. Eski `/assistant`, `/help?sekme=taslak` adresine yönlenir.
- Menü: "Asistan" öğesi kalkar. "Yardım Merkezi" yönetici, öğretmen ve muhasebe ağaçlarında üst
  blokta, veli listesinde son sırada yer alır. Tüm roller erişebildiği için öğe izin anahtarı
  taşımaz.
- Sayfa başlığı menü etiketiyle aynıdır: "Yardım Merkezi".

### 5.2 Yerleşim

```
+------------------------------------------------------------+
| Yardım Merkezi                                             |
| Uygulamada bir işi nasıl yapacağınızı sorun ya da ...      |
| [Soru sor] [Konular] [Yazı taslağı*]     * Kurucu/Yönetici |
+--------------------------------------+---------------------+
| Ne yapmak istiyorsunuz?              | Bugünkü soru hakkı  |
| [ soru kutusu                   ]    |  17 / 20  [=====  ] |
|                              [Sor]   +---------------------+
+--------------------------------------+ Kişisel bilgi       |
|                   (soru balonu, sağ) | yazmayın ...        |
| Kısa özet                            +---------------------+
|  (1) adım                            | Çözülmedi mi?       |
|  (2) adım                            | role göre metin     |
|  (3) adım                            | [Destek talebi aç]  |
|  (o) Varış [Öğrenciler ekranını aç]  +---------------------+
+--------------------------------------+
| Sık sorulanlar (4-6 satır)           |
+--------------------------------------+
```

1100 pikselin altında sağ sütun ana sütunun altına iner. Telefon genişliğinde tek sütun, yatay
kaydırma yok.

### 5.3 Sekmeler

- **Soru sor:** soru kutusu (Enter gönderir, Shift+Enter yeni satır), yanıt akışı, sık
  sorulanlar. Son altı mesaj sunucuya gider; ekranda tüm akış görünür.
- **Konular:** arama kutusu (tarayıcıda süzer) ve menü kategorilerine göre gruplanmış konular.
  Konu açılınca özet, adımlar, "ekranı aç" düğmesi ve "bu konuda soru sor" düğmesi görünür.
- **Yazı taslağı:** bugünkü asistanın işlevi. Yalnız `assistant.use` izni olan roller görür; `ai`
  özelliği olmayan pakette "paketinizde yok" durumu gösterilir.

Sekme adresle eşlenir: `/help?sekme=sor|konular|taslak`. Konu derin bağlantısı:
`/help?sekme=konular&konu=<id>`.

### 5.4 Yanıt biçimi: yol tarifi

Yanıt metin yığını değildir. Kısa özet, numaralı dikey adım patikası ve sonda altın işaretli
varış düğmesinden oluşur. Adımlar gerçekten sıralı olduğu için numaralıdır. Mevcut Patika
renkleri (`path-done`, `path-next`) kullanılır; yeni renk ve yeni yazı tipi yoktur.

Yeni bileşen `components/ui/yol-tarifi.tsx` (dikey adım listesi + varış yuvası). Mevcut
`adim-patikasi.tsx` yatay ilerleme göstergesidir ve değişmez.

Yanıtın altında kaynak notu bulunur: yapay zekâ yanıtında "Yapay zekâ yanıtıdır, hata
içerebilir", sık sorulanlardan gelen yanıtta "Hazır yanıt". "İşinize yaradı mı?" sorusuna Hayır
denirse role göre yönlendirme metni açılır; bu oy kaydedilmez.

### 5.5 Çözülmedi mi?

| Rol | Metin | Düğme |
|---|---|---|
| Kurucu, Yönetici | Platform desteğine yazın | Destek talebi aç → `/settings/abonelik/destek` |
| Öğretmen, Muhasebe | Okul yöneticinize başvurun | Yok |
| Veli | Öğretmeninize yazın ya da okul yönetimine başvurun | Mesajlar ekranını aç |

### 5.6 Durumlar

| Durum | Görünüm |
|---|---|
| Yükleniyor | İskelet satırları |
| Yanıt hazırlanıyor | Soru balonu altında iskelet kart, `role="status"` |
| Boş | Soru kutusu ve sık sorulanlar |
| Hak doldu | Soru kutusu kilitli, uyarı kutusu, "Konulara göz at" düğmesi |
| Çok hızlı | Satır içi uyarı, kutu açık kalır |
| Yardım yoğun | Uyarı kutusu, konulara yönlendirme |
| Yapay zekâya ulaşılamıyor | Hata kutusu, "Yeniden dene" ve "Konulara göz at" |
| Konular yüklenemedi | Hata durumu ve "Tekrar dene" |
| Yetkisiz | Mevcut yetkisiz durumu (okulda rolü olmayan hesap) |

### 5.7 Üst çubuk yardım düğmesi

Bildirim zilinin yanında tek düğme; erişilebilir adı "Bu ekranda yardım". Tıklanınca
`/help?sekme=konular&ekran=<geçerli yol>` adresine gider; Yardım Merkezi o yola bağlı konuyu
açar, konu yoksa Konular sekmesini gösterir. Düğme yalnız bağlantı ve ikon taşır; konu içeriği
giriş paketine girmez.

### 5.8 Tasarım sistemi kuralları

Token'lar `app.css`'ten; ham renk, rastgele ölçü ve `dark:` öneki yok. Ham `<button>` ve
`<input>` ekranda yok, yalnız `components/ui/`. Tüm metinler `features/help/messages.ts`
içinde. Yeni bileşen `/dev/showcase`'e eklenir. Parıltı ikonu, gradyan ve ortalanmış sohbet
düzeni gibi hazır yapay zekâ görünümünden kaçınılır.

## 6. Hukuki metinler

- **Okul düzeyi aydınlatma metni v4.0-2026-09:** sağlayıcı satırı "Google (Gemma yapay zekâ
  modeli)" olur; Yardım Merkezi'nin tüm rollerce kullanıldığı, soruların otomatik gizlemeden
  geçtiği, ücretsiz katmanda sağlayıcının metni ürün geliştirmede kullanabileceği yazılır.
  v3 kalıbı izlenir: `upgrade_legal_texts_v4` fonksiyonu, mevcut okullara uygulama, yeni okul
  kurulumunun güncellenmesi, pgTAP testi. Fonksiyon üçlü `revoke` taşır.
- **Platform aydınlatma metni ve kullanım koşulları v0.2-2026-09:** Yardım Merkezi platformun
  hesap sahiplerine sunduğu bir işlev olarak tanımlanır; soru metninin sağlayıcıya iletildiği
  belirtilir. `surumler.ts` ve SQL paritesi birlikte yükselir.
- Metinler en iyi çaba ürünüdür, hukuki tavsiye değildir; yayın öncesi hukukçu incelemesi
  önerilir.

## 7. Test ve kabul ölçütleri

| Dalga | Ölçüt |
|---|---|
| A | `ai-prompt-guard` yeni yapıya göre güncel ve yeşil; `ai-assistant` kaynağında sağlayıcı adresi kalmaz, `_shared/model.ts` içinde bulunur; `deno check` temiz; yerel fonksiyonla dört aksiyondan `chat` Gemma ile Türkçe yanıt döndürür (komut ve çıktı özeti raporda). |
| B | Menü kapsama bekçisi yeşil; konu seçimi birim testleri (eşleşme, eşleşmeme, Türkçe ek) yeşil; her rol için en az dört sık sorulan. |
| C | `help-center` hata kodu matrisi curl ile kanıtlı (401, 400, 402, 403, 429 üç tür, 503); anahtarsız ortamda `sor` 503 döner ve günlük sayaç artmaz; `konular` anahtarsız çalışır; CORS ve destek kesme bekçileri güncel ve yeşil. |
| D | `/help` dört durum + hak doldu + sağlayıcı hatası vitest'te; veli, öğretmen, muhasebe ve yönetici için menüde "Yardım Merkezi" görünür, "Asistan" görünmez; `/assistant` yönlenir; e2e `yardim-merkezi.spec.ts` konular sekmesini ve sık sorulan yanıtını dört rolde doğrular; design-guard ve giriş paketi bütçesi yeşil. |
| E | pgTAP: v4 satırı mevcut ve yeni okulda etkin; grant paritesi bekçisi yeşil; hukuki sürüm paritesi testi yeşil. |
| Kapanış | `npm run build`, `npm run lint`, tüm vitest, `db reset` → `test db` → tüm e2e yeşil; `teknik-mimari.md` §8.9, §11.1 #29, §19 güncel; rapor `docs/audit/96-yardim-merkezi.md`. |

## 8. Dalgalar

| Dalga | İçerik | Bağımlılık |
|---|---|---|
| A | Model katmanı + `ai-assistant` geçişi | — |
| B | Bilgi tabanı içeriği + konu seçici | — |
| C | `help-center` fonksiyonu | A, B |
| D | Ekran, menü, üst çubuk düğmesi | C'nin sözleşmesi |
| E | Hukuki metinler | — |
| Kapanış | Doküman, rapor, kapılar | Tümü |

Her dalga `fable-opus-sonnet` iş akışıyla ayrı koşulur; her dalga kendi commit'iyle kapanır.

## 9. Kullanıcı adımları

1. AI Studio'da (aistudio.google.com/rate-limit) Gemma 4 satırındaki dakikalık istek, dakikalık
   token ve günlük istek sınırlarını paylaşmak. Platform tavanı buna göre ayarlanır.
2. Canlıya alımda: Supabase gizli değerlerinde `AI_MODEL` tanımlamak gerekmez (varsayılan Gemma
   4). Geri dönüş gerekirse `AI_MODEL=gemini-3.6-flash` tanımlanır.
3. Hukuki metinler için hukukçu incelemesi (önerilir).
4. Canlı sonrası oturumlu duman testi: dört rolle birer soru.

## 10. Kapsam dışı

Yedek sağlayıcı zinciri · akış (streaming) · sohbet geçmişinin saklanması · yanıt oylarının
kaydı · konuların panelden düzenlenmesi · gömme ve vektör araması · sesli soru · platform
yönetici panelinde yardım kullanım istatistiği · pakete göre değişen yardım kotası.

## 11. Riskler

| Risk | Önlem |
|---|---|
| Gemma 4 ücretsiz sınırları düşük çıkabilir | Küçük istem (dört konu + harita), sık sorulanlar modelsiz, platform tavanı ayarlanabilir |
| Gemma Türkçe taslak kalitesi Gemini'den düşük olabilir | `AI_MODEL` ile tek ayarda geri dönüş; Dalga A'da dört aksiyon için örnek çıktı karşılaştırması |
| Model JSON yerine düz metin döndürebilir | Hoşgörülü ayrıştırıcı, düz metin özet olarak gösterilir |
| Model olmayan bir ekran uydurabilir | Ekran anahtarı sunucuda doğrulanır |
| Yardım içeriği uygulama değiştikçe eskir | Menü kapsama bekçisi; ekran değiştiren her iş ilgili konuyu günceller |
| Ücretsiz katmanda veri kullanımı | Redaksiyon, okul verisi gönderilmez, kalıcı uyarı, hukuki metin; ücretli katmana geçiş koda dokunmaz |

## 12. Sohbetteki onaydan sapmalar

1. **`help.use` izin anahtarı yazılmıyor.** Beş rolün tamamı erişebildiği için anahtar hiçbir
   şeyi süzmez; rol matrisinde kullanılmayan anahtar borç üretir (G34 F8 notu). Davranış aynıdır:
   okulda rolü olan herkes girer. Böylece `role_can` için migration gerekmez.
2. **Sık sorulanlar modeli çağırmaz.** Yanıt bilgi tabanından gelir; hak harcamaz, anında açılır.
3. **Günlük hak başarılı yanıtta sayılır.** Bugünkü asistanda sayaç istek başında artar; yardımda
   kişi başı hak küçük olduğu için sağlayıcı hatası hak yakmaz.

## 13. Canlı ölçüm sonrası revizyon (2026-09-28)

Koşu A'nın yerel dumanında planlanan model 503 döndü. Doğrudan sağlayıcıya yapılan ölçüm:

| Model | Başarı | Süre |
|---|---|---|
| `gemma-4-31b-it` | 5 denemede 1 | 32,8 sn |
| `gemma-4-26b-a4b-it` | 7 denemede 7 | 1,8–5,8 sn |
| `gemini-3.6-flash` | 2 denemede 2 | 5,5–16,7 sn |

Kullanıcı kararları: varsayılan model `gemma-4-26b-a4b-it` (K3 revizyonu); yardım adımları
katalogdan (K9). Ayrıntı planın §3b ve §5 bölümlerinde.

İkinci ölçüm (Koşu A-2 dumanı): Gemma 26b ücretsiz katmanda aralıklı `500 INTERNAL` ve 20 sn
zaman aşımı veriyor (aidat hatırlatma işlev üzerinden 12 / 23; doğrudan sağlayıcı 10 / 12).
Kullanıcı kararları:

- K10 — Güvenilirlik: yalnız güçlü yeniden deneme (3 deneme, 0,5 ve 2 sn bekleme, deneme başı
  12 sn, toplam 25 sn). Kapalı model yedeği yok; sistem tamamen açık kaynak kalır. Sağlayıcının
  kötü anlarında kullanıcı "ulaşılamıyor" iletisini görebilir.
- K11 — Ad belirteci bozulursa (`{{COCOK}}` gibi) yanıt gösterilmez, bir kez yeniden üretilir;
  yine bozuksa hata gösterilir.

§4.1'deki "bir kez yeniden denenir" ve "zaman aşımı 20 saniye" cümleleri bu kararla geçersizdir.
