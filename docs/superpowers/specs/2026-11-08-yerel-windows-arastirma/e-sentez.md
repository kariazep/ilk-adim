# Görev E — Sentez: İLK ADIM PORTAL'ı yerel Windows uygulamasına dönüştürme

| | |
|---|---|
| **Tarih** | 2026-11-08 (araştırma turu) |
| **Depo / dal / HEAD** | `E:/Proje/Kayıt` · `dev` · `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e` |
| **Statü** | **YALNIZ ARAŞTIRMA — depo salt-okunur kaldı.** Depoda hiçbir dosya değiştirilmedi ya da oluşturulmadı; `npm install`, build, `db reset`, vitest, tsc koşulmadı. Sentezin başında ve sonunda `git --no-optional-locks status --porcelain` boş. |
| **Girdiler** | `a-rol-islev-matrisi.md` (Görev A), `b-web-bulut-abonelik-envanteri.md` (B), `c-veri-erisimi-tasinabilirlik.md` (C), `d-masaustu-teknoloji.md` (D) — dördü de baştan sona okundu. Kritik sayı ve iddialardan **27 örnek kodda yeniden ölçüldü** (Ek-1); çelişkilerde kod esas alındı (§9). |
| **Okur** | Yazılımcı olmayan ürün sahibi + sonraki planlama turunun teknik ajanları |

**Okuma kılavuzu.** `[A §2]` = kaynak raporun bölümü. **DOĞRULANMALI** = kanıt eksik, deneme ya da ölçüm gerekir. **TAHMİN** = ölçülmemiş kestirim. **🔒** = yalnız sizin yapabileceğiniz adım (hesap, parola, ödeme, hukuk, canlı veri). Kararlar `K-01…K-15` (§7), teknik deneme kapıları `DK-1…DK-12` (§2.5) diye adlandırıldı; kaynak raporlardaki farklı numaralar §7.0'daki tabloyla eşlenir.

**Kısa sözlük** (her terim metinde ilk geçtiği yerde de açıklanır):

- **Supabase:** Bugünkü bulut altyapısı — veritabanı, giriş, dosya deposu ve küçük sunucu programları tek hizmette.
- **PostgreSQL (Postgres):** Verilerin tutulduğu veritabanı programı. Bugün bulutta çalışıyor; önerilen yolda bilgisayarınızın içinde çalışacak.
- **PostgREST:** Veritabanını, uygulamanın bugün konuştuğu "web adresi diline" çeviren küçük hazır program.
- **Electron:** Bugünkü ekranları bir Windows programının içinde açan masaüstü çerçevesi; içinde kendi tarayıcı motoru (Chromium) ve Node.js (tarayıcı dışında JavaScript çalıştıran ortam) gelir.
- **Yan süreç (sidecar):** Ana programla birlikte arka planda çalışan yardımcı program (ör. `postgres.exe`).
- **Edge Function (EF):** Bulutta çalışan küçük sunucu programı (bugün 26 tane).
- **SQL işlevi / RPC:** Veritabanının içinde yazılmış, adıyla çağrılan iş kuralı (ör. `save_attendance`).
- **RLS (satır bazlı erişim kuralı):** Veritabanının "bu satırı kim görebilir" kararını kendisinin verdiği kurallar.
- **Migration:** Veritabanı yapısını sırayla değiştiren sürümlü komut dosyası (bugün 267 tane).
- **pgTAP / vitest / e2e:** Üç tür otomatik test: veritabanı testi, arayüz birim testi, gerçek tarayıcıyla uçtan uca test.
- **Bekçi testi:** Bir proje kuralının bozulmasını yakalamak için yazılmış test.
- **Teknik deneme (spike):** Mimari kesinleşmeden önce yapılan 2–3 günlük küçük kanıt denemesi.
- **Kod imzalama:** Kurulum dosyasına yayıncının doğrulanmış kimliğini ekleyen dijital imza; yoksa Windows "bilinmeyen yayıncı" uyarısı verir.
- **SmartScreen / Smart App Control:** Windows'un tanımadığı programlara karşı uyarı (SmartScreen) ve Windows 11'de doğrudan engel (Smart App Control) mekanizmaları.
- **drand:** Kura çekilişinde kullanılan, herkesin doğrulayabildiği dış (internetten gelen) rastgelelik kaynağı.

---

## §0 Yönetici özeti

- **Büyüklük:** Büyük bir dönüşüm, ama baştan yazım değil. Asıl iş kuralları (yoklama, aidat, kura, sağlık, rapor…) veritabanının içindeki **303 SQL işlevinde** yaşıyor ve **7.197 otomatik testle** korunuyor; bunlar olduğu gibi bilgisayarınıza taşınabiliyor.
- **Yapılacak iş üç kümede:** (1) web/bulut parçalarını ve aboneliği sökmek — 149 bulut kaleminin 81'i tümden kalkar, abonelik izi 325 dosyada; (2) dört rolü tek yöneticide birleştirmek — 111 rol işlevinin 51'i yöneticide zaten var, 8'i taşınır, 18'i biçim değiştirir, 32'si kalkar; (3) masaüstü gövdesini, kurulum–güncelleme–yedek düzenini kurup canlı veriyi taşımak.
- **Taslak yol haritası:** 11 aşama (Y0–Y10), kabaca **35–55 iş akışı koşusu** (TAHMİN; ölçek için proje geçmişi: G116 bağımlılık yükseltmesi 14 koşu, G113 dalga 1 sekiz koşu).
- **Önerilen teknik yol:** Electron + bilgisayara gömülü **gerçek PostgreSQL 17** + PostgREST. Ekranlar ve veri kodu neredeyse aynen kalır; mantık yeniden yazılmaz. Önce 2–3 günlük teknik deneme; geçemezse yedek yol PGlite (tek süreçli gömülü veritabanı).
- **Önerilen sıra — "önce küçült, sonra taşı":** aboneliği, ürün sahibi panelini ve rolleri bugünkü sağlam test hattında sök/birleştir; sonra küçülmüş uygulamayı masaüstüne yerleştir; en son canlı veriyi taşı, pilot kullan, bulut hesaplarını kapat.
- **En kritik 3 karar:** **K-01** teknik yolu onaylamak (önce deneme); **K-02** canlı verinin ne zaman ve nasıl taşınacağı (öneri: canlı site geçiş bitene kadar çalışır, sonra 30 gün salt-okunur paralel); **K-04** yedekleme (tek bilgisayar = tek arıza noktası; otomatik şifreli yedek zorunlu).
- **Acil süreç uyarısı:** Geçiş bitene kadar `dev` → `main` birleştirmesi yapılmamalı. `main`'e her gönderim canlı veritabanına göç uygular (`.github/workflows/saas-deploy.yml` → `db push --linked`); söküm göçleri oraya ulaşırsa canlı okul verisi bozulur (§6 R-01).
- **Sizden 15 karar bekleniyor (§7);** her birinde önerilen varsayılan var. Ayrıca 🔒 adımlarınız: canlı verinin tam yedeği, canlı ölçüm sorguları, veli/öğretmenlere duyuru, sertifika/hesap işlemleri.

---

## §1 Bugünkü durum — sayılarla

### 1.1 Uygulamanın boyutu (bu sentezde yeniden ölçülenler Ek-1'de)

| Varlık | Sayı | Kaynak / komut |
|---|---|---|
| Sayfa (ekran) dosyası | `apps/web/src/routes/` altında **145** `.tsx`; yönlendiricide (`routes/router.tsx` › `createAppRouter`) **98** `path:` kaydı (yönlendirmeler dahil) | Ek-1 #26 |
| Ürün sahibi paneli / veli portalı ekranları | `routes/admin` **13** dosya · `routes/portal/parent` **13** dosya (11 alt rota + "Bugün" + kabuk) | Ek-1 #26; [A §4] |
| Arayüz kodu | **760** `.ts/.tsx` dosya, ≈**153 bin** satır; **56** özellik klasörü (`features/`) | [C §0.1]; Ek-1 #5 |
| Veritabanı tablosu | **90** canlı tablo (+2 görünüm); 90'ının da RLS'i açık | [C §2.1]; Ek-1 #10 |
| SQL işlevi | **303** canlı (270 PL/pgSQL + 33 SQL; gövde ≈25,9 bin satır); istemcinin çağırdığı **154** RPC | [C §2.1, §1.4] |
| RLS politikası / tetikleyici | **≈212** / **101** | [C §2.1]; Ek-1 #11 |
| Zamanlanmış iş (gece işleri) | **10** (`pg_cron`) | Ek-1 #18 |
| Dosya kovası (bulutta dosya klasörü) | **9** | Ek-1 #17 |
| Edge Function | **26** (+ ortak `_shared`); ≈11,5 bin kod satırı (`_shared` hariç) | [C §3.1]; Ek-1 #3 |
| Migration | **267** dosya (≈89,6 bin satır); son damga `20261020130000` | Ek-1 #1 |
| pgTAP (veritabanı testi) | **149** dosya (148 + `supabase/tests/veli_portali.sql`), **7.197** iddia | Ek-1 #2, #7 |
| vitest (arayüz testi) | **532** test dosyası (534 izlenen dosya) | Ek-1 #6 |
| e2e (uçtan uca test) | **36** spec (proje kaydına göre 74 test) | Ek-1 #5 |
| İzin anahtarı | **33**; kurucu 33 · yönetici 31 · öğretmen 8 · muhasebe 4 · veli 0 | Ek-1 #13 |

### 1.2 Hangi katman web'e / buluta bağlı?

