# G119 — README yenileme: ürün tanıtımı, roller ve yetkiler, KVKK ve GDPR, GitHub README ölçütleri, İngilizce sürüm, LICENSE — Tasarım

> Tarih: 2026-10-29 · Yazan: Fable 5.1 · Durum: **ONAYLANDI 2026-10-29** — kullanıcı AskUserQuestion ile
> K-G119-1 (b) Türkçe + İngilizce · K-G119-2 (a) afiş + şemalar, ekran görüntüsü ayrı iş · K-G119-3 (a)
> ilkelere uygun tasarlandı + somut önlemler · K-G119-4 GitHub depo bilgileri + LICENSE seçildi
> ("Geliştirme yöntemi" bölümü ve SECURITY.md SEÇİLMEDİ). Kaynak: kullanıcı talebi 2026-10-29 birebir:
> "README dosyasını; uygulamanın amacını ve kullanım alanlarını, tüm özelliklerini ve öne çıkan yönlerini,
> kimler tarafından kullanılabileceğini, kullanıcı rollerini ve her rolün neler yapabileceğini açıkça
> anlatacak şekilde güncelleyelim. Kullanılan bilgilerin KVKK ve GDPR düzenlemelerine uygun biçimde
> korunduğunu da belirterek, bir README dosyasının taşıması gereken tüm kriterleri karşılayan; uygulamayı
> en gerekli bilgileri özet ve anlaşılır biçimde sunarak bütün yönleriyle tanıtan bir içerik hazırlayalım.
> Github repolarında bir README dosyasının olması gereken tüm özelliklerini ve kriterlerini de araştırarak
> ona göre çalışmanı yap". Bu belge tarihli belgedir (G107: satır numarası ölçülmez).
> Plan: `docs/superpowers/plans/2026-10-29-g119-readme-yenileme.md`.

## 1. Amaç ve kapsam

Depo kökündeki `README.md` yalnız depo yapısını ve geliştirme komutlarını anlatıyor; ürünün amacı,
özellikleri, rolleri ve veri koruma yaklaşımı yok. Bu iş README'yi GitHub README ölçütlerini karşılayan,
ürünü bütün yönleriyle ama özet ve sade biçimde tanıtan bir belgeye çevirir; aynı yapıda İngilizce sürüm
(`README.en.md`) ve tescilli lisans dosyası (`LICENSE`) ekler; GitHub depo bilgilerini (açıklama, ana sayfa,
konu etiketleri) README ile hizalar.

| # | Kalem | Sonuç türü | Kim |
|---|---|---|---|
| 1 | `README.md` yeniden yazımı (Türkçe) | belge | Sonnet (Koşu 1) |
| 2 | `LICENSE` (tescilli, iki dilli) | belge | Sonnet (Koşu 1) |
| 3 | `README.en.md` (İngilizce sürüm) + `README.md`'ye dil geçiş satırı | belge | Sonnet (Koşu 2) |
| 4 | GitHub depo açıklaması, ana sayfa adresi, konu etiketleri | depo meta (`gh repo edit`) | Fable (Görev 3) |
| 5 | teknik-mimari §19 kaydı, hafıza, commit'ler | kayıt | Fable (Görev 0 ve 3) |

**Kapsam dışı (bu G'de yapılmaz):** ekran görüntüleri (K-G119-2 — ayrı iş; README'de "eklenecek" notu
yeter), `SECURITY.md` (seçilmedi — güvenlik açığı bildirimi README'de alt bölüm), "Geliştirme yöntemi"
bölümü (seçilmedi — README'de Claude / ajan kadrosu anlatımı YOK), `CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` /
sorun şablonları, hukuki metinlerin kendisinde değişiklik, uygulama kodu ve testleri, `docs/README.md`
(doküman haritası zaten güncel), alan adı ve e-posta sağlayıcısı (🔒 kullanıcı adımları).

## 2. Araştırma bulguları (2026-10-29)

### 2.1 GitHub README ölçütleri — dört kaynak

Kaynaklar: GitHub "About READMEs" belgesi · Make a README (Danny Guo) · Standard Readme belirtimi
(RichardLitt) · topluluk kontrol listeleri (ddbeck/readme-checklist ve türevleri). Ortak çekirdek ve bu
README'deki karşılığı:

| Ölçüt | Kaynak | Bu README'de |
|---|---|---|
| Ad + tek cümlelik açıklama (≤ 120 karakter; GitHub açıklamasıyla aynı) | Standard Readme, GitHub | H1 + kısa açıklama satırı; K-G119-4 ile GitHub açıklaması aynı cümle |
| Afiş / görsel | Make a README, awesome-readme | Mevcut `apps/web/public/og-image.png` (1200 × 630, marka afişi) göreli yolla |
| Rozetler (3–5; her biri kendi satırında) | Standard Readme, topluluk | 5 sabit shields.io rozeti (özel depoda Actions rozeti dışarıdan görünmez — sabit rozet) |
| İçindekiler (100 satırı aşan dosyada) | Standard Readme | "Bölümler" başlığı altında 16 bağlantı; GitHub'ın kendi "Outline" menüsü ek olarak çalışır |
| Ne işe yarar, neden, kimin için | GitHub, Make a README | "Nedir ve kimin için" + "Öne çıkanlar" |
| Özellikler | Make a README | "Özellikler" — menü yapısıyla aynı sırada 9 alt başlık |
| Kurulum ve kullanım (komut blokları, gereksinimler) | Standard Readme (zorunlu), Make a README | "Kurulum ve geliştirme" |
| Destek / yardım nereden alınır | GitHub, Make a README | "Destek ve güvenlik bildirimi" |
| Yol haritası ve proje durumu | Make a README | "Yol haritası ve durum" |
| Katkı kuralları (PR kabul ediliyor mu) | Standard Readme (zorunlu) | "Katkı ve çalışma kuralları" — kapalı geliştirme açıkça yazılır |
| Yazar / bakımcı | GitHub, Standard Readme | "Katkı ve çalışma kuralları" içinde tek satır (depo sahibi) |
| Lisans (kapanış bölümü) | Standard Readme (zorunlu) | "Lisans" + kökte `LICENSE` |
| Göreli bağlantılar (klonda da çalışır) | GitHub | Tüm depo içi bağlantılar göreli; `baglanti-tara.js` ölçer |
| Çeviri dosyası adı `README.<dil>.md` (BCP 47) | Standard Readme | `README.en.md` |
| Uzun malzeme ayrı belgeye | GitHub | Ayrıntı `teknik-mimari.md`, `docs/README.md`, `legal/README.md`, `emails/README.md`'ye bağlanır |

### 2.2 Mevcut durum

- `README.md` 4 H2 bölüm ("Yapı", "Geliştirme", "Dallar", "Geçmiş"), 1 tablo, 3 göreli bağlantı (hepsi
  sağlam), rozet / görsel / içindekiler yok; satır sonu çalışma kopyasında CRLF (`i/lf w/crlf`).
- README'yi okuyan bekçiler: `apps/web/tests/satir-atif-bekcisi.test.ts` (belge modu; kök `*.md` dosyaları
  dahil, `ESIK_BELGE = 0`) — yeni README'ler de taranır. `emails-sablon-paritesi.test.ts` yalnız
  `emails/README.md`yi okur (bu işle ilgisiz).
- Araçlar: `node .claude/araclar/tablo-tara.js <dosya.md>` (tablo hücre / kaçışsız çizgi), `node
  .claude/araclar/satir-atif-tara.js --belgeler --ozet` (taban: `isaretsiz 0`, kök grubu toplam 95) ve bu işte
  eklenen `node .claude/araclar/baglanti-tara.js <dosya.md>` (göreli dosya + GitHub çıpa kimliği; sahte kırık
  sınaması: 3 / 3 yakalandı, Türkçe karakterli çıpalar doğru çözüldü).

### 2.3 GitHub depo durumu (`gh repo view`)

Açıklama "Anaokulu Kayıt ve Kura Yönetim Sistemi" · ana sayfa boş · konu etiketi yok · lisans yok ·
özel depo. `.github/` altında yalnız `workflows/`.

### 2.4 İçerik kaynakları (doğrulandı; Sonnet bu dosyaları okur)

| Konu | Kaynak |
|---|---|
| Roller, kim nasıl girer, owner-only liste, yetki matrisi | `teknik-mimari.md` §5.1 / §5.1.1 / §5.2 / §5.3; `packages/shared/src/permissions.ts` (`PERMISSIONS`), `packages/shared/src/roles.ts` |
| Menü ağaçları (yönetici / öğretmen / muhasebe / veli) ve etiketler | `apps/web/src/components/layout/nav-items.ts`, `apps/web/src/components/layout/messages.ts` (`NAV_METIN`) |
| Ekran envanteri, rota ve rol | `teknik-mimari.md` §11.1; `apps/web/src/routes/router.tsx` |
| Veli portalı 12 sayfa | `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/routes/portal/parent/` |
| Öğretmen Odası 7 sekme | `apps/web/src/routes/portal/teacher.tsx`, `apps/web/src/features/teacher-portal/components/` |
| Platform paneli menüsü | `apps/web/src/features/platform-admin/messages.ts` (`nav` yuvası), `apps/web/src/routes/admin/` |
| Paketler ve abonelik modeli | `teknik-mimari.md` §6.1 / §6.2 (fiyat YOK — `plans` tablosunda) |
| KVKK önlemleri, hukuki metinler, ihlal planı | `teknik-mimari.md` §16; `legal/README.md`; `legal/incident.md`; `legal/kvkk-basvuru.md` |
| Mimari, teknoloji seçimleri, kullanılmayacaklar | `teknik-mimari.md` §2 / §3 / §17 |
| Yol haritası | `teknik-mimari.md` §15.1; CLAUDE.md "Hesap/altyapı durumu" (alan adı + Resend 🔒) |
| Sade Türkçe anlatım kaynağı | `supabase/functions/help-center/icerik/konular-*.ts` (Yardım Merkezi konu kataloğu) |
| Marka metni ve "Nasıl çalışır" dört adımı | `apps/web/src/features/auth/messages.ts` (`AUTH_METIN.marka`), `apps/web/index.html` meta açıklaması |
| Kurulum komutları, ortam değişkenleri | mevcut `README.md` "Geliştirme", `apps/web/.env.example`, `apps/web/package.json` `scripts`, CLAUDE.md (CLI pini `supabase@2.122.0`) |
| CI / deploy adımları | `.github/workflows/saas-ci.yml`, `saas-deploy.yml`, `saas-e2e.yml` |
| Pazarlama dili yasakları | `docs/arsiv/eski-uygulama/POSITIONING.md` §5 (arşiv; ilke geçerli: MEB / e-Okul entegrasyonu, "banka seviyesi" vb. yazılmaz) |

Doğrulanan sayılar (Ekim 2026): 267 migration · 148 pgTAP test dosyası · 26 Edge Function (`_shared` hariç) ·
532 vitest dosyası · 36 e2e spec dosyası (74 test) · 94 rota · 61 `components/ui` bileşeni · 11 veli alt
rotası (+ "Bugün" indeks sayfası = 12 sayfa) · 7 Öğretmen Odası sekmesi · 11 platform paneli menü öğesi.
README'de bu sayılar yuvarlak ve "Ekim 2026 itibarıyla" damgasıyla yazılır (D-G119-1).

## 3. Kararlar

### 3.1 Kullanıcı kararları (AskUserQuestion, 2026-10-29; K-G119-5…8 kullanıcı mesajları 2026-10-30)

| Karar | Seçenek | Sonuç |
|---|---|---|
| **K-G119-1 Dil** | (b) Türkçe + İngilizce | `README.md` Türkçe (ana), `README.en.md` İngilizce; üstte karşılıklı dil geçiş satırı |
| **K-G119-2 Görseller** | (a) afiş + şemalar | Afiş `apps/web/public/og-image.png`; iki mermaid şeması (GitHub yerel çizer); ekran görüntüsü YOK — ayrı iş |
| **K-G119-3 KVKK/GDPR ifadesi** | (a) ilkelere uygun tasarlandı | "KVKK ve GDPR'ın temel ilkeleri gözetilerek tasarlanmıştır" + ilke → uygulama tablosu + "hukuki tavsiye değildir; metinler hukukçu incelemesine tabidir" notu; "uyumludur" kesin iddiası YOK |
| **K-G119-4 Ek kalemler** | GitHub depo bilgileri + LICENSE | `gh repo edit` (açıklama / ana sayfa / konu etiketleri) Fable koşar; kökte `LICENSE`; "Geliştirme yöntemi" bölümü ve `SECURITY.md` YOK |
| **K-G119-5 Kapanış sonrası (2026-10-30)** | "ikinci okul henüz yok" kaldırılsın + kapsam dışı bulgular giderilsin | Yol haritası ve durum bölümündeki "; ikinci okul henüz yok" / "; there is no second school yet" iki README'den silinir (cümle "aktif olarak geliştiriliyor." / "under active development." ile biter); kapanış raporu §8'deki bayat sayımlar aynı koşuda düzeltilir (D-G119-17) |
| **K-G119-6 LICENSE hak sahibi (2026-10-30)** | "Ömer Koçak" doğru | `LICENSE` değişmez; D-G119-8 kapandı |
| **K-G119-7 Öğretmen sağlık kaydı (2026-10-30)** | istenen davranış | Öğretmen kendi sınıfı için sağlık notu kaydeder (D-G119-14); ürün değişikliği açılmaz |
| **K-G119-8 Push (2026-10-30)** | "Şimdi push et" | `dev`'e push yapıldı (`60d71399..744aaa56`, 14 commit; G117 plan commit'i `95ce8335` dahil); `ci` 41011107875 yeşil 26 dk 33 s · `saas-e2e` 41013650947 yeşil 9 dk 53 s (74 / 74; CI son adımı tetikledi); `main` PR ayrı kullanıcı kararı |