| Katman | Toplam | Web'e / buluta bağlı kısım | Yerelde aynen ya da küçük uyarlamayla kalan | Kaynak |
|---|---|---|---|---|
| Arayüz kodu | 760 dosya, ≈153 bin satır | Supabase'i yalnız **89 dosya** (≈24 bin satır, **%15,6**) tanıyor | **≈%84** Supabase'den habersiz | [C §0.1]; Ek-1 #8 |
| İstemcinin veri çağrıları | 501 çağrı yeri | **%29**: sunucu programı 94, giriş 32, dosya 17, canlı yayın 4 | **%71** PostgREST çağrısı (tablo 192 + RPC 162) — önerilen mimaride değişmez | [C §1.2] |
| Aynı çağrılar, klasöre göre | 501 | web/SaaS klasörleri 99 (**%20**) + rol portalı/mesaj/özet 69 (**%14**) | çekirdek 333 (**%66**) | [C Ek-3] (sezgisel, DOĞRULANMALI) |
| SQL işlevleri | 303 | ≈112 web/SaaS işlevi (**%37** adet, gövdenin **%23**'ü) + 13 rol yardımcısı | ≈178 alan işlevi (**%59** adet, gövdenin **%76**'sı) | [C §2.6] (sezgisel) |
| Migration | 267 | 124'ü (**%46**) Supabase platform nesnesine atıf yapar, 82'si (**%31**) yalnız "şu anki kullanıcı" işlevine | 61'i (%23) hiç atıfsız; küçük bir taklit katmanla **267'sinin tamamı** çalışır | [C §2.11] |
| Edge Function | 26 | 10'u web/SaaS'a özgü (kod satırının **%24**'ü) | 16'sının mantığı (%76) yerelde aynen çalıştırılabilir | [C §3.1] |
| pgTAP | 149 / 7.197 | 145 dosya Supabase'e özgü test kurgusu kullanır; 7 abonelik + 16 platform dosyası (373 + 980 iddia) silinir ya da yeniden yazılır | taklit katmanıyla **≈%97** değişmeden koşar | [C §4.1]; [B §3, §7] |
| vitest | 532 | 92 dosyada abonelik izi, 101 dosya Supabase istemcisini taklit eder | veri işlevlerinin adları korunursa büyük çoğunluk aynen | [B §7.6]; [C §4.3] |
| e2e | 36 | 13'ü bulut girişi / e-posta / yönetici anahtarına bağlı; 7 abonelik, 5 platform | PostgREST/EF tabanlı akışların çoğu | [C §4.4]; [B §7.6] |
| İnternet isteyen dış servis | 9 (Supabase, Turnstile, Google giriş, Sentry, Gemini, drand, Netgsm, Resend, Netlify) | 9'unun hiçbiri yerelde **zorunlu değil** | yapay zekâ, hata bildirimi, kura dış rastgeleliği isteğe bağlı kalabilir | [B §0.3] |
| Bulut envanteri (B) | 149 kalem | **81 KALDIR (%54)** | 40 yerel karşılık (%27) · 17 korunur (%11) · 11 karar (%7) | [B §0.2] |
| Rol işlevleri (A) | 111 | 32 kalkar (%29) | 51 yöneticide zaten var (%46) · 8 taşınır · 18 dönüşür · 2 karar | [A §0.1] |

**Okuma:** Uygulamanın "bulut" bağımlılığı geniş ama **ince**: neredeyse hepsi tek bir kapıdan geçiyor (`apps/web/src/lib/supabase.ts` › `export const supabase`, tüm uygulamanın tek veritabanı bağlantı noktası). Bu kapı değiştirilerek trafiğin tamamı bilgisayardaki yerel servislere yönlendirilebilir [C §1.12].

---

## §2 Aday mimariler

Üç aday değerlendirildi [C §5, D §0.2]. Hepsinde ortak işler aynıdır (§2.4); fark, **veritabanının ve iş kurallarının** nasıl taşındığındadır. Masaüstü kabuğu üç adayda da **Electron** önerilir: Tauri (Rust tabanlı, daha küçük çerçeve) iş kurallarını çalıştırmak için ya Rust bilgisi ya da ek bir Node/Deno yan süreci ister; PostgreSQL de pakete girince boyut avantajı ≈%20–40'a iner [D §1.4, §1.8].

### 2.1 Mimari 1 — "Aynı motor, masaüstü gövde" (Electron + gömülü gerçek PostgreSQL 17 + PostgREST) — **ÖNERİLEN**

```
Windows masaüstü programı (Electron)
 ├─ Ekranlar: bugünkü React uygulaması (veri kodu DEĞİŞMEDEN)
 └─ Ana süreç (Node)
     ├─ Yerel ağ geçidi — yalnız 127.0.0.1 (bu bilgisayar)
     │     /rest/v1/*      → PostgREST (yan süreç) → PostgreSQL 17 (yan süreç)
     │     /functions/v1/* → 16 sunucu programının mantığı (Node içinde)
     │     /storage/v1/*   → bilgisayardaki dosya klasörleri
     │     /auth/v1/*      → sabit yerel oturum (2 uç)
     ├─ Zamanlayıcı: gece işleri + "açılışta kaçırılanı yakala"
     ├─ Göç koşucusu: güncellemede şema değişikliği + öncesinde otomatik yedek
     └─ Süreç denetçisi: veritabanını başlat/durdur/izle, tek örnek kilidi
```

| | |
|---|---|
| **Korunur** | 267 migration (küçük taklit katmanıyla), 303 SQL işlevi, ≈212 politika, 101 tetikleyici, 7.197 pgTAP iddiasının ≈%97'si, istemcinin 354 PostgREST çağrısı ve `supabase-js` kütüphanesi, arayüzün ≈%92–98'i, 16 sunucu programının mantığı, `packages/shared` (%100), Docker'lı geliştirme ve test hattı |
| **Değişir** | `lib/supabase.ts` (trafik yerele yönlendirilir), giriş → sabit yerel oturum + uygulama kilidi, dosya deposu → yerel klasör, gece işleri → uygulama içi zamanlayıcı, PDF üretimi → ana süreç, sayfa sunumu → özel `app://` adresi, güvenlik başlıkları → Electron ayarı, kurulum/güncelleme/yedek (yeni) |
| **Silinir** | Supabase Auth/GoTrue (bulut giriş servisi), bulut dosya servisi, canlı yayın (Realtime), Netlify, sunucu programı çalışma ortamı (Deno), 10 web-özgü sunucu programı |
| **Artı** | Mantık yeniden yazılmaz → en düşük hata riski; test güvenlik ağı korunur; canlı veri `pg_dump` (veritabanı dökümü aracı) ile doğrudan taşınır; geliştirme hattı kesintisiz sürer; işe yaramazsa PGlite'a geçiş yolu açık |
| **Eksi** | İki yan süreç (`postgres.exe`, `postgrest.exe`); kurulum ≈125–160 MB (TAHMİN); Windows'a özgü paketleme tuzakları (Türkçe kullanıcı adı yolu, "yönetici olarak çalıştır", imzasız yan programların engellenmesi); ileride PostgreSQL ana sürüm yükseltmesi zahmetli |
| **Büyüklük** | **ORTA** altyapı işi (≈12 iş paketi) [C §5.1]; ürün sadeleştirmesi (abonelik, roller) bunun dışında ve her mimaride aynı |
| **Risk türü** | Operasyonel (Windows'ta çalıştırma) — teknik denemeyle ölçülebilir |

### 2.2 Mimari 2 — "Tek süreçli gömülü motor" (Electron + PGlite)

| | |
|---|---|
| **Korunur** | SQL varlığı ⚠ %90–100 (motor PostgreSQL 18.6; üretim 17 — uyum DOĞRULANMALI), arayüz, `packages/shared` |
| **Değişir** | PostgREST yok → 354 PostgREST çağrısı için ya bir "çevirici" yazılır ya da 89 veri dosyası yeniden yazılır; sunucu programlarındaki 195 veri çağrısı da yeniden bağlanır |
| **Silinir** | Mimari 1'deki bulut parçaları + PostgREST |
| **Artı** | Yan süreç, port, güvenlik duvarı, "yönetici" ve Türkçe yol sorunu yok; ARM dahil her işlemcide aynı |
| **Eksi** | Sürüm 0.5.15, rozeti "alfa"; tek bağlantı; ikincil ölçüme göre ≈575–650 MB bellek; 2026'da bildirilmiş "veri klasörü açılamıyor" ve uzun çalışma hataları; `pg_cron` yok; pgTAP desteği belirsiz [D §2] |
| **Büyüklük** | **BÜYÜK** |
| **Risk türü** | Motor olgunluğu |

### 2.3 Mimari 3 — "Hafif ama yeniden yazım" (Electron + SQLite)

| | |
|---|---|
| **Korunur** | Arayüzün ≈%80–85'i, `packages/shared`, kura motorunun TypeScript ikizi |
| **Değişir / yeniden yazılır** | 303 SQL işlevi (≈25,9 bin satır, para/kura/KVKK mantığı dahil) TypeScript'e; 90 tablonun yapısı; 89 dosyalık veri katmanı; 101 taklitli test; 36 e2e |
| **Silinir** | ≈212 RLS politikası, 7.197 pgTAP iddiası (kod olarak), migration geçmişi |
| **Artı** | En hafif çalışma ortamı: yan süreç yok, veri tek dosyada, kolay yedek, hızlı açılış |
| **Eksi** | En yüksek hata (regresyon) riski; test güvenlik ağının kaybı; çok uzun süre "yarım ürün" |
| **Büyüklük** | **ÇOK BÜYÜK** |
| **Risk türü** | Yeniden yazım kapsamı |

### 2.4 Her mimaride ortak işler

Gece işleri için uygulama içi zamanlayıcı (açılışta telafi) · 9 kovanın 8'i yerel klasöre (destek ekleri kovası kalkar) · giriş/oturumun yerel kilitle değişmesi · sunucu programlarının yerel karşılığı · canlı verinin tek seferlik aktarımı · güncellemede şema göçü + öncesinde otomatik yedek · yedekleme/geri yükleme · ürün sadeleştirmesi (abonelik, roller, platform) [C §5.0].

### 2.5 Gerekçeli tek öneri ve karar kapısı

**Öneri: Mimari 1**, **RLS ve `organization_id` (okul kimliği) sütunları korunarak** (tek sabit okul satırı, tek yönetici üyelik satırı). Gerekçe: iş kurallarının yaşadığı yer SQL; onları ve test ağını %100 taşıyan tek yol bu; istemci dikişi tek dosyada; canlı veri aynı şemaya doğrudan taşınır; belirsizlik mantıkta değil Windows operasyonunda ve kısa bir denemeyle ölçülebilir [C §6.1, D §0.3]. `organization_id`'yi sökmek 83 tabloyu, 249 SQL işlevini, 134 politikayı ve istemcinin 233 işlevini etkiler, hiçbir kazanç getirmez [C §5.5].

**Karar kapısı — 2–3 günlük teknik deneme (C'nin S1–S7 ve D'nin K1–K8 maddeleri birleştirildi):**

| # | Deneme | Geçme ölçütü (eşikler sizinle netleşir) |
|---|---|---|
| DK-1 | Windows'ta PostgreSQL 17.11+ ikilileri + kurulum (`initdb`, yerel ayar `C`/UTF8, saat dilimi UTC) + Supabase taklit katmanı (roller, `auth.users`, `auth.uid()`, `storage.*`, `cron.*`) + 267 migration (ya da tek "son durum" şema dosyası) | hatasız; süre ve disk boyutu ölçülür |
| DK-2 | 149 pgTAP dosyası gömülü veritabanına karşı | ≥ %95 geçer; kalanlar (MFA/cron/dosya taklidi) sınıflanır |
| DK-3 | `supabase-js` → yerel ağ geçidi → PostgREST 16.5 + sabit kimlik belirteci: 10 temsilci akış (çocuk listesi, fatura listesi, kura işlemi, belge yükleme, PDF) | arayüz kodu değişmeden çalışır |
| DK-4 | Sunucu programları Node kabuğunda: `document-pdf`, `manage-child-documents`, `manage-fees` | kaynak kodda sıfır değişiklik |
| DK-5 | Sabit yerel oturum (`hooks/use-session.tsx`, `routes/guards.tsx` değişmeden) | uygulama açılır |
| DK-6 | Temiz Windows 10 22H2 ve Windows 11 sanal makinesinde: kur → aç → güncelle → kaldır | yönetici izni istemez; veri korunur |
| DK-7 | Türkçe karakterli kullanıcı adı (ör. `Çağlar Şimşek`) ile kurulum | veritabanı kurulur ve açılır (olmazsa ASCII klasör stratejisi) |
| DK-8 | "Yönetici olarak çalıştır" ile açılış | ya çalışır (`pg_ctl` yolu) ya da net uyarı |
| DK-9 | Sert kapatma / elektrik kesintisi / Windows oturum kapatma | sonraki açılışta kendini kurtarır, veri kaybı yok |
| DK-10 | Defender + Smart App Control + SmartScreen (imzalı/imzasız) | davranış kayda geçer |
| DK-11 | Açılış süresi ve bellek (Windows 10, 8 GB RAM) | öneri: açılış < 15 sn, toplam RAM < 1,2 GB |
| DK-12 | PGlite karşılaştırması (yedek yol için): aynı migration'lar + pgTAP alt kümesi | Mimari 2'nin canlı kalıp kalmayacağı |

Kapılar geçmezse: Mimari 2 (PGlite) DK-12 sonuçlarıyla yeniden değerlendirilir; Mimari 3 yalnız ürün ciddi küçülürse düşünülür.

### 2.6 Araştırmada DOĞRULANMALI kalan teknik noktalar

1. **PostgreSQL 17.11+ için Windows ikili kaynağı:** D, PostgREST 16.5'in güvenlik notu nedeniyle 17.11+ öneriyor; ama `theseus-rs` paketinde 17 hattının en yeni yaması belirsiz (D'de "17.0.3 … 17.4.1"), `embedded-postgres` (zonky) 17.11'i veriyor ama `pg_dump`/`pg_restore` (yedek araçları) içermiyor. EnterpriseDB'nin resmî Windows zip ikilileri değerlendirilmeli ya da PostgreSQL 18.6 + tam pgTAP koşusu denenmeli. (Yerel geliştirme yığını bugün `postgres 17.11.0.006` — `teknik-mimari.md` §19 G116 K11 kaydı.)
2. `initdb` yerel ayarı: Türkçe Windows'ta varsayılan `tr-TR` olursa `lower('I')` = `ı` gibi davranışlar e-posta/ad karşılaştırmalarını bozabilir; `C`/UTF8 + `timezone='UTC'` paritesi pgTAP ile sınanmalı [C §2.10, D R-21].
3. Türkçe karakterli kullanıcı adı/yol: `initdb --pwfile` geçici klasör sorunu; veri ve ikili klasörünün ASCII kökte (ör. `C:\IlkAdimPortal\`) tutulması ve izinleri [D §3.5].
4. "Yönetici olarak çalıştır": `postgres.exe` doğrudan başlatılırsa reddeder (kaynak kodda doğrulandı); `pg_ctl` yolunun fiilen çalıştığı [D §3.4].
5. Yan süreç ikililerinin imza durumu ve Smart App Control davranışı; kendi sertifikamızla yeniden imzalama [D §3.7].
6. Supabase taklit katmanının yeterliliği: tek yerel kullanıcının `email_confirmed_at` alanı dolu olmalı, yoksa bütün yetki yardımcıları boş döner (`eposta_dogrulanmis()`) [C §2.3].
7. Tek "son durum" şema dosyasının (baseline) 267 migration'la aynı sonucu verdiği (şema karşılaştırması + pgTAP) [C §2.11].
8. Node kabuğunda sunucu programları: `npm:` içe aktarma eşlemesi, `Deno.serve` taklidi, `import.meta.url` [C §3.3].
9. PDF: `pdf-lib` 2021'den beri bakımsız; `@cantoo/pdf-lib` ya da Electron `printToPDF` (A4 + Türkçe + logo) denemesi [D §9].
10. Electron'da "Farklı kaydet" (`will-download`), `window.print()` (12 yer), Playwright'ın Electron desteği (`_electron`) [D §12.3].
11. Açılış süresi, bellek, kurulum boyutu (Windows'ta hiç ölçülmedi) [D §1.4, §3.8].
12. Geliştirme–çalışma paritesi: testler Docker'lı Supabase'de (gerçek `auth` şeması), masaüstü taklit katmanda koşacak; CI'da Windows koşucusuyla gömülü veritabanına karşı pgTAP koşusunun kota/maliyeti.

---

## §3 Tek yönetici rolü — birleştirme önerisi

### 3.1 Sayılar [A §0.1]

| Rol | İşlev | Yöneticide zaten var | Taşınır | Dönüşür | Kalkar | Karar |
|---|---|---|---|---|---|---|
| Öğretmen | 39 | 24 | 4 | 5 | 5 | 1 |
| Muhasebe | 24 | 14 | 3 | 1 | 6 | 0 |
| Veli | 48 | 13 | 1 | 12 | 21 | 1 |
| **Toplam** | **111** | **51** | **8** | **18** | **32** | **2** |

İzin düzeyinde iş yok: öğretmenin 8 ve muhasebenin 4 izin anahtarının hepsi yöneticide zaten var (Ek-1 #13). Gerçek iş, yöneticiyi **açıkça reddeden** işlemler ve ekran/pano parçalarıdır.

### 3.2 Taşınacak işlevler (yöneticiye açılır)

| Kaynak | İşlev | Yeni yeri / yeniden çerçeveleme |
|---|---|---|
| Ö-02 | Yoklama eylem kartı ("Bugünkü yoklama N / M — Yoklama al") | Birleşik panoda sabah rutini kartı |
| Ö-05 | Öğretmen hızlı eylemleri (Günlük Rapor Ekle, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı, Yoklama Al) | Birleşik "Yeni" menüsü |
| Ö-15 | İlaç kaydı (bugün yalnız öğretmen: `log_medication`) | Sağlık › "İlaç Kayıtları" + hızlı eylem; veritabanı kapısı öğretmenden yöneticiye; rıza kapısı kalır |
| Ö-16 | Gelişim raporu yaz/yayınla (+ yapay zekâ taslağı) | Yeni menü öğesi "Gelişim Raporları"; yazdır/PDF; yapay zekâ K-12'ye bağlı |
| M-02, M-03 | Tahsilat özeti, gider kategori kırılımı | Panoda katlanır "Finans" bölümü |
| M-16 | "Gelir Ekle" kısayolu | Birleşik "Yeni" menüsü |
| V-27 | Çocuğun veri paketi (KVKK erişim hakkı) | Çocuk detayı › "Veri paketi (KVKK)"; üretici bugün veli kimliğine bağlı, yönetici için uyarlanır (DOĞRULANMALI) |

### 3.3 Dönüştürülecekler (işlev yaşar, biçimi değişir)

| Bugün | Yerelde (öneri) | Bağlı karar |
|---|---|---|
| Öğretmen–veli mesajlaşması + Mesaj Merkezi (Ö-12, V-10, V-42) | **Görüşme Notları:** veliyle telefon/yüz yüze/WhatsApp görüşmesi çocuk dosyasına tarih, kanal, özet ve takip günüyle kaydedilir; takip günü gelenler panoda | K-10, K-11 |
| Velinin mazeret bildirimi (V-15) | **Mazeret kaydı ekle:** yönetici girer, tek adımda onaylı; yoklamaya "mazeretli" yazılır | — |
| Velinin dekont yüklemesi + onay kuyruğu (V-18, M-08) | Tahsilat kaydına isteğe bağlı **"Belge ekle"** (dekont/makbuz fotoğrafı ya da PDF); kuyruk kalkar | K-10 |
| Velinin rıza vermesi / KVKK talebi (V-25, V-26) | Islak imzalı **rıza formu yazdır** + yönetici kaydı (+ tarama eki); "KVKK talebi kaydet" | K-15 |
| Duyuru, günlük akış, gelişim raporu, karne, galeri (V-09, V-11, V-19, V-20, V-30) | **Çıktı:** A4 yazdır/PDF, metni kopyala, sınıf telefon listesi, foto arşivi ZIP; okundu izleri kalkar | K-09 |
| "Yayınla" = veli görsün (Ö-14, Ö-16, Ö-20) | **"Taslak / Hazır"** ayrımı (yarım raporun yanlışlıkla yazdırılmasını önler) | K-10 |
| Öğretmen Odası ekranı (Ö-10) | **Dağıtılır:** sekmeleri kendi menü öğelerine (Günlük Akış, Galeri, Gelişim Raporları, Görüşme Notları); eski `/portal/teacher?sekme=…` adresleri yönlendirilir | — |
| Sınıf–öğretmen ataması hesap üzerinden (Ö-37) | Personel kaydına bağlanır (öğretmen hesabı gerekmez) | — |
| "Kim yaptı" izi (Ö-38) | İsteğe bağlı **"hazırlayan öğretmen"** seçimi (personel listesinden) | K-10 |
| Öğretmen Özeti / Veli Özeti raporları (Ö-35, V-43) | "Personel ve Sınıf Özeti" / "Veli ve Aidat Takibi" | — |
| Herkese açık ön kayıt formu (V-37) | Yöneticinin "ön kayıt girişi" + boş form yazdır + Excel içe aktarma | K-09 |
| Herkese açık kura sayfaları (V-38) | Yerel tören/**Sahne Modu** penceresi + yazdırılabilir sonuç/tutanak | K-09, K-13 |
| Rol bazlı yardım içerikleri (Ö-31) | Tek yönetici kataloğu | — |

### 3.4 Kaldırılacaklar (32 satır, başlıcaları)

Veli portalı tümüyle (`features/parent-portal` 6.403 satır + `routes/portal/parent` 489 satır; menüsü, mobil alt gezinmesi, zili, yardım içeriği) · okundu işaretleri, okunmamış rozetleri · muhasebenin dar öğrenci listesi ve bu rol için yazılmış `isAccounting` dalları · davet akışları (öğretmen/veli/muhasebe) · dört menü ağacı → bir · beş pano varyantı → bir · rol rozetleri ve giriş ekranındaki rol kartları · öğretmene "şube taslağı paylaşma" · "Bekleyen Dekontlar" ve "Hızlı Bağlantılar" pano blokları [A §2–§5].

### 3.5 Önemli teknik düzeltme — "yazar-rolü kapıları"

C, tek rolün veritabanında yalnız iki yardımcıyla (`current_role`, `role_can`) sağlanabileceğini söylüyor [C §2.6]. Kod bunun **gerekli ama yeterli olmadığını** gösteriyor: `current_role()` zaten `organization_members.role` alanını okuyor (Ek-1 #23); tek yerel kullanıcıya `owner` üyeliği vermek yeter. Ancak aşağıdaki işlevler kurucu/yöneticiyi **açıkça reddediyor** ya da ona boş sonuç döndürüyor (kapı örnekleri Ek-1 #11'de doğrulandı; tam liste [A §1.4]):

- Yalnız öğretmen: `log_medication`, `save_development_report`, `publish_development_report` (`if v_role <> 'teacher' then raise exception 'yetkisiz'`), EF `ai-assistant` `development-report`.
- Yalnız veli: `create_absence_notice` (`<> 'parent'`), `request_child_contact`, `submit_payment_receipt`, `mark_bulletin_read`, `mark_announcements_read`, `get_guardian_documents`, `set_own_consent`, `create_kvkk_request`, `log_data_export`, `bulletin_unread_summary`.
- Öğretmen + veli: `send_message` (`not in ('teacher','parent')`), `mark_thread_read`, `unread_summary`.

Bunlardan **yaşayacak olanların** (ilaç, gelişim raporu, mazeret kaydı, veri paketi) kapısı hedefli olarak yeniden yazılmalı; diğerleri kaldırılır. **Dikkat:** G105 (abonelik süresi) 84 işlevin gövdesini migration dosyalarında değil, canlı veritabanı kataloğunda (`pg_get_functiondef` + `execute`) yeniden yazdı (Ek-1 #12). Bu yüzden gövdeler **eski migration dosyasından kopyalanmamalı**, katalogdan alınmalı; aksi hâlde silinen kapılar geri gelir.

### 3.6 Birleşik menü taslağı (22 öğe; bugün 21) [A §6.1]

| Grup | Öğeler |
|---|---|
| Üst | Genel Durum · Yardım Merkezi |
| Öğrenci Takibi | Yoklama (Bugün · Geçmiş · Devamsızlık Uyarıları · **Mazeret Kayıtları**) · Günlük Rapor · Öğrenciler · Veliler · Sınıflar · Sağlık (+ **İlaç Kayıtları**) · **Gelişim Raporları** *(yeni)* · Evrak |
| İletişim ("Veli İletişimi" olabilir) | Duyurular · Günlük Akış *(kendi rotası)* · **Görüşme Notları** *(yeni)* · **Galeri** *(yeni)* · Takvim |
| Muhasebe | Aidatlar (Faturalar · Planlar · Hatırlatmalar; satırda "Belge ekle") · Gelir-Gider |
| Personel & Servis | Personel (Personel · İzinler) · Servis |
| Yönetim | Kayıt ve Kura · Raporlar (Analitik · Personel ve Sınıf Özeti · Veli ve Aidat Takibi) · Ayarlar |

Menüden çıkanlar: Mesajlar (Mesaj Merkezi), Öğretmen Odası. Ayarlar 12 sayfadan 9'a iner (biri şartlı): "Hesaplar & Davetler", "Abonelik", "Destek" kalkar; "Kampüsler" kampüs sayınıza bağlı [A §6.5].

**Birleşik pano (12 blok):** selamlama · Dikkat Gerektirenler (birleşik liste) · **Yoklama eylem kartı** · yönetici görev listesi + Günün Akışı · raporsuz sınıf uyarısı · aidat kartları · tıklanır yoklama sayaçları · kampüs kırılımı (şartlı) · tek "Kura" bloğu · **Finans özeti** (katlanır) · servis şeridi · duyurular [A §6.2].

**Birleşik "Yeni" menüsü (15 eylem):** Öğrenci Ekle, Başvuru Ekle · Yoklama Al, Günlük Rapor Ekle, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı, *Mazeret Kaydı Ekle*, *Görüşme Notu Ekle* · Duyuru Ekle, Etkinlik Ekle · Fatura Üret, Gider Ekle, Gelir Ekle · Personel Ekle (ilk 8'i görünür, gerisi "Daha fazla" altında önerilir) [A §6.3].

### 3.7 Kullanıcı kararı gereken maddeler

K-09 (veliye bilgi akışı), K-10 (dönüşen dört özellik), K-11 (rolsüz kalan eski veriler), K-14 (görünüm). Varsayılanla ilerlenecek küçük maddeler §7.2'de (rol adı "Yönetici", İşlem ve Erişim Kayıtları, pano düzeni, kampüs).

**Uygulama sırası (A'nın önerisi, korunmalı):** önce taşı, sonra dönüştür, en son sil. Yönetici menüsündeki "Öğretmen Odası" ve "Günlük Akış" öğeleri ile taşınacak üç hızlı eylem bugün `/portal/teacher?sekme=…` adreslerine bağlı (Ek-1 #14); önce silinirse menü kırılır.

---

## §4 Web / bulut sökümü ve abonelik sökümü

### 4.1 Gruplanmış liste [B §0.2]

| Grup | Kalem | KALDIR | YEREL KARŞILIK | KORU | KARAR | Başlıca parçalar |
|---|---:|---:|---:|---:|---:|---|
| Abonelik | 27 | 27 | 0 | 0 | 0 | 4 tablo (`plans`, `subscriptions`, `subscription_requests`, `trial_notifications`) · 23 işlev düşer · 95 işlevde kapı satırı · 9 tabloda tetikleyici · 3 dosya politikası · 10 sunucu programında kapı · `features/subscription` (10 dosya) · `/settings/abonelik/plan`, `/subscription-expired` · deneme e-postası hattı |
| Ürün sahibi (platform) paneli | 13 | 11 | 0 | 2 | 0 | `/admin` 13 sayfa (4.887 satır) · `features/platform-admin` 51 dosya (8.208 satır) · `platform-admin` sunucu programı (18 eylem) · 47 `admin_*` işlevi · destek talepleri · destek oturumu (her tabloda `destek_yazma_bekci` tetikleyicisi) · platform duyuruları. KORU: okul işlem kaydı (`audit_log`), okul kimliği sütunları |
| Kimlik ve oturum | 19 | 12 | 5 | 1 | 1 | kayıt, e-posta doğrulama, şifre sıfırlama, davet, Google ile giriş, robot doğrulaması (Turnstile), iki adımlı doğrulama (MFA) + her tablodaki `mfa_aal2_kapisi`, e-posta doğrulama kapısı (G110), oturum jetonları. Yerine: yerel kilit, ilk açılış sihirbazı, lisans (EULA) ekranı |
| Halka açık sayfalar | 12 | 5 | 3 | 1 | 3 | `/kura/:kod/takip`, `/dogrula`, `/on-kayit` formu; `lottery-verify`, `public-prereg`, `health` sunucu programları. Sahne Modu yerel pencereye dönüşür; kura motoru KORU |
| Sunucu-yan işler | 31 | 9 | 16 | 3 | 3 | 26 sunucu programı (6 kalkar · 5 karar · 15 yerel karşılık) · 10 gece işi (6 yerel · 4 kalkar) · 9 kova (8 yerel klasör) · PDF üretimi · kötüye kullanım sınırları · tekrar-gönderim koruması · canlı yayın · e-posta |
| Barındırma, CI/CD, güvenlik başlıkları, dış hesaplar | 47 | 17 | 16 | 10 | 4 | `netlify.toml`, `_redirects`, `_headers` (içerik güvenlik kuralı → Electron'a), HSTS, paket bütçesi, sosyal medya etiketleri, Sentry eklentisi, `saas-deploy.yml`, `trial-emails.yml`, GitHub gizlileri (9 + 5), sunucu anahtarları (18), 2 Netlify sitesi, 2 Supabase projesi. KORU: CI (uyarlanır), e2e (uyarlanır), yazı tipleri, tasarım bekçileri |
| **Toplam** | **149** | **81** | **40** | **17** | **11** | |

Abonelik izinin dosya düzeyi: **473 dosya** kod düzeyinde iz taşıyor; 148'i geçmiş migration (dokunulmaz) → **325 dosya** düzenlenir ya da silinir [B §7.1].

### 4.2 Söküm ilkeleri

1. **Kırmadan kalkanlar önce:** abonelik ve ürün sahibi paneli, yerel karşılık istemeden sökülebilir.
2. **"Önce karşılığını kur, sonra sök":** giriş ekranı yerel kilit hazır olunca, bulut dosya servisi yerel klasör hazır olunca, sunucu PDF'i yerel üretim hazır olunca kalkar.
3. **Barındırma dosyaları geç, dış hesaplar en son** (canlı veri taşınıp 30 gün paralel çalıştıktan sonra, 🔒).
4. **Her söküm kendi commit'inde yeşil kalır:** bağlı bekçi testleri ve pgTAP `plan()` sayıları aynı işte güncellenir; eşik içeren bekçiler (`h1-parite-guard` ≥ 60 rota dosyası, `pgtap-fikstur-eposta-bekcisi` ≥ 145 dosya, `e2e-import-zinciri-bekcisi` ≥ 4 spec, `design-guard`, `satir-atif-bekcisi`) körlemesine değil gerekçeyle yeniden ayarlanır [B §7.6].
5. **Sahte-yeşile dikkat:** test kurgularından yalnız abonelik satırları çıkarılır; üyelik ve veri satırları korunur (G110 dersi: üyelik silinirse "göremez" testleri boş kümeden geçer) [B §7.9].

### 4.3 Abonelik söküm sırası [B §7.8, uyarlanmış]

1. Arayüz kapıları: `RequireActiveSubscription`, `/subscription-expired`, pano ve üst bant uyarıları, paket özellik kapısı (`orgFeaturesQueryOptions`, 13 dosya), `/settings/abonelik/plan`, "Abonelik" ayar grubu → özellikler daima açık. *Tek başına güvenli adım.*
2. Sunucu programı kapıları (10 programdaki tarih/durum denetimi) ve `tests/ef-abonelik-kapisi.test.ts`.
3. SQL kapıları — **tek migration paketinde:** 95 işlev kapısız yeniden yazılır (**gövdeler canlı katalogdan**), 9 tablodan tetikleyici, 3 dosya politikası, `ozellik_yok` blokları (26 işlev), öğrenci/personel sınırları (5 işlev), yardımcı işlevler; **aynı değişiklikte** pgTAP `139`, `138`, `19`, `25`, `26` silinir.
4. Test kurgusu temizliği: 85 pgTAP dosyasındaki 110 `insert into subscriptions` ifadesi, `supabase/seed.sql`, e2e `helpers/kurulum.ts`.
5. Platformun abonelik yüzeyi: 15 `admin_*` işlevi, `/admin/plans`, `/admin/requests`, `/admin/emails`; `create_organization_with_setup` içindeki 30 günlük deneme satırı (Ek-1 #24).
6. Deneme hattı: zamanlanmış iş `scan-trial-notifications`, `trial-emails` programı, `trial-emails.yml`, iki e-posta şablonu.
7. Tablolar: `trial_notifications` → `subscription_requests` → `subscriptions` → `plans`; işlem kaydı kataloğundaki 12 anahtar (katalog–migration–belge parite bekçileriyle).
8. Ortak paket (`abonelik.ts`, `features.ts`, `permissions.ts`'teki `org.subscription`), 33 hata sözlüğü, README'ler, `teknik-mimari.md` §6, CLAUDE.md'deki G105 kuralı (kullanıcı kararıyla).

**Not:** `abonelik_donemi_gecerli` içinde destek oturumu muafiyeti var; abonelik ve destek oturumu sökümleri bu noktada birbirine değer [B §7.9]. Geçiş sırasında uygulamayı çalışır tutmak için C'nin önerdiği "kalıcı abonelik satırı" en fazla **geçici köprü** olabilir; sizin isteğiniz tam söküm olduğundan bu aşama köprü kaldırılmadan kapanmaz.

### 4.4 Web/bulut söküm sırası (aşamalara eşlenmiş; §8)

- **Y3:** ürün sahibi paneli, destek talepleri, destek oturumu, platform duyuruları, deneme e-postası, kayıt / e-posta doğrulama / şifre sıfırlama / Google / Turnstile / MFA, halka açık kura takip + ön kayıt + `health`. Önce `features/platform-admin/use-imlecli-liste.ts` ortak bir yere taşınmalı — `features/guardians/use-veliler.ts` onu kullanıyor (Ek-1 #25).
- **Y4:** davet akışları (rol işiyle birlikte).
- **Y7:** giriş ekranı → yerel kilit; bulut dosya servisi, PDF, gece işleri → yerel karşılık; `netlify.toml`, `_redirects`, `_headers`, HSTS, paket bütçesi, sosyal medya etiketleri; Sentry (K-12).
- **Y8:** `saas-deploy.yml`, `trial-emails.yml` kalkar; `saas-ci.yml` ve `saas-e2e.yml` masaüstüne uyarlanır.
- **Y10:** dış hesaplar (🔒).

### 4.5 Dış hesapların kapatılma sırası (hepsi 🔒) [B §1]

1. Hiçbir hesap, yerel uygulama canlı veriyle doğrulanmadan kapatılmaz.
2. Tam yedek (veritabanı + 9 kova), iki ayrı yerde.
3. Netlify sitesi önce yayından kaldırılır (silinmez), 30 gün sonra silinir. Eski `ilkadim.netlify.app` ve Firebase projesi de bu adımda (zaten bekleyen 🔒 madde).
4. Supabase projeleri önce duraklatılır (`anaokulu-prod`, sonra `anaokulu-dev`), sonra silinir.
5. Anahtarlar iptal: Sentry, Cloudflare Turnstile, Google OAuth istemcileri, Gemini anahtarı, Netgsm (varsa), GitHub Actions gizlileri/değişkenleri.
6. GitHub deposu kalır (kaynak kod ve test hattı).

---

## §5 Veri göçü — canlı okul verisinin yerel uygulamaya taşınması

### 5.1 Ne taşınır

- Canlı Supabase üretim veritabanının ürün tabloları (90 tablonun abonelik/platform/destek/kötüye kullanım sınırı/tekrar-gönderim tabloları dışındakiler; mesaj, okundu ve davet tabloları K-11'e göre arşivlenir ya da taşınır).
- `auth.users`'tan yalnız kimlik ve e-posta sütunları: 68 yabancı anahtar ve "kim yaptı" izleri bu satırlara bağlı. Parola özetleri **taşınmaz**.
- 9 dosya kovasının 8'i (destek ekleri hariç): çocuk/personel fotoğrafları, evraklar, makbuzlar, galeri, rapor ve bülten fotoğrafları, okul logosu, gelir-gider belgeleri. Yol düzeni (`{okul kimliği}/…`) aynen korunur.
- Rıza kanıtları (`consents`: kim, ne zaman, hangi metin sürümü, hangi kanal) **mutlaka korunur**.

### 5.2 Yaklaşım (Mimari 1'de şema aynı kaldığı için doğrudan)

1. **Kaynak seviyesi:** canlının migration seviyesi ölçülür (🔒; beklenen son damga `20261020130000`). Yerel uygulamanın "başlangıç şeması" bu seviyeyle aynı yapılır; söküm migration'ları onun üstüne gelir. Böylece aktarım = "veriyi canlıyla aynı şemaya yükle, ardından yerel göç zincirini çalıştır" — normal bir güncellemeyle aynı yol.
2. **Dışa aktarma (🔒):** veritabanı dökümü (`pg_dump --data-only`, yalnız gerekli şemalar) + 8 kovanın indirilmesi. Gizli anahtarlar yalnız sizin bilgisayarınızda kullanılır; ajanlar görmez.
3. **İçe aktarma:** uygulama içinde "Canlıdan taşı" sihirbazı → tablo başına satır sayısı, kova başına dosya sayısı ve toplam boyut, örnek özet değerleri raporu.
4. **Prova:** geçiş gününden önce en az bir kez, hedef bilgisayarda; sayım raporu canlıdan alınan sayımla birebir eşleşmeli.
5. **Geçiş günü:** canlı site bakım/salt-okunur moda alınır → son döküm → içe aktarma → sayım eşleşmesi → yerel kullanım başlar.
6. **30 gün paralel:** canlı salt-okunur kalır (geri dönüş yolu); sonra §4.5 sırası.

Mevcut "okul veri paketi" (Excel, `features/data-export`) ilişkisel yeniden yükleme için yeterli değil; yalnız ek güvence yedeği olarak alınır [B H43; Ek-1 #22].

### 5.3 Riskler

| Risk | Önlem |
|---|---|
| Kaynak ve hedef şema seviyesi farklı | Canlının migration listesi önceden ölçülür; başlangıç şeması ona göre üretilir |
| `auth.users` satırları taşınmazsa 68 yabancı anahtar kırılır | Kimlik/e-posta sütunları taklit tabloya taşınır |
| Kişisel veri ajanlara görünür | Bütün komutları siz çalıştırırsınız; araç yalnız sayıları gösterir; döküm dosyası şifreli tutulur ve iş bitince güvenle silinir (KVKK) |
| Geçiş sürerken canlıda veri değişiyor | Son döküm geçiş günü alınır; o gün canlı salt-okunur |
| Dosya sayısı/boyutu bilinmiyor | Canlı ölçüm (🔒; DOĞRULANMALI) — indirme süresi ve disk ihtiyacı buna göre |
| Türkçe karakter, saat dilimi, sıra sayaçları | UTF8 döküm, `timestamptz` UTC, sayaç değerleri dökümle gelir; sayım + örnek karşılaştırma |
| Veli ve öğretmenler portal erişimini kaybeder | Önceden duyuru; isteyene mesaj geçmişi çıktısı (K-11) |
| Canlıyı salt-okunur yapmanın yolu | Bugünkü platform duyurusu/`bakim_modu` mekanizmasının buna uygunluğu DOĞRULANMALI |

### 5.4 Sizin adımlarınız (🔒)

1. 🔒 Supabase panelinden veritabanı bağlantı parolasını hazırlayın (ajan görmez).
2. 🔒 **Tam yedek** (veritabanı + 9 kova) — iki ayrı yerde, biri internetten bağımsız diskte. Ajan komutları ve adımları yazılı verir.
3. 🔒 Canlı ölçüm sorgularını çalıştırın (kampüs sayısı, kullanıcı/veli hesap sayıları, kova boyutları, migration seviyesi); yalnız sayıları paylaşın.
4. 🔒 Veli ve öğretmenlere duyuru: portal kapanıyor; bilgiler artık çıktı/WhatsApp ile gelecek.
5. 🔒 Geçiş günü canlıyı bakım moduna alın; son dökümü alın.
6. 🔒 Yerel uygulamada "Canlıdan taşı" sihirbazını çalıştırın; sayım raporunu onaylayın.
7. 🔒 30 gün sonra hesap kapatma sırası (§4.5).

---

## §6 Riskler ve önlemler

| # | Risk | Neden önemli | Önlem | Aşama |
|---|---|---|---|---|
| R-01 | **Canlıya yanlışlıkla dağıtım** | `main`'e her gönderim canlı veritabanına göç uygular (`saas-deploy.yml` `db push --linked`, Ek-1 #27); söküm göçleri (tablo silme, politika silme) canlı okul verisine ulaşabilir | Geçiş bitene kadar `dev` → `main` birleştirmesi yok; son birleştirmeden **önce** dağıtım hattı kaldırılır; canlıda acil hata çıkarsa yol için dal politikasına geçici istisna kararı (K-02) | Y0, Y8, Y10 |
| R-02 | **Tek bilgisayar = tek arıza noktası** | Disk arızası, çalınma, fidye yazılımı → tüm okul verisi gider; bugün bile geri yükleme tatbikatı hiç yapılmadı (`docs/runbooks/restore.md` "Tatbikat Kaydı" tablosu boş, Ek-1 #21) | Otomatik şifreli yedek (kapanış + günlük + her güncelleme ve imha öncesi), harici disk, geri yükleme sihirbazı, düzenli prova | Y8 (K-04) |
| R-03 | **Göç sırasında veri kaybı** | Gerçek okul verisi, rıza kanıtları, dosyalar | Prova, sayım eşleşmesi, 30 gün salt-okunur paralel, iki ayrı tam yedek | Y0, Y10 (K-02) |
| R-04 | **Veri güvenliği / KVKK yerelde** | Veritabanı dosyaları diskte düz metin; çocuk sağlık ve kimlik verisi; veri ihlali bildirimi 72 saat (Kurul Kararı 2019/10) | Uygulama kilidi (parola/PIN + boşta kilit), BitLocker / Cihaz Şifrelemesi denetimi, şifreli yedek, veritabanı yalnız bu bilgisayara açık (127.0.0.1) + rastgele parola/anahtar, sırlar Windows DPAPI'de; olay planı yerel senaryolara uyarlanır | Y6, Y8 (K-03) |
| R-05 | **Güncellemenin barındırılması (Netlify gidince)** | "Tek tık" güncelleme için bir dağıtım yeri gerekir; özel depoda her bilgisayara jeton gerekir (önerilmez) | Yalnız kurulum dosyalarını tutan ayrı herkese açık GitHub deposu (kaynak kod özel kalır) + 2FA; alternatif Cloudflare R2 | Y8 (K-07) |
| R-06 | **Kod imzalama** | Microsoft Artifact Signing Türkiye'de kullanılamıyor; imzasız kurulum "Windows bilgisayarınızı korudu" uyarısı verir; Windows 11 Smart App Control zorlayıcı kipteyse imzasız `postgres.exe`/`postgrest.exe` hiç çalışmaz; tek okulda SmartScreen itibarı birikmez | Pilot imzasız + yazılı kurulum rehberi; kalıcı kullanıma geçmeden OV sertifika (SSL.com eSigner yıllık ≈$180; Türkiye'den başvuru kabulü DOĞRULANMALI); yan programlar da imzalanır | Y8 (K-06) |
| R-07 | **Güncelleme zinciri** | Yerleşik geri alma yok; şema göçü ileri yönlü; GitHub hesabı güven kökü; electron-builder 27 (alfa) imzasız güncellemeyi reddedecek | Güncellemeden önce zorunlu yedek + "yedekten geri dön" sihirbazı; 26.x hattında kal; 2FA | Y8 |
| R-08 | **drand (kura dış rastgeleliği)** | İnternet yoksa ya da okul ağı engellerse çekiliş yapılamaz | Bugün de var olan "salon" yolu (komisyonun salonda belirlediği 6 haneli sayı; 10 dakika eşiği, Ek-1 #19); tutanağa yöntem açıkça yazılır | Y7 (K-13) |
| R-09 | **Windows uyumluluğu** | Türkçe karakterli kullanıcı adı yolu, "yönetici olarak çalıştır", Defender taraması, güvenlik duvarı istemi; Windows 10 22H2 desteği 14 Ekim 2025'te bitti; PostgREST'in ARM64 sürümü yok | DK-6…DK-11; ASCII veri kökü; `pg_ctl` ile başlatma/durdurma; kullanıcı-başına kurulum; Windows 11 önerisi | Y1, Y6 (K-08) |
| R-10 | **Test güvenlik ağının aşınması** | 7.197 iddianın büyük bölümü rol/abonelik kurgularına dayanıyor; toplu silmede eşik bekçileri kırılır; yanlış temizlik sahte-yeşil üretir | §4.2 ilkeleri; her söküm kendi commit'inde yeşil; eşikler gerekçeyle; "yönetici her şeyi yapar" duman testleri | Y2–Y5 |
| R-11 | **Yazar-rolü kapıları ve katalog gövdeleri** | Yardımcıları değiştirmek tek rolü açmaz; eski dosya gövdeleri kapıları geri getirir | §3.5 hedefli yeniden yazım, gövdeler canlı katalogdan | Y5 |
| R-12 | **Uzun geçiş ve canlı bakım** | Dal politikası yalnız `dev` + `main`; geçiş aylarca sürebilir | Canlıda yalnız acil düzeltme; yol K-02'de karara bağlanır | Y0 |
| R-13 | **Geliştirme–çalışma paritesi** | Testler Docker'lı Supabase'de, masaüstü taklit katmanda | pgTAP'ın gömülü veritabanına karşı da koşması (DK-2), CI'da periyodik koşu | Y6, Y8 |
| R-14 | **Yeni bağımlılıklar** | Electron, electron-builder, electron-updater, PostgreSQL ve PostgREST ikilileri, PDF kütüphanesi, zamanlayıcı, şifreleme | CLAUDE.md gereği her biri önce gerekçesiyle size sorulur; kurulum tek kartlık bağımlılık koşusuyla | Y1, Y6–Y8 |
| R-15 | **Electron güvenlik güncellemeleri** | Chromium uygulamayla gelir; desteklenen son 3 sürüm, 8 haftalık tempo | Yükseltme takvimi; güncelleme hattı zaten bunu taşır | Y8+ |
| R-16 | **Bakımsız PDF kütüphanesi** | `pdf-lib` 2021'den beri güncellenmiyor, webp gömemiyor | `@cantoo/pdf-lib` ya da Electron `printToPDF` denemesi | Y7 |

---

## §7 KULLANICIYA SORULACAK KARARLAR

### 7.0 Kaynak eşlemesi

| Bu raporda | Kaynak raporlardaki karşılığı |
|---|---|
| K-01 | C §6.1–6.2 ve D §0.3 önerileri (kaynaklarda soru olarak yok) |
| K-02 | B K3 · C Ö1 |
| K-03 | A Karar-8 (b) · B K2 · C Ö2, Ö5, Ö6 · D Q-D7, Q-D9 |
| K-04 | B K4 · C Ö3 · D Q-D6 |
| K-05 | B K1 |
| K-06 | D Q-D1 |
| K-07 | D Q-D2 · C Ö10 |
| K-08 | C Ö9 · D Q-D5, Q-D10 |
| K-09 | A Karar-1 · B K6, K7 · C Ö8 |
| K-10 | A Karar-2, Karar-3, Karar-4, Karar-5 |
| K-11 | A Karar-9 |
| K-12 | A Karar-10 · B K8, K9, K10 · C Ö7 · D Q-D3, Q-D8 |
| K-13 | B K5 · D Q-D4 |
| K-14 | Sizin "harika bir tema" isteğiniz (kaynaklarda soru olarak yok) |
| K-15 | A Karar-6 · B K12 |
| Varsayılanla (§7.2) | A Karar-7, Karar-8 (a), Karar-11, Karar-12 · B K11 · C Ö4, Ö11 |

### 7.1 Kararlar (etki sırasına göre)

**K-01 — Önerilen teknik yolu ve önce kısa bir deneme yapılmasını onaylıyor musunuz?**
- Seçenekler: **(a)** Önerilen yol (Electron + bilgisayara gömülü gerçek PostgreSQL); önce 2–3 günlük deneme, sonuçlar size raporlanır, sonra kesinleşir · (b) Deneme yapmadan doğrudan önerilen yolla başla · (c) En hafif ama en uzun yol: veritabanını SQLite'a baştan yaz.
- **Önerilen:** (a).
- Neyi değiştirir: tüm yol haritası; deneme başarısızsa yedek yol (PGlite) devreye girer; Electron vb. yeni paketler için ayrıca onayınız istenir.

**K-02 — Canlı web sitesi geçiş bitene kadar nasıl yaşasın ve veriyi ne zaman taşıyalım?**
- Seçenekler: **(a)** Canlı site olduğu gibi çalışır (yalnız acil düzeltme); yerel uygulama hazır olunca son veri taşınır; canlı 30 gün salt-okunur kalır; sonra kapatılır · (b) Taşıdıktan hemen sonra kapat · (c) Veri taşınmaz, yerel uygulama boş başlar.
- **Önerilen:** (a).
- Neyi değiştirir: aktarım aracının kapsamı, bir ay ek Netlify/Supabase maliyeti, geri dönüş yolu, veli/öğretmen duyuru zamanı. Geçiş süresince `main`'e birleştirme yapılamaz; canlıda acil hata çıkarsa düzeltme yolu için dal politikasına geçici istisna gerekir (o an ayrıca sorulur).

**K-03 — Bilgisayarı kim kullanacak ve uygulama açılırken parola istensin mi?**
- Seçenekler: **(a)** Yalnız ben; açılışta parola/PIN + boşta otomatik kilit + parolayı unutursam diye "kurtarma anahtarı" dosyası · (b) Başkaları da (sekreter, muhasebeci) aynı bilgisayardan girer; yine tek yönetici rolü, ortak parola · (c) Kilit olmasın; bilgisayar açılınca doğrudan açılsın.
- **Önerilen:** (a). Ayrıca kurulumda BitLocker / Cihaz Şifrelemesi açık mı denetlenir ve uyarılır.
- Neyi değiştirir: kilit ekranı, kurtarma akışı, KVKK önlemleri. Bugünkü rollerin "en az yetki" koruması (ör. muhasebeci sağlık bilgisini göremez) tek rolde kalkar; (b)'de bu koruma hiç olmaz.

**K-04 — Veri yalnız bu bilgisayarda olacak; yedekleme nasıl olsun?**
- Seçenekler: **(a)** Otomatik ve şifreli: her kapanışta, her gün ve her güncelleme/imha öncesi; harici disk ya da USB klasörüne (yeri ilk kurulumda seçilir) · (b) (a) + OneDrive/Google Drive klasörüne şifreli kopya · (c) Yalnız elle "Yedek al" düğmesi.
- **Önerilen:** (a); (b) isteğe bağlı.
- Neyi değiştirir: geri yükleme sihirbazı, yedek parolası (kaybı = yedeğin kaybı), (b)'de verinin yurt dışı sunucuya gitmesi (KVKK değerlendirmesi).

**K-05 — Bu uygulamayı yalnız kendi okulunuzda mı kullanacaksınız?**
- Seçenekler: **(a)** Yalnız kendi okulum · (b) Birkaç tanıdık okula da kurulacak · (c) Herkes indirebilsin.
- **Önerilen:** (a); lisans ve güncelleme yapısı (b)'ye açık bırakılır.
- Neyi değiştirir: lisans sözleşmesi (EULA) ve gizlilik metinleri, imza sertifikasının aciliyeti, güncelleme kanalının görünürlüğü, destek yükü, "veri sorumlusu kim" sorusu.

**K-06 — Kurulum dosyası dijital olarak imzalansın mı (yıllık ücretli sertifika)?**
- Seçenekler: **(a)** Deneme/pilot imzasız (yazılı kurulum rehberiyle), okulda kalıcı kullanıma geçmeden OV sertifika alınır (SSL.com eSigner yıllık ≈$180) · (b) Baştan OV sertifika · (c) Hiç imzalanmasın.
- **Önerilen:** (a); teknik denemede (DK-10) imzasız sürüm hedef bilgisayarda engellenirse doğrudan (b).
- Neyi değiştirir: Windows uyarıları ("Windows bilgisayarınızı korudu → Yine de çalıştır"), Smart App Control'ün imzasız programı engelleme riski, yıllık maliyet ve kimlik doğrulama süreci.

**K-07 — "Tek tıkla güncelleme" dosyaları nerede dursun?**
- Seçenekler: **(a)** Yalnız kurulum dosyalarını tutan ayrı, herkese açık bir GitHub deposu (ücretsiz; kaynak kod özel kalır) · (b) Cloudflare R2 + kendi alan adınız · (c) Otomatik güncelleme yok; yeni sürümü elle kurarım.
- **Önerilen:** (a).
- Neyi değiştirir: güncellemenin tek tıkla gelmesi; kurulum dosyasını herkesin indirebilmesi (lisans metni K-05 ile birlikte); GitHub hesabında iki adımlı doğrulama zorunlu olur.

**K-08 — Hangi Windows bilgisayarlarda çalışmalı?**
- Seçenekler: **(a)** Windows 10 (22H2) ve Windows 11, 64 bit Intel/AMD · (b) Yalnız Windows 11 · (c) (a) + ARM işlemcili Windows 11 (ek test, yavaş emülasyon).
- **Önerilen:** (a); ARM sonraki sürümde.
- Neyi değiştirir: test edilecek bilgisayar türleri; Windows 10'un güvenlik desteği bittiği için KVKK açısından Windows 11 önerilir; veritabanı ara programının ARM sürümü yok.

**K-09 — Velilerin internetten gördüğü sayfalar kalkıyor; bilgiler veliye nasıl ulaşsın?**
- Seçenekler: (A) Yalnız yazdır / PDF · (B) A + "metni kopyala" (WhatsApp'a siz yapıştırırsınız) · **(C)** B + her velinin WhatsApp penceresini hazır mesajla tek tıkla açan bağlantı (ücretsiz; her mesajı siz gönderirsiniz) · (D) C + e-posta gönderimi.
- **Önerilen:** (C). Kura sonuçları basılı liste/tutanak + paylaşılabilir PDF; çekiliş töreni ekranı (Sahne Modu) okulda yerel pencere olarak kalır; ön kaydı yönetici girer (+ boş form yazdır, Excel'den toplu alma).
- Neyi değiştirir: duyuru, günlük akış, gelişim raporu, karne, galeri, aidat hatırlatması çıktıları; herkese açık kura takip, doğrulama ve ön kayıt sayfaları ile ilgili sunucu programları kalkar.

**K-10 — Rol birleştirmede biçim değiştiren dört özellik önerildiği gibi olsun mu?**
- Önerilenler: (1) Mesajlar → **Görüşme Notları** (görüşmeyi tarih, kanal, özet, takip günüyle kaydet); (2) "Yayınla" → **"Taslak / Hazır"**; (3) Dekont onayı → tahsilat kaydına isteğe bağlı **"Belge ekle"**; (4) Kayıtlarda isteğe bağlı **"hazırlayan öğretmen"** seçimi (personel listesinden, hesap gerekmez).
- Seçenekler: **(a)** Dördü de önerildiği gibi · (b) Tek tek konuşalım · (c) Dördü de kaldırılsın (en sade).
- **Önerilen:** (a).
- Neyi değiştirir: Mesajlar, günlük rapor, günlük akış, gelişim raporu, aidat ekranları; veritabanında "kim yaptı" bilgisini taşıyan alanlar (44 migration dosyasında 69 kullanıcıya bağlı alan).

**K-11 — Rol kalkınca anlamsızlaşan eski kayıtlar ne olsun?** (öğretmen–veli mesaj geçmişi, öğretmen/veli/muhasebe hesap kayıtları, okundu işaretleri, davetler)
- Seçenekler: **(A)** Mesaj geçmişi Excel/PDF olarak arşivlenip silinir; hesap kayıtları silinir; **rıza kanıtları korunur** · (B) Hepsi korunur ama ekranlarda görünmez · (C) Hepsi silinir.
- **Önerilen:** (A). Her silme öncesi ayrıca onayınız alınır.
- Neyi değiştirir: veri taşıma kapsamı, KVKK saklama yükümlülüğü, veritabanı sadeleştirmesinin boyutu.

**K-12 — İnternet gerektiren isteğe bağlı özellikler ne olsun?** (yapay zekâ taslakları ve Yardım Merkezi'nde soru sorma, hata bildirimi, devamsızlık SMS'i)
- Seçenekler: **(a)** Yapay zekâ **korunur ama varsayılan KAPALI**; açmak için okulun kendi Google anahtarı girilir (sorular Google'a gider, uyarı gösterilir); hata bildirimi yalnız bilgisayarda kayıt + "Tanılama paketi oluştur" düğmesi; SMS kaldırılır (canlıda zaten kapalı) · (b) Yapay zekâ tamamen kaldırılır, yerine hazır şablon metinler · (c) (a) + onaylı otomatik hata gönderimi (Sentry) + kendi Netgsm hesabıyla SMS.
- **Önerilen:** (a). Yardım Merkezi'nin internetsiz çalışan konu rehberi her durumda kalır.
- Neyi değiştirir: hukuki metinlerdeki Google/Sentry/Netgsm anlatımı, internet bağımlılığı, Sentry hesabının kapanması, kodda sabit yazılı kişisel destek e-posta adresinin yerine ne konacağı.

**K-13 — Kura çekilişinde dış rastgelelik kaynağı (drand) kullanılmaya devam etsin mi?**
- Seçenekler: **(a)** İnternet varsa drand, yoksa komisyonun salonda belirlediği sayı (bugünkü yedek tasarım) · (b) Her zaman çevrimdışı: salon sayısı + bilgisayarın güvenli rastgele sayısı · (c) Yalnız drand (internet zorunlu).
- **Önerilen:** (a).
- Neyi değiştirir: çekilişin dışarıdan doğrulanabilirliği, tutanak metni (çevrimdışı yöntem açıkça yazılır), imza doğrulaması için yeni bir küçük paket önerisi.

**K-14 — Uygulamanın görünümü (tema) nasıl olsun?**
- Seçenekler: (a) Bugünkü görünüm korunur, yalnız masaüstüne uyarlanır (pencere, açılış ekranı, uygulama simgesi, kurulum görselleri) · **(b)** Bugünkü yapı korunur, görünüm tazelenir: 2–3 görsel taslak sunulur, siz seçersiniz (renkler, köşeler, yoğunluk; açık ve koyu tema) · (c) Baştan yeni bir tasarım dili.
- **Önerilen:** (b). Renk ve ölçüler tek merkezden (tasarım "token"ları) yönetildiği için ekranları yeniden yazmadan değişebilir.
- Neyi değiştirir: `apps/web/src/styles/app.css` tasarım değerleri, tasarım bekçi testleri, `/dev/showcase` vitrini, ekran görüntüleri.

**K-15 — Hukuki metinler ve kâğıt rıza modeli kimin gözünden geçsin?**
- Seçenekler: **(a)** Metinleri biz uyarlarız (kurulumda lisans sözleşmesi, kısa gizlilik bildirimi, okul aydınlatma metninin "altyapı sağlayıcıları" bölümü, ıslak imzalı rıza formu + tarama eki); okulda gerçek kullanımdan önce hukukçuya gösterilir · (b) Yalnız kendi okulunuz için sadeleştirilmiş metinlerle başlanır, hukukçu sonra.
- **Önerilen:** (a). (Bu rapor hukuki görüş değildir.)
- Neyi değiştirir: okul aydınlatma metninin sürümü yükseltilirse mevcut velilerin onayı "Güncellenmeli"ye düşer; rıza kanıtı modeli (bugün IP + metin sürümü, yerelde ıslak imza); okulun tek başına veri sorumlusu olması.

### 7.2 Varsayılanla ilerlenecek küçük kararlar (itiraz etmezseniz)

- Tek rolün adı **"Yönetici"**; "Kurucu" etiketi kalkar [A Karar-8 (a)].
- "İşlem ve Erişim Kayıtları" tutulmaya devam eder ve yönetici görür (KVKK erişim kaydı) [A Karar-7 (A)].
- Pano tek sayfa, katlanır bölümlerle; "Yeni" menüsünde ilk 8 eylem görünür; menü adları birlikte kesinleşir [A Karar-11 (A)].
- Kampüs yapısı: canlı verideki kampüs sayısı okunur (DOĞRULANMALI); tek kampüsse seçici gizlenir, veri yapısı korunur [A Karar-12].
- Gece işleri: uygulama açılırken kaçırılanlar yapılır, açıkken günde bir; KVKK imhasında "Bekleyen imha — onaylıyor musunuz?" ekranı ve öncesinde otomatik yedek [B K11 (a)].
- Kurulum kullanıcı-başına (yönetici izni istemez) [D Q-D9].
- Kura modülü kalır ("tüm özellikler" isteğiniz) [C Ö4].
- Demo veri yok; ilk kurulum canlı veriyle (K-02'ye bağlı) [C Ö11].
- "Her ekranda 4 durum" tasarım kuralının "yetkisiz" ayağı tek rolde anlamsızlaşır → kural 3 duruma iner (CLAUDE.md değişikliği, ilgili aşamada onayınızla).
- Windows Hello ile giriş sonraki sürüme; önce parola/PIN [D Q-D7].

---

## §8 Taslak yol haritası

### 8.1 Genel bakış

| Aşama | Ad | Önce bitmesi gereken | Bağlı karar | TAHMİN koşu | Çıktı ve kabul kapısı |
|---|---|---|---|---|---|
| **Y0** | Hazırlık ve güvenlik ağı | — | Hepsi | 0–1 (belge) | Kararlar yazılı ve `teknik-mimari.md` §19'da; plan (görev başına kabul ölçütü) onaylı; 🔒 tam yedek iki yerde + sayım tablosu; canlı ölçüm sayıları; "geçiş bitene kadar `main`'e birleştirme yok" kuralı yazılı |
| **Y1** | Teknik deneme | Y0 | K-01, K-08 | 2–3 | DK-1…DK-12 ölçüm raporu; mimari kararı §19'a; geçemezse yedek yol değerlendirmesi |
| **Y2** | Abonelik sökümü | Y0 | — | 4–6 | Abonelik kalıbı kodda 0 (geçmiş migration'lar hariç); 4 tablo yok; tüm testler yeşil; bekçiler gerekçeli güncel |
| **Y3** | Ürün sahibi paneli ve web'e özgü yüzeylerin sökümü | Y2 | K-09 | 4–6 | `/admin`, destek, destek oturumu, platform duyuruları, kayıt/şifre sıfırlama/Google/Turnstile/MFA, halka açık sayfalar yok; testler yeşil |
| **Y4** | Tek yönetici — Dalga A (ekranlar ve iş akışları) | Y3 | K-09, K-10, K-11 | 6–10 | 22 öğeli menü, 12 bloklu pano, 15 eylemli "Yeni" menüsü; Öğretmen Odası adresleri yönlendirilmiş; ekran taraması (`ui:tara`) temiz; testler yeşil |
| **Y5** | Tek yönetici — Dalga B (veritabanı) | Y4, Y1 (kimlik modeli) | K-10, K-11 | 3–5 | Üyelik rolü yalnız `owner`; öğretmen/veli yardımcıları ve politikaları yok; yazar-rolü kapıları yeniden yazılmış; `organization_id` + RLS korunmuş; pgTAP rol testleri yeniden yazılmış + "yönetici her şeyi yapar" duman testleri |
| **Y6** | Masaüstü çekirdeği | Y1 (geçti), Y5 | K-03, K-08 | 4–6 | Temiz sanal makinede kur → aç → kapat; bütün yönetici ekranları açılır; pgTAP gömülü veritabanında ≥ %95 |
| **Y7** | Yerel karşılıklar + web barındırma sökümü | Y6 | K-12, K-13 | 5–8 | Dosya, PDF, gece işleri, kura, yardım, yazdır/dışa aktar yerelde; giriş → yerel kilit; Netlify/Supabase-bulut/Sentry/Turnstile izi 0 (yeni "bulut bekçisi" testi); seçili Electron uçtan uca akışları yeşil |
| **Y8** | Dağıtım ve veri güvenliği | Y7 | K-04, K-05, K-06, K-07, K-15 | 3–5 | Kurulum dosyası; güncelleme turu (eski → yeni, veri korunur); yedek–geri yükleme provası kayıtlı; `saas-deploy.yml` ve `trial-emails.yml` yok; CI masaüstüne uyarlanmış |
| **Y9** | Görünüm ve deneyim | Y4 (ekranlar son hâlinde) | K-14 | 2–4 | Görsel taslak onaylı; tasarım/kontrast bekçileri ve ekran taraması temiz; açılış ekranı, simge, kurulum görselleri |
| **Y10** | Veri göçü, pilot ve geçiş | Y8, Y9 | K-02, K-11, K-15 | 2–3 | Prova sayım raporu birebir; pilot kabul; geçiş günü; 30 gün paralel; 🔒 hesaplar kapatılmış; belgeler son hâlinde; `main`'e birleştirme (onayınızla) |
| | **Toplam** | | | **≈35–55** | |

Kısaltmalar: "koşu" = `fable-opus-sonnet` iş akışının bir çalıştırılması (Opus böler, iki Sonnet yazar, Opus denetler). TAHMİN dayanağı §0.

### 8.2 Aşama ayrıntıları (iş paketleri)

**Y0 — Hazırlık ve güvenlik ağı**
- İP-0.1 §7 kararları; `teknik-mimari.md` §19'a "yerel dönüşüm" karar satırı ve yeni aşama tablosu (bugünkü §1 "10. İkinci müşteri" aşaması K-05'e göre kapanır ya da askıya alınır).
- İP-0.2 Plan belgesi (`writing-plans`; her görevde dosya, çıktı, test kabul ölçütü).
- İP-0.3 🔒 Canlı tam yedek + 🔒 canlı ölçüm (§5.4 adım 2–3); ajan komutları ve adımları hazırlar, veriye dokunmaz.
- İP-0.4 Dağıtım emniyeti: R-01 kuralının CLAUDE.md'ye işlenmesi (onayınızla).

**Y1 — Teknik deneme**
- İP-1.1 Yeni bağımlılık önerisi (Electron, electron-builder 26.x, PostgreSQL ve PostgREST ikilileri) → onayınız.
- İP-1.2 DK-1…DK-12 (deneme kodu ayrı bir klasörde; Y6'ya temel olur ya da silinir — silme öncesi onay).
- İP-1.3 Ölçüm raporu + mimari kararı.

**Y2 — Abonelik sökümü** — §4.3'teki 8 adım; adım 3 (SQL kapıları) tek migration paketi. Bekçiler: pgTAP `139`, `138`, `19`, `25`, `26`, `88`, `120`; `ef-abonelik-kapisi`, `platform-sabit-sql-paritesi`, işlem kaydı parite bekçileri.

**Y3 — Ürün sahibi paneli ve web'e özgü yüzeyler**
- İP-3.1 `use-imlecli-liste.ts` ortak yere taşınır (Veliler ekranı kullanıyor).
- İP-3.2 `/admin` ağacı, `features/platform-admin`, `platform-admin` programı, 47 `admin_*` işlevi, pgTAP `133`/`134` ve 16 platform test dosyası.
- İP-3.3 Destek talepleri, destek oturumu (`destek_yazma_bekci`), platform duyuruları + canlı yayın kanalı.
- İP-3.4 Kayıt, e-posta doğrulama, şifre sıfırlama, Google ile giriş, Turnstile, MFA (+ her tablodaki `mfa_aal2_kapisi` ve pgTAP `66`); giriş ekranı Y7'ye dek kalır.
- İP-3.5 Halka açık kura takip/doğrulama, ön kayıt formu, `lottery-verify`, `public-prereg`, `health` (K-09).

**Y4 — Tek yönetici Dalga A** (önce taşı → sonra dönüştür → en son sil)
- İP-4.1 Taşınanlar: §3.2 (ilaç ve gelişim raporu için veritabanı kapısı da bu işte açılır).
- İP-4.2 Dönüşenler: §3.3 (Görüşme Notları, Mazeret kaydı, Belge ekle, rıza/KVKK talep kaydı, çıktı şablonları, Öğretmen Odası'nın dağıtılması ve eski adreslerin yönlendirilmesi, sınıf–öğretmen ataması).
- İP-4.3 Silinenler: veli portalı, öğretmen portalı kabuğu, muhasebe dalları, davet akışları, dört menü → bir, beş pano → bir, rol rozetleri.
- `frontend-design` becerisi devrede; her ekranda yükleniyor/boş/hata durumları.

**Y5 — Tek yönetici Dalga B (veritabanı)**
- İP-5.1 Üyelik rolü kısıtı yalnız `owner`; `invitations` ve `user_locations` (kampüs kararına göre).
- İP-5.2 Öğretmen/veli yardımcıları (`current_teacher_*`, `current_guardian_child_ids`) kalkar; 20 veli (`*_guardian_select` / `*_parent_select`) ve 18 öğretmen (`*_teacher_select`) politikası silinir, tek politikaların içindeki veli/öğretmen dalları (28 + 33 politika) sadeleşir [A §1.5]; yazar-rolü kapıları §3.5 (gövdeler katalogdan).
- İP-5.3 "Hazırlayan" alanı (K-10).
- İP-5.4 pgTAP rol testlerinin yeniden yazımı; `plan()` sayıları gerekçeli.

**Y6 — Masaüstü çekirdeği**
- İP-6.1 Electron kabuğu: tek örnek kilidi, özel `app://` adresi + sayfa yenilemede `index.html`'e düşme, içerik güvenlik kuralı, yeni pencere/dış bağlantı kuralları.
- İP-6.2 Süreç denetçisi: PostgreSQL (`pg_ctl` ile başlat/temiz durdur), PostgREST, boş port, yalnız 127.0.0.1, ASCII veri kökü, sırlar DPAPI'de.
- İP-6.3 Yerel ağ geçidi + sabit kimlik belirteci + Supabase taklit katmanı; `lib/supabase.ts` dikişi.
- İP-6.4 Göç koşucusu (başlangıç şeması + yeni migration'lar, öncesinde yedek).
- İP-6.5 İlk açılış sihirbazı (okul bilgisi, eğitim yılı, sınıflar; `create_organization_with_setup`'ın yerel karşılığı, deneme satırı olmadan).
- İP-6.6 Uygulama kilidi (K-03).

**Y7 — Yerel karşılıklar + web barındırma sökümü**
- İP-7.1 Dosyalar: 8 kova → yerel klasör; dosya türü doğrulaması (`_shared/magic-bytes.ts`) ve rıza kapıları korunur; dosyayı varsayılan programla açma.
- İP-7.2 PDF: kayıt belgeleri, makbuz, kura tutanağı, devamsızlık yazısı (A4, Türkçe).
- İP-7.3 Zamanlayıcı: 6 iş + açılışta telafi + imha onay ekranı.
- İP-7.4 Kura: drand ana süreçten (K-13) + salon yolu; Sahne Modu yerel pencere; tutanaktaki web adresi satırları.
- İP-7.5 Yardım Merkezi konu kataloğu uygulamaya taşınır; yapay zekâ K-12'ye göre.
- İP-7.6 Yazdır / "Farklı kaydet"; giriş ekranı → yerel kilit; `netlify.toml`, `_redirects`, `_headers`, HSTS, paket bütçesi, sosyal medya etiketleri, Sentry (K-12).

**Y8 — Dağıtım ve veri güvenliği**
- İP-8.1 NSIS kurulum dosyası (kullanıcı-başına), lisans ekranı (K-15), uygulama simgesi.
- İP-8.2 `electron-updater` + yayın deposu (K-07), "Güncelle ve yeniden başlat" düğmesi, sürüm notları.
- İP-8.3 Otomatik şifreli yedek, geri yükleme sihirbazı, güncelleme öncesi zorunlu yedek (K-04).
- İP-8.4 İmza (K-06); tanılama paketi (K-12).
- İP-8.5 CI: masaüstü paketleme + pgTAP; `saas-deploy.yml`, `trial-emails.yml` kalkar.

**Y9 — Görünüm ve deneyim** — görsel taslaklar → seçiminiz → tasarım değerleri; açılış ekranı, pencere çubuğu, kurulum görselleri; açılış hızı; erişilebilirlik.

**Y10 — Veri göçü, pilot ve geçiş** — §5 adımları; pilot kullanım; geçiş günü; 30 gün paralel; 🔒 hesap kapatma; README ve hukuki metinlerin son hâli; `main`'e birleştirme (onayınızla, dağıtım hattı kalkmış olarak).

### 8.3 Mevcut süreç kurallarıyla yürütme

- Her aşama önce **plan** olarak size sunulur ve onayınız beklenir (CLAUDE.md "planı sun, onay bekle"); plan `writing-plans` ile, görev başına kabul ölçütü zorunlu.
- Her görev `fable-opus-sonnet` iş akışıyla, **dosya yoluyla** çağrılır: Opus böler → iki Sonnet yazar → Opus denetler (`tsc --noEmit`, ilgili testler, `git diff --name-only`); en fazla 2 düzeltme turu.
- Fable build + lint + commit yapar; Türkçe Conventional Commits (`feat|fix|docs|test|refactor|chore`), görev numarası mesajda.
- Yalnız `dev` dalı; her ayrı iş kendi commit'i; aşama kapanışında `dev`'e toplu push. **`main`'e birleştirme yalnız Y10'da ve onayınızla**, dağıtım hattı kaldırılmış olarak (R-01).
- **Silmeden önce sorulur:** her aşamanın silme listesi plan onayında ayrıca gösterilir.
- **Yeni paket önce sorulur:** Electron ailesi, PostgreSQL/PostgREST ikilileri, PDF kütüphanesi, zamanlayıcı, şifreleme; kurulum tek kartlık bağımlılık koşusuyla.
- Test kapıları: pgTAP (Docker'lı yerel yığın, pinli CLI `supabase@2.122.0`), hedefli vitest, ilgili e2e; Y6'dan itibaren pgTAP ayrıca gömülü veritabanına karşı; Electron uçtan uca testleri Playwright `_electron` ile (DOĞRULANMALI).
- Kural değişiklikleri: CLAUDE.md'deki G105 (abonelik), G91 (ürün sahibi MFA), G110 (e-posta doğrulama), Netlify/dağıtım, "4 durum" ve "Çok kiracılılık" maddeleri ilgili aşamada, onayınızla ve tek commit'le güncellenir; `teknik-mimari.md` her davranış değişikliğinde §19 satırı + ilgili bölüm.
- Ekran işi olan her aşamada `frontend-design` becerisi devrede.

### 8.4 Açık işlerle etkileşim (proje hafızasından)

- **G117 Koşu 2** (bağımlılık soğuma turu, 2026-11-05 sonrası): netlify CLI yükseltmesi anlamsızlaşır; diğer paket yükseltmeleri Y2 öncesine ya da sonrasına konmalı.
- **G118 SEO** ve **alan adı + Resend** 🔒 adımları: web kalktığı için iptal adayı.
- **G113 dalga 2** ve **G115 havuzu**: tek yönetici kapsamına göre yeniden süzülmeli.
- **`ilkadim.netlify.app` + Firebase** kapatma 🔒: Y10 hesap kapatma listesine katılır.
- **README** (G119): Y10'da yerel ürüne göre yeniden yazılır.

---

## §9 Raporlar arası çelişkiler ve düzeltmeler

| # | Konu | Raporlar ne diyor | Kod ne diyor (Ek-1) | Sentezde kullanılan |
|---|---|---|---|---|
| 1 | pgTAP iddia toplamı | B: 7.238 · C: 7.197 | Yorum dışı `select plan(N)` toplamı **7.197** (149 satır); B'nin yöntemi yorumlardaki `plan(` ifadelerini de saymış (154 satır) | **7.197** (`teknik-mimari.md` §19 G116 kaydıyla aynı) |
| 2 | Supabase istemcisini kullanan dosya | B: 93 · C: 89 | İki farklı kalıpla da **89** | **89**; B'nin 93'ü yeniden üretilemedi |
| 3 | `.from(` tablo çağrısı | B: ≈196 · C: 192 · D: 242 | D'nin 242'si `Array.from(` (32) ve `storage.from(` gibi Supabase dışı eşleşmeleri içeriyor | **192** (C, yapı ayrıştırıcısıyla) |
| 4 | Canlı tablo | A, B: 91 · C: 90 | 91 benzersiz `create table` adı var; `lottery_draws` `20260803110000_kura_sema.sql`'de düşürülüp yeniden yaratılmamış | **90** |
| 5 | RLS politikası | A: ≈214 · B: 369 (ham `create policy`) · C: 212 | Yorum dışı satırda 348 `create` / 134 `drop` (C: 347 / 133; fark dolar-tırnak içi ±1) | **≈212** |
| 6 | `admin_*` işlev sayısı | A: "47, belgede 45, fark DOĞRULANMALI" | 47 ad; 46'sı DEFINER; 45'i STRICT aal2 — pgTAP `133` B0 = 45 yalnız bu alt kümeyi sayar | Çelişki yok: **47 / 45** farklı şeyleri sayar |
| 7 | Tek rolün SQL'de sağlanması | C: "iki yardımcıyı değiştirerek 143+126 işleve dokunmadan" | `current_role()` zaten üyelik rolünü okuyor; ama `log_medication`, `save/publish_development_report`, `create_absence_notice`, `send_message` vb. sahibi açıkça reddediyor | **Hedefli yeniden yazım gerekli** (§3.5) |
| 8 | Abonelik stratejisi | C: kalıcı abonelik satırıyla kapıları açık tut · B: 95 işlevin tam sökümü | Kullanıcı isteği: "tamamen kaldır" | **Tam söküm** (B); kalıcı satır yalnız geçici köprü |
| 9 | İşlev gövdeleri | B, C: "son tanım" migration dosyalarından | G105 84 işlevi katalogda (`pg_get_functiondef` + `execute`) yeniden yazdı | **Gövdeler canlı katalogdan** alınmalı |
| 10 | Edge Function sınıflaması | B: 6 kaldır / 5 karar / 15 yerel · C: 10 sil / 16 koru | Yöntem farkı: C `create-organization`, `manage-staff`, `lottery-verify`, `public-prereg`'i "sil" sayıyor | `create-organization` → ilk açılış sihirbazı; `manage-staff` davet kısmı silinir, kalanı doğrudan işlev çağrısı; `lottery-verify` ve `public-prereg` K-09'a göre (öneri: sil) |
| 11 | Platform ortak kancaları | B: `use-excel-aktar` → Veliler, `use-imlecli-liste` → `routes/classes/index.tsx` | Dış ürün tüketicisi yalnız `features/guardians/use-veliler.ts` → `use-imlecli-liste`; `classes/index.tsx` yalnız yorumda anıyor; `use-excel-aktar` dışarıda içe aktarılmıyor | Y3'te yalnız `use-imlecli-liste` taşınır |
| 12 | PostgreSQL ikili kaynağı | D §0.3: "17.11'de dene"; D §3.11: "theseus öner" | D'nin kendi tablosu: theseus 17 hattında yalnız 17.0.3…17.4.1 görünüyor; zonky 17.11'de `pg_dump` yok | **DOĞRULANMALI** (§2.6 madde 1) |
| 13 | Yapay zekâ varsayılanı | A: kaldır + şablon (sonra isteğe bağlı) · B: isteğe bağlı kendi anahtarınla · D: varsayılan kapalı + rıza | — | "Tüm özellikler kalsın" isteğinize en yakın: **korunur, varsayılan KAPALI** (K-12) |
| 14 | Görev metnindeki sayılar | Görev: 58 özellik klasörü, 30 e2e, 48 test, 4 kova, `pg_net`/`vault` 3 dosya | 56 · 36 · 532 test dosyası (48 üst düzey öğe) · 9 kova · gerçek kodda 0 | Ölçülen değerler |
| 15 | Yöntem farkı (çelişki değil) | `auth.uid()` 932 (B, D, ham) / 871 (C, yorum dışı); `references auth.users` 69 / 68; EF satırı 17.699 (B) / 11.545 (C, kod satırı) / 20.232 (D, `_shared` dahil) | Sayım yöntemleri farklı | Her sayı yöntemiyle birlikte anılır |
| 16 | Adlandırma çakışması | B kararları K1–K12; D deneme kapıları K1–K8 | — | Bu raporda kararlar **K-01…K-15**, deneme kapıları **DK-1…DK-12** |
| 17 | Yönlendirici | B: hash ya da bellek yönlendiricisi seçeneği · D: özel `app://` adresi + `index.html`'e düşme | Tek yerde `createBrowserRouter` (`routes/router.tsx` › `createAppRouter`) | **D'nin önerisi** (yönlendirici aynen kalır; Electron güvenlik listesi madde 18'e uygun) |

---

## Ek-1 — Doğrulama örneklemi (bu sentezde koşulan salt-okunur komutlar)

Komutlar `E:/Proje/Kayıt` kökünde Git Bash ile koşuldu.

| # | İddia | Komut | Sonuç |
|---|---|---|---|
| 1 | 267 migration, son damga | `ls supabase/migrations \| wc -l` · `… \| tail -1` | 267 · `20261020130000_g114_import_staff_kampus.sql` ✔ |
| 2 | pgTAP 148 + 1 | `ls supabase/tests/database \| wc -l` · `ls supabase/tests/*.sql` | 148 + `veli_portali.sql` ✔ |
| 3 | 26 Edge Function | `ls -d supabase/functions/*/ \| grep -vc _shared` | 26 ✔ |
| 4 | `teknik-mimari.md` 9.025 satır | `wc -l` | 9025 ✔ |
| 5 | 56 özellik klasörü · 36 e2e · 760 dosya | `ls apps/web/src/features \| wc -l` · `find apps/web/e2e -name '*.spec.ts' \| wc -l` · `git ls-files 'apps/web/src/*.ts' 'apps/web/src/*.tsx' \| wc -l` | 56 · 36 · 760 ✔ |
| 6 | vitest 532 / 534 | `find apps/web/tests -type f \( -name '*.test.ts' -o -name '*.test.tsx' \) \| wc -l` · `git ls-files apps/web/tests \| wc -l` | 532 · 534 ✔ |
| 7 | pgTAP iddia toplamı | `cat …/*.sql …/veli_portali.sql \| grep -vE '^\s*--' \| grep -oE 'select plan\([0-9]+\)' …` toplam | **7197** (149 satır); yorumlar dahil 7238 (154 satır) → B düzeltildi |
| 8 | Supabase istemcisi tek nokta, 89 dosya | `cat apps/web/src/lib/supabase.ts` · iki ayrı `grep -l` kalıbı | `export const supabase = createClient(url, anonKey)` · 89 / 89 → B'nin 93'ü düzeltildi |
| 9 | `.from(` sayımı | `git grep -o -E "Array\.from\(" -- apps/web/src ':!*.test.*'` · `… "\.from\("` | 32 · 242 → D'nin 242'si Supabase dışı eşleşmeler içeriyor |
| 10 | Canlı tablo 90 | benzersiz `create table` adı · `drop table` ifadeleri | 91 ad; `drop table if exists lottery_results, lottery_draws, applications cascade` ve `lottery_draws` yeniden yaratılmamış → 90 ✔ (C) |
| 11 | Yazar-rolü kapıları | son tanım dosyalarında `awk` + `grep "v_role"` | `log_medication`, `save/publish_development_report`: `v_role <> 'teacher'` · `create_absence_notice`, `submit_payment_receipt`: `<> 'parent'` · `send_message`: `not in ('teacher','parent')` ✔ |
| 12 | G105 katalogdan yeniden yazım | `grep -nE "pg_get_functiondef\|execute " …g105_abonelik_suresi.sql` | `pg_get_functiondef(p.oid)` + `execute r.yeni` ✔ |
| 13 | İzin matrisi | `grep -cE "^  '[a-z_.]+': \[" packages/shared/src/permissions.ts` + rol başına | 33 · kurucu 33, yönetici 31, öğretmen 8, muhasebe 4, veli 0; yöneticide olmayan: `org.subscription`, `org.audit` ✔ |
| 14 | Menü ağaçları ve öğretmen odası bağımlılığı | `grep` `components/layout/nav-items.ts`, `hizli-eylemler-katalog.ts` | "32 → 21 öğe" (yönetici), 16 (öğretmen), 5 (muhasebe), 13 (veli); `/portal/teacher?sekme=gunluk-akis\|galeri\|ilac` adresleri ✔ |
| 15 | Yönlendirici ve koruyucular | `grep` `routes/router.tsx` | `createBrowserRouter`; `RequireStaff`, `RequireNotAccounting`, `RequireActiveSubscription`, `RequirePlatformAdmin`; 843 satır ✔ |
| 16 | `pdf-lib` arayüz paketinde yok; kökte `package.json` yok | `grep -c pdf-lib apps/web/package.json` · `ls package.json` | 0 · yok ✔ |
| 17 | 9 kova | `insert into storage.buckets` geçen dosyalar | `org-logos`, `child-photos`, `report-photos`, `documents`, `class-media`, `bulletin-photos`, `payment-receipts`, `support-attachments`, `finance-documents` ✔ |
| 18 | 10 gece işi | `grep -hoE "cron\.schedule\(\s*'[a-z0-9-]+'" … \| sort -u` | 10 ad ✔ |
| 19 | Üretim PostgreSQL 17; salon eşiği | `grep major_version supabase/config.toml` · `grep SALON_ESIK_MS` | `major_version = 17` · `SALON_ESIK_MS = 10 * 60 * 1000` ✔ |
| 20 | Paket özellik anahtarları | `grep FEATURE_KEYS packages/shared/src/features.ts` | 6 anahtar ✔ |
| 21 | Geri yükleme tatbikatı hiç yapılmadı | `grep -A6 "Tatbikat Kaydı" docs/runbooks/restore.md` | tablo boş ✔ |
| 22 | Okul veri paketi Excel | `grep workbookIndir features/data-export` | `workbookIndir` (xlsx) ✔ |
| 23 | `current_role()` üyelik rolünü okur | son tanım (`20261015100000_g110_eposta_dogrulama_kapisi.sql`) | `organization_members.role` + okul durumu + `eposta_dogrulanmis()` + destek oturumu dalı ✔ |
| 24 | İlk kurulum 30 günlük deneme yazar | `create_organization_with_setup` son tanımı (`20261005110000_g103_abonelik_rpc.sql`) | `'trial', 'trialing', now() + interval '30 days'` ✔ |
| 25 | Platform kancalarının ürün tüketicisi | `grep -rn "from '.*platform-admin/…'"` (platform/admin dışı) | yalnız `features/guardians/use-veliler.ts` → `use-imlecli-liste` → B kısmen düzeltildi |
| 26 | Sayfa/rota sayısı | `grep -cE "path:" routes/router.tsx` · `find routes -name '*.tsx' \| wc -l` | 98 · 145; `routes/admin` 13, `routes/portal/parent` 13 |
| 27 | Canlıya dağıtım tetikleyicisi | `.github/workflows/saas-deploy.yml` | `on: push: branches: [main]` + `db push --linked` + `functions deploy` + `netlify deploy --prod` → R-01 |

Salt-okunurluk: sentez boyunca depoda yalnız okuma komutları koşuldu; başta ve sonda `git --no-optional-locks status --porcelain` boş. Yerel `main` referansı uzak depodan güncellenmemiş olabilir (DOĞRULANMALI); bu yüzden `dev`–`main` farkı sayıyla anılmadı.