### 3.2 Fable kararları (D-G119-n — itiraz edilebilir)

| # | Karar | Gerekçe |
|---|---|---|
| D-G119-1 | Sayılar yuvarlak ve damgalı: "Ekim 2026 itibarıyla 260'tan fazla migration" biçimi | Kesin sayı her hafta bayatlar; damga okuyucuya tarihi söyler |
| D-G119-2 | Destek e-postası adres olarak yazılmaz; uygulama içi kanallar + "uygulamanın hukuki sayfalarındaki destek adresi" denir | Adres geçici (gmail), alan adı sonrası `destek@…` olacak (CLAUDE.md 🔒 adımı); README'de bayatlamasın |
| D-G119-3 | Fiyat yazılmaz; paketler öğrenci / personel sınırıyla listelenir | teknik-mimari §6.1 "doküman fiyat tutmaz, `plans` tablosu tutar" |
| D-G119-4 | 17 H2 başlık metni SABİT (§4.2); içindekiler yalnız H2'lere bağlanır; H2 metninde büyük "İ" harfi YOK | GitHub çıpa kimliği `toLowerCase()` ile "İ"yi "i + birleşik nokta"ya çevirir, bağlantı yazımı kırılgan olur; H3 içindekilerde değil, "İletişim" H3 olarak serbest |
| D-G119-5 | Rozetler sabit shields.io rozetleri, 5 adet, her biri kendi satırında | Özel depoda Actions rozeti dışarıdan erişilemez; dinamik rozet kırık görünür |
| D-G119-6 | Üst blok sırası: H1 → afiş → rozetler → kısa açıklama → (Koşu 2) dil geçiş satırı → canlı adres + bağlayıcı kaynak satırı → "Bölümler" (dil satırı canlı adres satırının hemen ÜSTÜNDE, §4.1 ile aynı — Koşu 2 denetim düzeltmesi) | Standard Readme sırası |
| D-G119-7 | İki koşu: Koşu 1 `README.md` + `LICENSE`; Koşu 2 `README.en.md` + `README.md`'ye dil geçiş satırı | Çeviri kabul edilmiş Türkçe metinden yapılır; paralel yazım iki metni ayrıştırır. Dil satırı Koşu 1'de yazılsaydı `README.en.md` henüz yokken bağlantı kırık ölçülürdü |
| D-G119-8 | LICENSE hak sahibi satırı "Ömer Koçak" (git yazar kimliği `omerkocak`) | Depoda unvan / hak sahibi adı geçmiyor; kullanıcı tek satırla düzeltir — kapanış raporunda açıkça işaretlenir |
| D-G119-9 | `LICENSE` uzantısız, LF; iki dilli (Türkçe üstte, İngilizce altta) | GitHub lisans dosyasını bu adla tanır; satır-atıf bekçisi yalnız `*.md` tarar |
| D-G119-10 | README'de "Ne değildir" kutusu: MEB / e-Okul ile resmî bütünleşme yok; kayıtlar okulun kendi idari kaydıdır; çevrim içi ödeme yok | POSITIONING §2 / §5 ilkesi (abartısız, doğrulanabilir dil); teknik-mimari §6.2 |
| D-G119-11 | Kalite güvencesi anlatımı kapı adlarıyla (lint, tip denetimi, vitest, build, giriş yükü bütçesi 296 KB, güvenlik başlıkları, pgTAP, e2e), sayılar D-G119-1 biçiminde | README'nin "öne çıkan yön" iddiası ölçülebilir kalsın |
| D-G119-12 | Görev numarası G119; G118 SEO işine ayrılı kalır (`g118-seo-bekliyor`) | Hafıza dosya adıyla çakışma olmasın |
| D-G119-13 | Yeni dosyalar Write ile (LF), mevcut `README.md` Edit ile (önce Read; tüm gövde tek Edit'te — `old_string` dosyanın tamamı); satır sonu tek tipliği ölçülür | CLAUDE.md Edit kuralı (2026-10-13); CRLF kısmi eşleşme riski |
| D-G119-14 | Koşu 1 denetimi (`wf_c3121a37-e93`, 2026-10-29) sonrası içerik düzeltmeleri: destek oturumu anlatımı teknik-mimari §5.4 ve `admin_start_support_session`e göre (platform yöneticisi gerekçe yazarak açar, en çok 2 saat, varsayılan olarak salt okunur, yazma okulun onayıyla, okul açık oturumu Ayarlar › Destek sayfasında görür ve sonlandırır, şerit yalnız destek veren çalışanın ekranında) · öğretmen sağlık notlarını kendi sınıfı için kaydeder (`health.manage` owner / admin / teacher, pgTAP `31_child_health_profiles.sql`, §11.1 #15b; §5.2'deki tek "okuma" hücresi bayattı, aynı commit'te düzeltildi) · toplu içe aktarma tavanı dosya başına 2000 satır (500 yalnız parti boyutu), Excel ya da CSV · Lisans bölümü en çok üç kısa cümle · K12 deseni `(?<!\.)claude(?!\.md)` (Tablo D'nin `.claude` satırı dışarıda kalır) · K24 ölçümü `tr -cd '\r'` (Git Bash `grep` CR'yi ayırt etmez) | Denetçi bulguları: 1 yüksek + 3 orta Fable bulgusu (plan / ölçüt / spec kusuru), hiçbiri Sonnet'in gidereceği kusur değildi; düzeltme Koşu 1b ile README'ye taşınır |
| D-G119-15 | Koşu 1b denetimi (`wf_6aa39329-2d5`, 2026-10-29; karar kabul, 2 düşük Fable bulgusu): §4.3 "Destek ve güvenlik bildirimi" satırına "en fazla 2 saat" eklendi (README D7 zaten doğruydu) · "Öne çıkanlar (7)" ve "Özellikler → Personel ve Servis" satırlarında "Excel ile" → "Excel ya da CSV ile" (iki sihirbaz da `DOSYA_KABUL = '.xlsx,.csv'`); README'deki iki karşılık Koşu 2'nin `README.md` kapsamına alındı (dil satırı + bu iki düzeltme; E12 eklenen 4 / silinen 2, E21) · §5 terim sözlüğünde "Genel Durum" → "Genel Bakış" (platform menüsünün gerçek etiketi `kabuk.genelBakis`; Koşu 1 bölme notu) · Koşu 2'de de `README.md` tek gövde Edit'le değişir (D-G119-13) | Denetçi bulguları düşük ciddiyette; README değişikliği ayrı koşu açmak yerine zaten `README.md`ye dokunan Koşu 2'ye katıldı |
| D-G119-16 | Koşu 2 denetimi (`wf_a99a0c3c-f53`, 2026-10-29/30; karar kabul, 1 orta + 4 düşük Fable bulgusu, hepsi ölçüt ya da belge tutarlılığı): plan E15 para birimi deseni `₺\|TRY\|\$[0-9]` zorunlu değişken adı `VITE_SENTRY_DSN`e takılıyordu → `₺\|\bTRY\b\|\$[0-9]` (sözcük sınırı; içerik kusuru yok) · D-G119-6 üst blok sırası §4.1 ile eşitlendi (dil satırı canlı adres satırının hemen ÜSTÜNDE) · §8 özeti E12 ile eşitlendi (4 / 2) · §5 son maddesi "tırnak ya da parantez" (E13 istisnası) · plan E19 metni koşu metniyle eşitlendi | Teslim edilen içerikte kusur yok; iki desen dersi (K12 `.claude`, E15 `SENTRY`): yasak sözcük deseni depo içinde meşru geçen adlara karşı negatif örnekle sınanır |
| D-G119-17 | Koşu 3 (kapanış sonrası, K-G119-5): tek koşu, iki kart — (A) `README.md` + `README.en.md` yalnız Durum cümlesi (satır sayısı 367 / 367 ve CRLF / LF profili değişmez; `README.md` Edit'i satır sonu içermeyen dar `old_string` ile tek Edit, CR sayısı bekçi) · (B) "10 → 11 alt-rota" bayat sayımı kaynağına kadar düzeltilir: teknik-mimari §5.1 `parent` satırı ve §5.3 veli maddesi, `apps/web/src/routes/router.tsx` iki yorum, `apps/web/src/routes/portal/parent/layout.tsx` bir yorum, `apps/web/tests/ui/sidebar.test.tsx` bir `it` başlığı ("on" → "on bir") — kaynak `VELI_ALT_ROTALAR` 11 öğe (`evraklar` G45 ile eklendi, §11.1 #30 zaten 11 diyor); §11.1 #35 "tavan 500 satır / 2 MB" → "tavan dosya başına 2000 satır / 5 MB (G85)" (`IMPORT_DOSYA_SATIR_TAVAN = 2000`, `IMPORT_DOSYA_TAVAN_BYTE = 5 * 1024 * 1024`; 500 parti tavanı satırda zaten var). Davranış değişikliği yok; yorum, belge ve başlık metni | Kullanıcı kararı; belge ile kodun yorumları aynı sayıyı söylemeli — yalnız belgeyi düzeltmek yorumdaki bayat sayıyı bir sonraki okuyucuya bırakırdı. Tek koşu: iki kart bağımsız dosyalara dokunur, paralel koşar |
| D-G119-18 | Koşu 3 denetimi (`wf_b727d76c-44e`, 2026-10-30; karar kabul tur 0, devir 0, 3 Fable bulgusu): (düşük) plan H6'nın ilk değeri 0 yazıyordu, §19 G119 satırı "10 alt-rota" ifadesini tırnak içinde taşıdığından doğrusu 1 — bölme Opus'u kartta düzeltti, plan da düzeltildi (ölçüt kusuru; Sonnet işi doğru) · (orta) §11.1 #35 "şablon (16 sütun, 3 sayfa)" bayat: `IMPORT_ALANLAR` 18 öğe (G88 Servis + Aidat Planı sütunlarını ekledi), "3 sayfa" doğru · (düşük) #35 durum hücresi "exceljs okur, papaparse/CSV YOK" G85'ten beri yanıltıcı: `DOSYA_KABUL = '.xlsx,.csv'`, CSV'yi depo içi `@shared/csv` (`csvAyristir`) okur, papaparse gerçekten yok · Fable tabanı ölçerken §2 bağımlılık tablosu "Excel içe aktarma" satırındaki "CSV kabul edilmez" ifadesini de buldu (aynı sınıf). İkisi H13 ("#35 satırının geri kalanı değişmez") nedeniyle Koşu 3'te düzeltilemedi → **Koşu 3b** (kullanıcı onayı AskUserQuestion 2026-10-30 "Evet, Koşu 3b ile düzelt"): tek dosya `teknik-mimari.md`, iki satır, üç dar Edit; kabul J1–J7. **Koşu 3b sonucu** (`wf_86bb5ea6-08a`, kabul tur 0, devir 0, 1 düşük Fable bulgusu): plan E3 metnindeki "(2026-09-23)" tarihi belgenin "GNN (tarih)" yazımıyla çelişiyordu — G85 kapanışı 2026-09-22 (§19), 23 Eylül G80–G89 sürümünün canlıya çıkış günü; Fable tarihi migration damgasından (`20260923210000`) almıştı → kapanış commit'inde teknik-mimari §2 satırı ve plan metni "(2026-09-22)" yapıldı (Sonnet metni karttaki gibi birebir yazmıştı, işi doğru) | Belge kendi içinde çelişmesin (#35 ilk hücresi "Excel / CSV" derken durum hücresi "CSV YOK" diyordu); satır bazlı kabul ölçütü (H13) bulunan yeni kusuru aynı koşuda düzeltmeyi engeller — doğru davranış, ayrı küçük koşu |

## 4. `README.md` içerik planı

### 4.1 Üst blok (başlık öncesi ve sonrası; birebir)

```markdown
# İLK ADIM PORTAL — Okul Yönetim Sistemi

<p align="center">
  <img src="apps/web/public/og-image.png" alt="İLK ADIM PORTAL — Okul Yönetim Sistemi" width="720">
</p>

![Durum: canlı](https://img.shields.io/badge/durum-canl%C4%B1-2E7D32)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E?logo=supabase&logoColor=white)
![Lisans: tescilli](https://img.shields.io/badge/lisans-tescilli-555555)

Anaokulları için kayıt, kura, yoklama, aidat ve veli iletişimini tek panelde toplayan okul yönetim sistemi.

**Canlı uygulama:** https://ilkadimportal.netlify.app · **Bağlayıcı teknik kaynak:** [teknik-mimari.md](teknik-mimari.md) (kod dokümanla çelişirse ya doküman güncellenir ya kod düzeltilir) · **Çalışma kuralları:** [CLAUDE.md](CLAUDE.md)
```

Kısa açıklama cümlesi 107 karakterdir; GitHub depo açıklaması bu cümlenin aynısı olur (§7). Koşu 2'de
"Canlı uygulama" satırının hemen üstüne dil geçiş satırı eklenir: `> 🇹🇷 Türkçe · 🇬🇧 [English](README.en.md)`.

### 4.2 Bölüm listesi — 17 H2, metinler birebir, sıra sabit

1. `## Bölümler` (içindekiler; 2–17 arası 16 bağlantı, `- [Başlık](#kimlik)` biçiminde, her biri kendi satırında)
2. `## Nedir ve kimin için`
3. `## Öne çıkanlar`
4. `## Nasıl çalışır`
5. `## Özellikler`
6. `## Roller ve yetkiler`
7. `## Veri güvenliği, KVKK ve GDPR`
8. `## Mimari ve teknoloji`
9. `## Abonelik ve paketler`
10. `## Kurulum ve geliştirme`
11. `## Depo yapısı`
12. `## Dağıtım ve dallar`
13. `## Yol haritası ve durum`
14. `## Destek ve güvenlik bildirimi`
15. `## Katkı ve çalışma kuralları`
16. `## Lisans`
17. `## Geçmiş`

GitHub çıpa kimlikleri (küçük harf, boşluk → tire, noktalama atılır): `nedir-ve-kimin-için`, `öne-çıkanlar`,
`nasıl-çalışır`, `özellikler`, `roller-ve-yetkiler`, `veri-güvenliği-kvkk-ve-gdpr`, `mimari-ve-teknoloji`,
`abonelik-ve-paketler`, `kurulum-ve-geliştirme`, `depo-yapısı`, `dağıtım-ve-dallar`, `yol-haritası-ve-durum`,
`destek-ve-güvenlik-bildirimi`, `katkı-ve-çalışma-kuralları`, `lisans`, `geçmiş`. `baglanti-tara.js` bu
kimlikleri aynı kuralla üretir ve her içindekiler bağlantısını ölçer.

"Özellikler" altında 9 H3, metinler birebir, sıra sabit: `### Öğrenci Takibi` · `### İletişim` · `### Muhasebe` ·
`### Personel ve Servis` · `### Yönetim` · `### Veli Portalı` · `### Öğretmen Odası` · `### Platform Yönetimi` ·
`### Her ekranda ortak`. Başka H3 ya da H4 yok.

### 4.3 Bölüm bölüm zorunlu içerik ve kaynak

| Bölüm | Zorunlu içerik | Kaynak |
|---|---|---|
| Nedir ve kimin için | (1) Ne olduğu: anaokulları için web tabanlı okul yönetim sistemi; her okul kendi hesabında yalnız kendi verisini görür ("çok kiracılı" terimi ilk geçişte tek cümleyle açıklanır); kayıt sezonu + günlük işleyiş + mali işler + veli iletişimi tek yerde. (2) Kimin için: özel anaokulları, kreşler ve gündüz bakımevleri; tek ya da çok kampüslü okullar; okul personeli (kurucu, yönetici, öğretmen, muhasebe) ve veliler; teknik bilgi gerekmez, arayüz Türkçe, tarayıcıdan çalışır, kurulum gerekmez. (3) Kullanım alanları (6 madde): kayıt dönemi (ön kayıt formu, kura, kayıt belgeleri) · günlük işleyiş (yoklama, günlük rapor, günlük akış bülteni, sağlık ve ilaç) · mali işler (aidat, dekont, gelir-gider) · personel ve servis · veli iletişimi (mesaj, duyuru, takvim, galeri) · yönetim raporları. (4) `> [!NOTE]` kutusu "Ne değildir": MEB / e-Okul ile resmî bütünleşme yoktur, resmî işlemler ilgili resmî sistemlerde yapılır; sistemdeki kayıtlar okulun kendi idari kayıtlarıdır; çevrim içi ödeme tahsilatı yoktur (yol haritasında) | §1, §11.1, index.html meta, POSITIONING §1–2, §6.2 |
| Öne çıkanlar | 8 madde, her biri 1–2 cümle, kalın baş sözcük: (1) okul başına tam veri yalıtımı — veritabanı düzeyinde satır bazlı erişim kontrolü, her tabloda negatif izolasyon testi; (2) herkese açık ve doğrulanabilir kura — çekimden önce kurallar ve aday listesi kilitlenip taahhüt edilir, rastgelelik herkese açık drand işaretinden alınır, tören sayfası sonucu adım adım yeniden oynatır, veli takip koduyla sonucunu sorgular, PDF tutanak; (3) veli portalı — 12 sayfa, gerçek zamanlı mesajlaşma, mazeret, dekont, rıza ve KVKK talebi; (4) KVKK odaklı tasarım — sürümlü metinler, rıza kayıtları, saklama ve anonimleştirme, veri dışa aktarma, değiştirilemez denetim izi; (5) sade Türkçe arayüz, Gündüz / Gece teması, telefon ve tablette çalışır, klavye ve ekran okuyucu desteği, her ekranda dört durum (yükleniyor / boş / hata / yetkisiz); (6) Yardım Merkezi ve yazı taslakları — açık kaynak Gemma 4 modeli sunucu üzerinden, kişisel veri maskelenir, yazışma saklanmaz; (7) dışa ve içe aktarma — 11 liste ekranında Excel / CSV / PDF, okul veri paketi, personel veri paketi, Excel ya da CSV ile toplu öğrenci ve personel içe aktarma; (8) yönetici araçları — komut kutusu (Ctrl / ⌘ + K), rol bazlı "Yeni" menüsü, bildirim zili, analitik raporlar, çok kampüs desteği | §4, §7.2b, §11.1, nav-items.ts, §16, §7.2y |
| Nasıl çalışır | Mermaid şeması 1 (§4.5) + dört adımın tek cümlelik açıklamaları (giriş ekranındaki metinle aynı dil): Başvuru — başvurular çevrimiçi alınır, okul yönetimince incelenir · Kura — yerleştirme herkese açık kurayla yapılır, sonuç doğrulanabilir · Kayıt — öğrenci kaydı ve ödeme planı oluşturulur, belgeler izlenir · Günlük takip — yoklama, gelişim ve aidat işlenir, veliye anında iletilir. Kurayı kullanmayan okulun doğrudan kayıtla başlayabildiği tek cümle | `AUTH_METIN.marka.adimlar`, §11.1 |
| Özellikler → Öğrenci Takibi | Yoklama (günlük alma, geçmiş, veli mazeret bildirimleri onay kuyruğu, devamsızlık uyarı kuralları ve onay kuyruğu) · Günlük Rapor (çocuk başına, veli okur) · Öğrenciler (kayıt ve detay sekmeleri, Excel ya da CSV ile toplu içe aktarma — dosya başına 2000 satıra kadar, dışa aktarma, acil durum listesi) · Veliler (liste, çocuk bağlama, davet, okul geneli "diğer kişiler" onayı) · Sınıflar (eğitim yılı seçici, öğretmen atama) · Sağlık (kan grubu, alerji, kronik hastalık, ilaç, diyet, acil protokolü — yalnız açık rızayla) · Evrak (belge kataloğu, dört durumlu takip, EK-1 / Öğrenci Bilgi Formu / sözleşme yazdırma, toplu tebligat kaydı) | §11.1 #7–15b, #34–35, konular-yonetici.ts |
| Özellikler → İletişim | Mesajlar (öğretmen–veli gerçek zamanlı sohbet; yöneticiye okul geneli salt okunur Mesaj Merkezi) · Günlük Akış bültenleri (sınıf bazlı, fotoğraflı, okundu bilgisi, eksik rıza kontrolü) · Duyurular (şablon kütüphanesi, hedef kitle, okunma analitiği) · Takvim (okul etkinlikleri, MEB 2026–27 çalışma takvimini okula aktarma) · bildirim zili (bekleyen mazeret / izin / uyarı / geciken fatura / güncellenmesi gereken rıza / okunmamış mesaj ve bülten) | §11.1 #16–17, #32–32a, LAYOUT_METIN.bildirim |
| Özellikler → Muhasebe | Aidat planları ve çocuk bazlı indirim / ek kalemler · fatura üretimi (önizleme ile) ve durum takibi · tahsilat kaydı ve makbuz PDF · veli dekont onay kuyruğu · gelir-gider defteri ve analiz grafikleri (dönem seçici, kalem kataloğu, belge dosyası, Excel defteri) · gecikmiş ödeme hatırlatması taslağı (yapay zekâ; kopyala / yazdır) | §11.1 #24–25d, konular-muhasebe.ts |
| Özellikler → Personel ve Servis | Personel kayıtları ve vardiya planı · personel hesapları ve davetler (yönetici / öğretmen / muhasebe) · Excel ya da CSV ile toplu personel içe aktarma · izin talepleri ve onay (öğretmen kendi talebini açar) · servis güzergâhları ve şoförler (belgeleriyle), öğrenci–güzergâh ataması; öğretmen güzergâhları görür | §11.1 #18–18c, nav-items.ts |
| Özellikler → Yönetim | Kayıt ve Kura: halka açık ön kayıt formu (okul kodu + bot koruması), başvuru sihirbazı, aile grubu / kardeş ve sınıf talebi, yaş grupları, kilit ve taahhüt, tören, asil / yedek / doğrudan yerleşen, onay ve kayda dönüştürme, yedek çağırma, herkese açık tören ve takip sayfası (12 ay), PDF tutanak, şube dağıtımı sihirbazı (dengeli öneri + elle düzeltme) · Raporlar: analitik (yoklama, öğrenci hareketi, iletişim, finans ve kura kartları; dönem ve kampüs filtresi; önceki dönemle karşılaştırma; Excel) + öğretmen ve veli özetleri · Ayarlar: okul bilgileri, kampüsler ve personel ataması, eğitim yılı devri sihirbazı, hesaplar ve davetler, ön kayıt ayarları, belge kataloğu ve sözleşme ek maddeleri, KVKK ve onaylar (rızalar, hukuki metinler, saklama politikası, veli talepleri, okul veri paketi, işlem ve erişim kayıtları), günlük akış ve devamsızlık uyarı ayarları, abonelik, destek talepleri, hesabım (profil, iki aşamalı doğrulama, giriş yöntemi) | §11.1 #26–28c, #33, #36–37c, #18d–20a |
| Özellikler → Veli Portalı | 12 sayfa adıyla: Bugün · Günlük Akış · Mesajlar · Duyurular · Devamsızlık ve Mazeret · Ödemeler (dekont yükleme) · Gelişim Raporları · Sağlık (ilaç kayıtları) · Belgelerim · Onaylar (rızalar, KVKK talepleri, kendi verisini indirme) · Servis · Galeri; artı Yardım Merkezi; birden fazla çocuk için çocuk seçici; telefonda alt gezinme çubuğu | rotalar.ts, nav-items.ts VELI_OGELERI, §11.1 #30 |
| Özellikler → Öğretmen Odası | 7 sekme adıyla: Yoklama (yönlendirme kartı) · Mesajlar · Galeri (fotoğraf / video yükleme, rıza kontrolü) · Günlük Akış · İlaç Takibi · Gelişim Raporu (yapay zekâ taslağı, yayınlama) · Şube Taslakları; öğretmen yalnız atandığı sınıfları görür | teacher.tsx, §11.1 #29a |
| Özellikler → Platform Yönetimi | Ürün sahibi ve operatör ekibi için ayrı panel; menü adlarıyla: Genel Bakış (okul ve abonelik sayaçları, aylık gelir, süresi yaklaşanlar) · Okullar (arama, detay 5 sekme, askıya alma, Excel) · Paketler (fiyat, sınır, özellik) · Talepler (abonelik talepleri; "uygula ve sonuçlandır") · Destek (talep kuyruğu ve yazışma) · Denetim Kayıtları · Duyurular (platform duyurusu ve bakım penceresi) · Eğilimler · Sistem Durumu (sağlık, zamanlanmış işler, depolama) · Oturumlar (destek oturumları) · E-postalar; ayrı giriş sayfası ve zorunlu iki aşamalı doğrulama; destek oturumu: platform yöneticisi gerekçe yazarak açar, en fazla 2 saat, varsayılan olarak salt okunur, yazma okulun onayına bağlı, kayıt altında; şerit yalnız destek veren çalışanın ekranında; okul açık oturumu Ayarlar › Destek sayfasında görür ve sonlandırır | platform-admin/messages.ts `kabuk`, §5.1, §5.4, §11.1 #23–23j, #38 |
| Özellikler → Her ekranda ortak | Komut kutusu (Ctrl / ⌘ + K: sayfa, öğrenci, veli, personel, sınıf, duyuru arama) · rol bazlı "Yeni" hızlı eylem menüsü · bildirim zili · Gündüz / Gece teması · 320–1280 px duyarlı tasarım · klavye ve ekran okuyucu desteği ("İçeriğe atla") · üst çubukta "Bu ekranda yardım" · tek "Dışa aktar" menüsü (Excel / CSV / PDF) · her ekranda dört durum · Türkçe arayüz, metinler tek sözlükten | §9, §11.1 AdminShell / G73 / G84 / G111 notları, CLAUDE.md tasarım sistemi |
| Roller ve yetkiler | Giriş paragrafı: 5 rol + platform yöneticisi bayrağı; kimse kendi kendine bir okula katılamaz, davet bağlantısı tek kullanımlık ve 7 gün geçerli; Kurucu kendisi kaydolur; e-posta doğrulama zorunlu; isteğe bağlı Google ile giriş; isteğe bağlı iki aşamalı doğrulama (platform ekibinde zorunlu). Tablo R1 (§4.4) birebir. Tablo R2 (§4.4) birebir + açıklama satırı "✅ tam yetki · — yetki yok · metin: sınırlı kapsam". Kapanış notu: yetkiler veritabanında satır bazlı erişim kontrolü ve sunucu işlevlerinde zorlanır; menüde gizleme yalnız kolaylıktır | §5.1–5.3, permissions.ts |
| Veri güvenliği, KVKK ve GDPR | Giriş cümlesi birebir: "İLK ADIM PORTAL, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun (KVKK) ve Avrupa Birliği Genel Veri Koruma Tüzüğü'nün (GDPR) temel ilkeleri gözetilerek tasarlanmıştır; aşağıdaki tablo her ilkenin üründeki somut karşılığını verir." Tablo K (§4.4) birebir. "Çocuk verisi" paragrafı: sağlık ve fotoğraf için ayrı açık rıza, rıza yoksa yükleme ve basım engellenir; yapay zekâ araçlarına çocuk kişisel verisi otomatik gömülmez, ekranda "kişisel veri yazmayın" uyarısı. `> [!IMPORTANT]` kutusu birebir: "Bu bölüm hukuki tavsiye değildir. Hukuki metinler sürümlüdür ve hukukçu incelemesine tabidir; metinler ve sürümler [legal/README.md](legal/README.md) ile uygulama içindeki KVKK ve Onaylar ekranında izlenir." "Uyumludur" / "tam uyumlu" / "sertifikalı" ifadeleri YOK | §16, legal/README.md, K-G119-3 |
| Mimari ve teknoloji | Üç cümle: Netlify yalnız statik dosyaları sunar; veri, kimlik ve iş kuralları Supabase'dedir; yazma işlemleri Edge Function ("sunucuda çalışan küçük işlev" ilk geçişte açıklanır) üzerinden tek veritabanı işlemiyle yapılır, satır bazlı erişim kontrolü ikinci bariyerdir. Mermaid şeması 2 (§4.5). Tablo T (§4.4) birebir. "Kalite güvencesi" paragrafı (D-G119-11): Ekim 2026 itibarıyla 260'tan fazla migration, 140'tan fazla pgTAP test dosyası (kiracı yalıtımı negatif testleri dahil), 500'ün üzerinde birim ve bekçi test dosyası, 36 uçtan uca senaryo dosyası; her değişiklikte lint, tip denetimi, testler, build, giriş yükü bütçesi (296 KB) ve güvenlik başlıkları kapısı; bekçi testleri tasarım sistemini, izin matrisi paritesini ve satır numaralı atıf yasağını korur | §2, §3, §12, CLAUDE.md |
| Abonelik ve paketler | Tablo P (§4.4) birebir + dört cümle: tüm ücretli paketlerde tüm modüller açık, fark öğrenci sınırı ve günlük yapay zekâ istek hakkı · aylık ya da yıllık dönem · fiyatlar uygulama içindeki Abonelik sayfasında, README fiyat tutmaz · ödeme havale / EFT ile: okul talebi gönderir, işletmeci ödeme bilgisini e-postayla iletir, ödeme ulaşınca panelden uygulanır; çevrim içi ödeme yol haritasında. Deneme bitince uygulama kilitlenir, destek ve abonelik sayfaları açık kalır | §6.1, §6.2 |
| Kurulum ve geliştirme | Gereksinimler: Node 24, npm, Docker Desktop (yerel Supabase için), Git. Komut bloğu (birebir §4.6). Tablo E (§4.4). Kalite kapıları listesi (`npm run lint` · `npm run typecheck` · `npm run test` · `npm run build` · `npm run check:bundle` · `npm run check:headers` — hepsi `apps/web` içinde; `npm run test:e2e` yerel yığın ister; repo kökünde `npx -y supabase@2.122.0 test db`). Uyarı: Supabase CLI sürümü pinlidir, pinsiz `npx supabase` yerel yığının davranışını değiştirebilir. Sunucu gizli anahtarlarının listesi `docs/runbooks/restore.md`'de | mevcut README, .env.example, package.json, CLAUDE.md |
| Depo yapısı | Tablo D (§4.4) birebir + `docs/README.md` bağlantısı | mevcut README, docs/README.md |
| Dağıtım ve dallar | Yalnız `main` (varsayılan, canlı) ve `dev` (tek çalışma dalı); özellik dalı açılmaz. CI (`saas-ci.yml`, her push ve PR): lint → tip denetimi → Edge Function tip denetimi (Deno) → vitest → canlı benzeri build → DSN'li build + giriş yükü bütçesi → pgTAP; `dev` push'unda yeşil CI uçtan uca testleri (`saas-e2e.yml`) tetikler. Deploy (`saas-deploy.yml`, yalnız `main`'e merge): Supabase bağlantı kontrolü → HTTPS denetimi → kapılar → `db push --linked` (migration'lar yalnız buradan uygulanır) → Edge Function dağıtımı → Netlify statik yayın (Netlify otomatik build kapalı) | workflows, §12 |
| Yol haritası ve durum | Durum: canlı — 2026-08-04'ten beri bir okulda üretimde, aktif geliştirme (K-G119-5: "ikinci okul henüz yok" cümlesi yok). Açık adımlar: özel alan adı + e-posta sağlayıcısı (deneme süresi e-postaları buna bağlı), hukuki metinlerin hukukçu incelemesi, README ekran görüntüleri (ayrı iş). Sürümler: v1.2 web uygulaması bildirimleri (PWA push) · v1.3 çevrim içi ödeme (iyzico), otomatik yenileme, fatura · v2.0 çok şubeli zincirler, karne, markalı sürüm (white-label), rol özelleştirme. Kural: "her sürüm, onu isteyen ödeme yapan bir müşteri olduğunda başlar" | §15.1, CLAUDE.md Hesap/altyapı |
| Destek ve güvenlik bildirimi | Kanallar: Yardım Merkezi (uygulama içi, her rol) · Ayarlar › Destek (okul yöneticileri; abonelik süresi dolsa da açık) · platform ekibi destek oturumu (gerekçeyle açılır, süreli (en fazla 2 saat), varsayılan olarak salt okunur, yazma okulun onayıyla; okul oturumu Ayarlar › Destek sayfasında görür ve sonlandırır; şerit destek veren çalışanın ekranında) · e-posta: uygulamanın hukuki sayfalarındaki destek adresi. Alt başlık "Güvenlik açığı bildirimi" (H3 DEĞİL, kalın satır): bulguyu kamuya açıklamadan aynı destek adresine "Güvenlik" konu satırıyla iletin; yanıt alınana dek paylaşmayın; yanıt süresi taahhüdü YAZILMAZ | §11.1 #20a, §16 ihlal planı, D-G119-2 |
| Katkı ve çalışma kuralları | Kapalı geliştirme: dış pull request kabul edilmez; hata ve öneriler uygulama içi destek kanalından. Depo içi kurallar: `CLAUDE.md` + `teknik-mimari.md` (tek doğru kaynak); dallar `dev` / `main`; Conventional Commits, gövde Türkçe; tasarım sistemi dışında ham bileşen ve renk yok; yeni tablo RLS ve negatif izolasyon testi olmadan bitmiş sayılmaz; arayüz metinleri tek sözlükten. Bakımcı: depo sahibi (GitHub `kariazep`) | CLAUDE.md |
| Lisans | En çok üç kısa cümle: tescilli yazılım, tüm hakları saklıdır; kopyalama, dağıtım ve türev çalışma yazılı izne tabidir; tam metin [LICENSE](LICENSE). Üçüncü taraf bağımlılıklar kendi lisanslarına tabidir | §6 |
| Geçmiş | Mevcut paragrafın kısaltılmışı: 2026-07-27'de Firestore tabanlı tek okul uygulamasından çok kiracılı Supabase SaaS'a geçildi; eski uygulama 2026-08-04'te tamamen söküldü, verisi simülasyondu, gerçek kişi verisi taşımıyordu; kaynağı git geçmişinde | §20, mevcut README |

### 4.4 Sabit tablolar (Sonnet birebir kopyalar; yalnız yazım hatası düzeltebilir)

**Tablo R1 — Roller**

| Rol | Ekrandaki adı | Kim | Sisteme girişi | Yetki alanı |
|---|---|---|---|---|
| `owner` | Kurucu | Okul sahibi ya da müdür | Kendisi kaydolur: e-posta doğrulama → okul kurulum sihirbazı → 30 günlük deneme | Okulun tamamı: tüm modüller, abonelik ve paket talepleri, personel hesapları, KVKK yönetimi, işlem ve erişim kayıtları. Her okulda en az bir Kurucu bulunur ve silinemez |
| `admin` | Yönetici | Müdür yardımcısı, sekreter | Yalnız davetle | Kurucuyla aynı operasyonel yetkiler; abonelik yönetimi ile işlem ve erişim kayıtları dışında |
| `teacher` | Öğretmen | Sınıf öğretmeni | Yalnız davetle | Yalnız atandığı sınıflar: yoklama, günlük rapor, günlük akış bülteni, sağlık notları, evrak, veli mesajlaşması, ilaç kaydı, gelişim raporu; Öğretmen Odası |
| `accounting` | Muhasebe | Muhasebe personeli | Yalnız davetle | Aidat planları, faturalar, tahsilat, dekont onayı, gelir-gider, ödeme hatırlatmaları; öğrencileri yalnız ad, sınıf ve veli iletişimiyle sınırlı dar listede görür |
| `parent` | Veli | Çocuğun velisi | Çocuk kaydı üzerinden davetle | Yalnız kendi çocuğu: 12 sayfalık veli portalı; mazeret bildirme, dekont yükleme, rıza verme, KVKK talebi, öğretmenle mesajlaşma |
| Platform yöneticisi (bayrak, rol değil) | Platform Yönetimi | Ürün sahibi ve operatör ekibi | Ayrı giriş sayfası, zorunlu iki aşamalı doğrulama | Tüm okulların abonelikleri, paketler, talepler, destek, denetim kayıtları, platform duyuruları; okul verisine yalnız süreli (en çok 2 saat), varsayılan olarak salt okunur ve kayıt altındaki destek oturumuyla; yazma okulun onayına bağlıdır |

**Tablo R2 — Yetki matrisi (özet)** — açıklama satırı: ✅ tam yetki · — yetki yok · metin: sınırlı kapsam

| İşlem | Kurucu | Yönetici | Öğretmen | Muhasebe | Veli |
|---|---|---|---|---|---|
| Okul ayarları, kampüsler, eğitim yılı devri | ✅ | ✅ | — | — | — |
| Abonelik ve paket talepleri | ✅ | — | — | — | — |
| Personel daveti ve rol atama | ✅ | ✅ | — | — | — |
| Öğrenci kaydı ekleme, düzenleme, toplu içe aktarma | ✅ | ✅ | — | — | — |
| Öğrenci listesi ve detayı | ✅ | ✅ | kendi sınıfı | dar liste | kendi çocuğu |
| Sınıf oluşturma ve öğretmen atama | ✅ | ✅ | görüntüler | — | — |
| Yoklama alma | ✅ | ✅ | kendi sınıfı | — | görüntüler |
| Günlük rapor ve günlük akış bülteni | ✅ | ✅ | kendi sınıfı | — | okur |
| Duyuru yayınlama | ✅ | ✅ | kendi sınıfı | — | okur |
| Veli bilgisi görüntüleme | ✅ | ✅ | kendi sınıfı | yalnız birincil veli iletişimi | kendisi |
| Sağlık ve özel durum notları | ✅ | ✅ | kendi sınıfı | — | kendi çocuğu |
| İlaç kaydı ve gelişim raporu yazma | görüntüler | görüntüler | ✅ | — | okur |
| Mesajlaşma | okul geneli, salt okuma | okul geneli, salt okuma | kendi sınıfının velileriyle | — | öğretmenle |
| Aidat planı, fatura, tahsilat, dekont onayı | ✅ | ✅ | — | ✅ | kendi ödemeleri, dekont yükleme |
| Gelir-gider analizi ve ödeme hatırlatması | ✅ | ✅ | — | ✅ | — |
| Kura, ön kayıt, şube dağıtımı | ✅ | ✅ | — | — | — |
| Evrak takibi ve kayıt belgeleri | ✅ | ✅ | kendi sınıfı | — | kendi çocuğunun belgeleri, okuma |
| Personel, vardiya, izin ve servis yönetimi | ✅ | ✅ | görüntüler; kendi izin talebi | — | servis bilgisi |
| Yazı taslağı araçları (yapay zekâ) | ✅ | ✅ | gelişim raporu ve resmî yazı taslağı | ödeme hatırlatması taslağı | — |
| Yardım Merkezi soru hakkı | günde 20 | günde 20 | günde 20 | günde 20 | günde 10 |
| KVKK yönetimi: rızalar, hukuki metinler, saklama, veli talepleri | ✅ | ✅ | — | — | kendi talebini açar |
| İşlem ve erişim kayıtları | ✅ | — | — | — | — |

**Tablo K — İlke → üründeki karşılığı**

| İlke (KVKK m.4 · GDPR m.5) | Üründeki karşılığı |
|---|---|
| Hukuka uygunluk ve şeffaflık | Okul aydınlatma metni ve açık rıza metinleri okul başına sürümlü tutulur; platform aydınlatma metni ve kullanım koşulları herkese açık sayfalarda yayımlanır; kayıt ve davette onay zorunludur, onay kaydı sürüm, kanal ve tarihle saklanır |
| Açık rıza (özel nitelikli veri) | Sağlık bilgisi ve fotoğraf için ayrı açık rıza; rıza yoksa fotoğraf yüklenemez, sağlık alanları belgelere basılmaz; metin sürümü değişince eski rıza "güncellenmeli" sayılır ve veli portalından tek tıkla yenilenir |
| Amaçla sınırlılık ve veri minimizasyonu | Öğretmen yalnız kendi sınıfını, veli yalnız kendi çocuğunu, muhasebe yalnız ad, sınıf ve veli iletişiminden oluşan dar listeyi görür; kimlik numarası listelerde maskelenir ve her açık görüntüleme erişim kaydına yazılır; yapay zekâ sağlayıcısına gitmeden kimlik numarası, telefon, IBAN ve e-posta maskelenir, yazışma saklanmaz |
| Saklama süresinin sınırlanması | Ayrılan çocuğun verisi okulun belirlediği süre sonunda zamanlanmış işle anonimleştirilir ya da silinir; yerleşmeyen kura başvuruları dönem sonunda anonimleştirilir; herkese açık kura sayfası çekimden 12 ay sonra kapanır; erişim kayıtlarının saklama süresi tanımlıdır |
| İlgili kişinin hakları (KVKK m.11 · GDPR m.15–20) | Veli portalından silme ve düzeltme talebi açılır, okul sonuçlandırır ve not düşer; veli kendi verisini indirir; personel kendi veri paketini alır; okul tüm verisini Excel paketi olarak dışa aktarır; KVKK başvuru formu depoda |
| Bütünlük ve gizlilik | Her okulun verisi veritabanı düzeyinde satır bazlı erişim kontrolüyle ayrılır ve negatif testlerle doğrulanır; iş kuralları sunucuda çalışır; yalnız HTTPS, güvenlik başlıkları ve içerik güvenliği politikası; zorunlu e-posta doğrulama, isteğe bağlı iki aşamalı doğrulama (platform ekibinde zorunlu), bot koruması; gizli anahtarlar yalnız sunucuda |
| Hesap verebilirlik | Değiştirilemez işlem kaydı; kişisel veri görüntülemeleri erişim kaydına yazılır; dışa aktarmalar kayda geçer; platform ekibinin destek oturumu gerekçeyle açılır, en fazla iki saat sürer, varsayılan olarak salt okunurdur, yazma okulun onayına bağlıdır, okul oturumu görür ve sonlandırabilir; oturum işaretlenir ve kaydedilir |
| Veri ihlali müdahalesi (KVKK m.12 · GDPR m.33) | Yazılı olay planı: oturumları sonlandır → destek oturumlarını kapat → etkiyi işlem kaydından çıkar → etkilenen okulları ve gerekiyorsa Kişisel Verileri Koruma Kurulu'nu 72 saat içinde bilgilendir |
| Veri yeri ve yurt dışı aktarım | Veritabanı ve dosyalar Avrupa Birliği içinde (Frankfurt) barındırılır; hata izleme kayıtları AB bölgesinde ve kişisel veriden arındırılmış; Google ile giriş ve yapay zekâ sağlayıcısı aydınlatma metinlerinde yurt dışı aktarım olarak açıkça yazılır |
| Roller | Okul veri sorumlusu, platform veri işleyen; hesap sahibinin kendi hesap verisinde platform veri sorumlusu; her okulla veri işleme sözleşmesi öngörülür |

**Tablo P — Paketler**

| Paket | Öğrenci sınırı | Personel | Not |
|---|---|---|---|
| Deneme | 30 | 5 | 30 gün, tüm özellikler; okul hesabı açılınca kendiliğinden başlar |
| Başlangıç | 25 | sınırsız | |
| Standart | 50 | sınırsız | |
| Gelişmiş | 100 | sınırsız | |
| Pro | 150 | sınırsız | |
| Kurumsal | sınırsız | sınırsız | teklif usulü |

**Tablo T — Teknoloji yığını**

| Katman | Seçim |
|---|---|
| Arayüz | React 19 · TypeScript (strict) · Vite 8 (Rolldown) · Tailwind CSS 4 (token tabanlı iki tema) · Radix UI · TanStack Query · React Hook Form + zod · React Router 8 · date-fns · lucide-react · sonner · recharts (yalnız analitik parçasında) |
| Veri ve sunucu | Supabase: Postgres + satır bazlı erişim kontrolü (RLS) · Auth (e-posta, Google, TOTP) · Edge Functions (Deno) · Storage · Realtime (yalnız mesajlaşma) · pg_cron zamanlanmış işler |
| Yapay zekâ | Gemma 4 (`gemma-4-26b-a4b-it`, Apache 2.0) — Gemini API üzerinden, yalnız sunucu tarafı vekil; anahtar tarayıcıya inmez |
| Kura rastgeleliği | drand herkese açık rastgelelik işareti + taahhüt zinciri (commit–reveal) |
| Belgeler | pdf-lib (Edge Function'da PDF) · exceljs (Excel içe ve dışa aktarma) |
| Yayın ve işletim | Netlify (yalnız statik) · GitHub Actions (CI, deploy, e2e) · Sentry (AB bölgesi) · Cloudflare Turnstile · Resend (alan adı sonrası) |
| Test | Vitest + Testing Library · Playwright · pgTAP |

**Tablo D — Depo yapısı**

| Dizin | İçerik |
|---|---|
| `apps/web` | React 19 + Vite + Tailwind v4 istemcisi (ürünün tamamı) |
| `packages/shared` | Ortak TypeScript modülleri (`@shared/*` takma adıyla tüketilir): şemalar, izin matrisi, kura motoru |
| `supabase` | Migration'lar, Edge Function'lar, pgTAP testleri |
| `emails` · `legal` | E-posta şablonları (TR) ve KVKK belgeleri (başvuru formu, olay planı) |
| `docs/superpowers` | Aşama spec'leri ve uygulama planları |
| `docs/audit` | Denetim ve aşama / seri kapanış raporları |
| `docs/plans` | Onaylı uygulama planları |
| `docs/gorev-kartlari` | Görev kartları |
| `docs/runbooks` | Operasyon yordamları (ör. `restore.md`) |
| `docs/arsiv` | Yürürlükten kalkmış belgeler |
| `.github/workflows` | CI + deploy + elle tetiklenen e2e |
| `.claude` | Geliştirme ortamı ayarları ve yardımcı denetim betikleri (ürün kodu değildir) |

**Tablo E — İstemci ortam değişkenleri (`apps/web/.env.example`)**

| Değişken | Zorunlu | Ne işe yarar |
|---|---|---|
| `VITE_SUPABASE_URL` | evet | Supabase proje adresi (yerelde `supabase status` çıktısı) |
| `VITE_SUPABASE_ANON_KEY` | evet | Supabase herkese açık anahtarı |
| `VITE_SENTRY_DSN` | hayır | Hata izleme; boşsa Sentry hiç yüklenmez |
| `VITE_DEPLOY_SHA` | hayır | Yayın sürüm damgası (deploy iş akışı doldurur) |
| `VITE_TURNSTILE_SITE_KEY` | hayır | Cloudflare Turnstile bot koruması; boşsa bileşen hiç çizilmez |
| `VITE_GOOGLE_GIRIS` | hayır | `1` ise "Google ile devam et" düğmesi görünür |

### 4.5 Şemalar (mermaid, birebir)

Şema 1 — "Nasıl çalışır":

```mermaid
flowchart LR
  A["Başvuru<br/>halka açık ön kayıt formu"] --> B["Kura<br/>herkese açık, doğrulanabilir çekim"]
  B --> C["Kayıt<br/>öğrenci, veli, belgeler, ödeme planı"]
  C --> D["Günlük takip<br/>yoklama, rapor, mesaj, aidat"]
  D --> E["Veli portalı<br/>anında bilgilendirme"]
```

Şema 2 — "Mimari ve teknoloji":

```mermaid
flowchart TB
  B["Tarayıcı — React uygulaması (Netlify)"]
  B -->|"oturum"| AUTH["Supabase Auth"]
  B -->|"okuma — satır bazlı erişim kontrolü"| REST["PostgREST"]
  B -->|"yazma ve iş kuralları"| EF["Edge Functions"]
  REST --> PG[("Postgres + RLS")]
  EF --> PG
  EF --> STO[("Storage — fotoğraf ve belgeler")]
  EF --> AI["Gemma 4 (Gemini API)"]
  EF --> DR["drand — kura rastgeleliği"]
  B --> OBS["Sentry (AB)"]
  EF --> OBS
```

### 4.6 Kurulum komut bloğu (birebir)

```bash
cd apps/web && npm ci                 # bağımlılıklar (kökte package.json YOKTUR)
cp .env.example .env                  # VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY değerlerini doldurun
cd ../.. && npx -y supabase@2.122.0 start   # repo KÖKÜNDE — yerel Postgres + Auth + Edge Runtime (Docker gerekir)
cd apps/web && npm run dev            # http://localhost:5173
```

### 4.7 Dil ve üslup kuralları

- Hedef okuyucu iki kişidir: teknik olmayan okul yöneticisi (ürün bölümleri) ve projeyi devralacak geliştirici
  (kurulum, mimari, dağıtım). Ürün bölümlerinde her teknik terim ilk geçişte tek cümleyle açıklanır (çok
  kiracılı, RLS / satır bazlı erişim kontrolü, Edge Function, migration, iki aşamalı doğrulama, PWA).
- Kısa cümle, etken çatı, abartı sıfat yok. POSITIONING yasak listesi geçerli: "MEB onaylı / entegre",
  "e-Okul ile entegre", "banka seviyesi güvenlik", "askerî düzey", "resmî kayıt sistemi" YAZILMAZ. "KVKK
  uyumludur" / "tam uyumlu" / "sertifikalı" YAZILMAZ (K-G119-3). SMS / WhatsApp hiç anılmaz (kanal yok).
  Fiyat yazılmaz. Claude / ajan kadrosu anlatımı yok (K-G119-4; `CLAUDE.md` dosya adı bağlantı olarak geçer).
- Satır numaralı atıf yok (G107). Depo içi bağlantılar göreli. Tablolarda kod aralığındaki dikey çizgi `\|`.
- Türkçe yazım: "ve" bağlacıyla başlık ("Personel ve Servis"), "&" yalnız uygulama etiketi aktarılırken.
- Uzunluk hedefi 260–380 satır; her özellik maddesi tek satır (≤ 2 cümle).

## 5. `README.en.md` (Koşu 2)

- Kabul edilmiş `README.md`nin birebir yapısal karşılığı: 17 H2, 9 H3, aynı tablolar (satır sayısı eşit),
  aynı iki mermaid şeması (etiketler İngilizce), aynı bağlantılar (dış adresler aynen; depo içi yollar aynen),
  aynı rozetler (etiket metinleri İngilizce: `status-live`, `License-proprietary`), aynı afiş.
- H2 metinleri sabit, sırayla: `## Contents` · `## What it is and who it is for` · `## Highlights` ·
  `## How it works` · `## Features` · `## Roles and permissions` · `## Data protection, KVKK and GDPR` ·
  `## Architecture and technology` · `## Subscription and plans` · `## Setup and development` ·
  `## Repository layout` · `## Deployment and branches` · `## Roadmap and status` ·
  `## Support and security reporting` · `## Contributing and working rules` · `## License` · `## History`.
  H3: `### Student tracking` · `### Communication` · `### Accounting` · `### Staff and transport` ·
  `### Administration` · `### Parent portal` · `### Teachers' Room` · `### Platform administration` ·
  `### Shared across every screen`.
- Kısa açıklama birebir: "School management system for kindergartens: enrolment, lottery, attendance, fees and
  parent communication in one panel."
- Dil geçiş satırları: `README.en.md` üstüne `> 🇬🇧 English · 🇹🇷 [Türkçe](README.md)`; `README.md`ye
  (aynı koşuda, tek satır) `> 🇹🇷 Türkçe · 🇬🇧 [English](README.en.md)`.
- Terim sözlüğü (ilk geçişte parantez içinde Türkçe arayüz etiketi verilebilir):

| Türkçe | İngilizce |
|---|---|
| Kurucu / Yönetici / Öğretmen / Muhasebe / Veli | Owner / Administrator / Teacher / Accounting / Parent (guardian) |
| aidat · dekont · gelir-gider | tuition fee · payment receipt · income and expenses |
| kura · ön kayıt · asil / yedek | enrolment lottery (draw) · pre-registration · main list / waiting list |
| yoklama · mazeret · devamsızlık uyarısı | attendance · absence notice · absence alert |
| günlük rapor · günlük akış bülteni · gelişim raporu | daily report · daily feed bulletin · development report |
| evrak · kayıt belgeleri · sözleşme | documents · enrolment forms · contract |
| kampüs · şube dağıtımı · eğitim yılı devri | campus · class distribution · academic year rollover |
| Öğretmen Odası · Yardım Merkezi · Platform Yönetimi · Genel Bakış | Teachers' Room · Help Center · Platform Administration · Overview |
| KVKK · Kişisel Verileri Koruma Kurulu | Turkish Personal Data Protection Law No. 6698 (KVKK) · Turkish Data Protection Authority |
| MEB · e-Okul | Ministry of National Education (MoNE) · Turkey's official school information system |
| destek oturumu · denetim izi · işlem ve erişim kayıtları | support session · audit trail · activity and access logs |

- Komutlar, dosya yolları, değişken adları ve ürün adı (İLK ADIM PORTAL) değişmez. Türkçe bağlaç / edat
  (için, ile, veya, ve) İngilizce metinde kalmaz; yalnız tırnak ya da parantez içindeki arayüz etiketleri (ilk geçişte) Türkçe olabilir; tek istisna "Google ile devam et" etiketindeki "ile" (E13).

## 6. `LICENSE` (birebir; LF; uzantısız)

```text
İLK ADIM PORTAL — Tescilli Yazılım Lisansı

Telif Hakkı © 2026 Ömer Koçak. Tüm hakları saklıdır.

Bu depodaki kaynak kod, veritabanı şemaları, belgeler, tasarım varlıkları ve
diğer tüm içerik telif hakkı ve ilgili mevzuatla korunmaktadır. Hak sahibinin
önceden alınmış yazılı izni olmaksızın bu içeriğin tamamı ya da bir bölümü
kopyalanamaz, çoğaltılamaz, değiştirilemez, dağıtılamaz, yayımlanamaz, alt
lisansla verilemez, satılamaz ya da türev çalışma üretmek için kullanılamaz.

Bu depoya erişim izni hiçbir lisans ya da kullanım hakkı doğurmaz. Üçüncü taraf
bağımlılıklar kendi lisanslarına tabidir.

----------------------------------------------------------------------

İLK ADIM PORTAL — Proprietary Software License

Copyright © 2026 Ömer Koçak. All rights reserved.

The source code, database schemas, documentation, design assets and all other
content in this repository are protected by copyright and related laws. No part
of this content may be copied, reproduced, modified, distributed, published,
sublicensed, sold or used to create derivative works without the prior written
permission of the copyright holder.

Access to this repository grants no license or right of use. Third-party
dependencies remain subject to their own licenses.
```

Hak sahibi adı D-G119-8: kullanıcı doğrular; farklıysa iki satır değişir.

## 7. GitHub depo bilgileri (Fable, Görev 3; `README.md` kabul edildikten sonra)

```bash
gh repo edit kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi \
  --description "Anaokulları için kayıt, kura, yoklama, aidat ve veli iletişimini tek panelde toplayan okul yönetim sistemi." \
  --homepage "https://ilkadimportal.netlify.app" \
  --add-topic react --add-topic typescript --add-topic vite --add-topic tailwindcss \
  --add-topic supabase --add-topic postgresql --add-topic edge-functions --add-topic netlify \
  --add-topic saas --add-topic multi-tenant --add-topic kindergarten --add-topic preschool \
  --add-topic school-management --add-topic kvkk --add-topic gdpr
gh repo view --json description,homepageUrl,repositoryTopics
```

Depo özel kaldığı için konu etiketleri keşif sağlamaz; açıklama ve ana sayfa depo başlığında görünür.

## 8. Kabul ölçütleri (özet — ölçülebilir tam liste planda)

Koşu 1: 17 H2 (metinler birebir) · 9 H3 · 16 içindekiler bağlantısı · `baglanti-tara.js` kırık 0 ·
`tablo-tara.js` FAZLA 0 ve kod aralığı 0 · satır-atıf belgeler `isaretsiz 0` · yasak ifade grep'leri 0 ·
fiyat 0 · SMS / WhatsApp 0 · Claude / Fable / Opus / Sonnet 0 (yalnız `CLAUDE.md` bağlantısı) · 5 rozet · 2 mermaid ·
afiş 1 · "Ekim 2026" ≥ 1 · satır sonu tek tip · LICENSE iki dil + LF · `git diff --name-only` yalnız `README.md`,
yeni dosya yalnız `LICENSE`. Koşu 2: aynı yapısal sayılar `README.en.md`de · her iki dosyada kırık 0 · dil geçiş
satırları · `README.md` diff eklenen 4 silinen 2 (dil satırı + boş satır; iki "Excel ya da CSV" satırı — D-G119-15) · Türkçe bağlaç 0 · "Personal Data Protection" ≥ 1.

## 9. Riskler ve inceleme odağı

1. **GitHub çıpa kimliği uyuşmazlığı** (Türkçe başlıklar): `baglanti-tara.js` GitHub kuralını uygular; H2'de "İ"
   yasağı (D-G119-4) ikinci sigorta.
2. **Olgu kayması** (README'nin teknik-mimari ile çelişmesi — ör. SMS kanalı, MEB bütünleşmesi, "uyumludur"
   iddiası, fiyat): yasak ifade grep'leri + denetçinin §4.3 kaynak sütunuyla 10 olgu kontrolü.
3. **CRLF / tüm gövde Edit kazası**: satır sonu tek tipliği (`tr -cd '\r' < README.md | wc -c` ya 0 ya `wc -l`; Git Bash `grep` CR'yi ayırt etmez) + `git diff --stat`
   okunur çıktı; LICENSE ve README.en.md LF.
4. **İngilizce sürümün yapısal sapması**: H2 / H3 / tablo satırı / bağlantı / mermaid sayıları eşitlik ölçütü.
5. **Hukuki aşırı iddia**: K-G119-3 (a) cümlesi birebir; "uyumludur / tam uyumlu / sertifikalı" grep 0; IMPORTANT
   kutusu zorunlu.

## 10. Kapsam dışı ve sonraki işler

- Ekran görüntüleri (K-G119-2): ayrı iş — yerel Supabase + örnek veri, 6–8 ekran, `docs/gorseller/`; README'ye
  "Ekran görüntüleri" alt bölümü o işte eklenir.
- `SECURITY.md`, `CONTRIBUTING.md`: istenirse ayrı iş.
- Alan adı alınınca: README'deki canlı adres ve destek anlatımı güncellenir (G118 SEO işiyle birlikte).
- Kullanıcı LICENSE hak sahibi adını doğruladı (2026-10-30, K-G119-6; D-G119-8 kapandı); öğretmen sağlık kaydı istenen
  davranış (K-G119-7); `dev`'e push 2026-10-30 (K-G119-8).
- Koşu 1 denetiminde görülen kapsam dışı bayat sayımlar (§11.1 #35 tavanı, "10 alt-rota") K-G119-5 ile Koşu 3'te
  giderildi (D-G119-17); Koşu 3 denetiminin bulduğu #35 "16 sütun" / "papaparse/CSV YOK" ve §2 "CSV kabul edilmez"
  ifadeleri Koşu 3b'de (D-G119-18); artık açık kalem değildir.
