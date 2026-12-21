# Görev G — Sentez (son hâl): İLK ADIM PORTAL'ı yerel Windows uygulamasına dönüştürme

| | |
|---|---|
| **Tarih** | 2026-11-08 (araştırma turu). Bu revizyon aynı turun son adımıdır; yerel saatle 2026-11-09'da yazıldı. |
| **Depo / dal / HEAD** | `E:/Proje/Kayıt` · `dev` · `d6b4f2c3a5d6fac8e48987dcdad5ca64b2764d6e` |
| **Statü** | **YALNIZ ARAŞTIRMA — depo salt-okunur kaldı.** Depoda hiçbir dosya değiştirilmedi ya da oluşturulmadı; `npm install`, build, `db reset`, vitest, tsc koşulmadı. Revizyonun başında ve sonunda `git --no-optional-locks status --porcelain` boş. İndirilen belgeler yalnız depo dışındaki çalışma klasörüne (scratchpad) kaydedildi. |
| **Yerine geçtiği belge** | `e-sentez.md` (E). Bu belge E'nin **tam** yerine geçer: §0–§9 aynı yapıda düzeltildi ve genişletildi; **§10** çürütme ve eleştiri turunun neyi değiştirdiğini listeler. |
| **Girdiler** | Ham raporlar `a-rol-islev-matrisi.md` (A), `b-web-bulut-abonelik-envanteri.md` (B), `c-veri-erisimi-tasinabilirlik.md` (C), `d-masaustu-teknoloji.md` (D); önceki sentez E; teknik çürütme raporu `f1-curutme-teknik.md` (**F1**: 111 teknik iddia birincil kaynakla sınandı — 87 doğru, 8 yanlış, 16 belirsiz); eksiklik eleştirisi `f2-eksiklik-elestirisi.md` (**F2**: A ve B'de 17 eksik, 11 yanlış, 24 doğrulanan iddia). F1/F2'nin sentezi değiştiren bulguları bu revizyonda **24 ölçüm satırıyla** (≈35 ayrı denetim) depoda ya da birincil kaynakta yeniden ölçüldü (Ek-1 #28–#51). |
| **Okur** | Yazılımcı olmayan ürün sahibi + sonraki planlama turunun teknik ajanları |

**Okuma kılavuzu.** `[A §2]` = kaynak raporun bölümü; `[F1 T14]` = F1'in iddia satırı; `[F2 E-04]` / `[F2 Y-07]` = F2'nin eksik / yanlış bulgusu. **DOĞRULANMALI** = kanıt eksik, deneme ya da ölçüm gerekir. **TAHMİN** = ölçülmemiş kestirim. **🔒** = yalnız sizin yapabileceğiniz adım (hesap, parola, ödeme, hukuk, canlı veri). Kararlar `K-01…K-18` (§7), teknik deneme kapıları `DK-1…DK-14` (§2.5) diye adlandırıldı; kaynak raporlardaki farklı numaralar §7.0'daki tabloyla eşlenir. **(F)** işareti bu revizyonda değişen ya da eklenen maddeyi gösterir; ayrıntı §10'da.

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
- **Teknik deneme (spike):** Mimari kesinleşmeden önce yapılan birkaç günlük küçük kanıt denemesi.
- **Kod imzalama:** Kurulum dosyasına yayıncının doğrulanmış kimliğini ekleyen dijital imza; yoksa Windows "bilinmeyen yayıncı" uyarısı verir.
- **SmartScreen / Akıllı Uygulama Denetimi (Smart App Control, SAC):** Windows'un tanımadığı programlara karşı uyarı (SmartScreen) ve Windows 11'de doğrudan engel (SAC) mekanizmaları.
- **drand:** Kura çekilişinde kullanılan, herkesin doğrulayabildiği dış (internetten gelen) rastgelelik kaynağı.
- **(F) Visual C++ çalışma zamanı (VC++ runtime):** C++ ile derlenmiş Windows programlarının ihtiyaç duyduğu ortak Microsoft kitaplık paketi; Windows'la birlikte gelmez.
- **(F) libpq:** PostgreSQL'e bağlanmak için kullanılan istemci kitaplığı (`libpq.dll`).
- **(F) Microsoft Store / MSIX:** Windows'un uygulama mağazası ve kullandığı paket biçimi; Mağaza'dan dağıtılan uygulamayı Microsoft yeniden imzalar.
- **(F) Yerel ayar / sıralama kuralı (locale / collation):** Veritabanının metinleri hangi alfabe sırasıyla dizdiği ve büyük/küçük harfi nasıl eşlediği ayarı (Türkçede `I`/`ı`, `İ`/`i` farkı bu ayara bağlıdır).
- **(F) KVKK 2018/10 kararı:** Kişisel Verileri Koruma Kurulu'nun özel nitelikli kişisel veriler (ör. sağlık) için "yeterli önlemler" kararı.

---

## §0 Yönetici özeti

- **Büyüklük:** Büyük bir dönüşüm, ama baştan yazım değil. Asıl iş kuralları (yoklama, aidat, kura, sağlık, rapor…) veritabanının içindeki **303 SQL işlevinde** yaşıyor ve **7.197 otomatik test iddiasıyla** korunuyor; bunlar olduğu gibi bilgisayarınıza taşınabiliyor. Çürütme turu (F1, F2) bu ana sonucu **değiştirmedi**; işin sınırlarını genişletti (aşağıda).
- **Yapılacak iş üç kümede:** (1) web/bulut parçalarını ve aboneliği sökmek — 149 bulut kaleminin 81'i tümden kalkar, abonelik izi 325 dosyada; (2) dört rolü tek yöneticide birleştirmek — 111 rol işlevinin **50'si** yöneticide zaten var, **9'u** taşınır, 18'i biçim değiştirir, 32'si kalkar **(F)** (velinin "ilaç kayıtları" görünümü yöneticide aslında yok — F2 düzeltmesi); (3) masaüstü gövdesini, kurulum–güncelleme–yedek–**şifreleme** düzenini kurup canlı veriyi taşımak.
- **Önerilen teknik yol (değişmedi):** Electron + bilgisayara gömülü **gerçek PostgreSQL 17** + PostgREST, RLS ve okul kimliği sütunları korunarak. Ekranlar ve veri kodu neredeyse aynen kalır; mantık yeniden yazılmaz. **(F)** Veritabanının Windows kaynağı artık belli: theseus-rs **PostgreSQL 17.11.1** (yedek araçları dahil). Önce **3–5 günlük** teknik deneme (E'de 2–3 gün); geçemezse yedek yol PGlite (tek süreçli gömülü veritabanı).
- **(F) Çürütme turunun getirdiği dört büyük düzeltme:**
  1. Gömülü veritabanı ve ara program **Windows'a ek kitaplık ister** (PostgreSQL → Visual C++ çalışma zamanı; PostgREST → `libpq.dll`). Temiz bir bilgisayarda açılmayabilir ve "yönetici izni istemeden kurulum" hedefini zorlar.
  2. Bu iki programın paketindeki ≈190 çalıştırılabilir dosyanın **hiçbiri imzalı değil**. Windows 11'de Akıllı Uygulama Denetimi açıksa imzasız sürüm **hiç çalışmaz**. Çare: paketi kırpıp kendi sertifikamızla imzalamak ya da E'de hiç ele alınmamış **Microsoft Store** yolu (Microsoft yeniden imzalar; kayıt ücretsiz).
  3. KVKK'nın **2018/10** sayılı kararı (resmî metin okundu) çocukların sağlık bilgisi gibi özel nitelikli verinin **şifreli saklanmasını** ve anahtarın ayrı yerde tutulmasını istiyor; E'deki "BitLocker açık mı diye bak, uyar" yetmeyebilir → yeni karar **K-17**.
  4. Rol ve web sökümünde E'nin görmediği **gizli bağımlılıklar**: hız sınırlayıcıya bağlı üç KVKK dışa aktarma işlevi; altı ürün işlevine gömülü iki adımlı doğrulama kapısı; 30 işlevde sabit `'owner'` yazımı; kura modülünün kendi rol çözücüsü; yıl devrinin sınıf–öğretmen tablosuna bağlılığı; "Görüşme Notları" için **yeni tablo** gereği; Electron'da "kaydedilmemiş değişiklik" uyarısının pencereyi **sessizce kapanmaz** hâle getirmesi.
- **Önerilen sıra — "önce küçült, sonra taşı" (değişmedi):** aboneliği, ürün sahibi panelini ve rolleri bugünkü sağlam test hattında sök/birleştir; sonra küçülmüş uygulamayı masaüstüne yerleştir; en son canlı veriyi taşı, pilot kullan, bulut hesaplarını kapat.
- **Taslak yol haritası:** 11 aşama (Y0–Y10), kabaca **42–64 iş akışı koşusu** (TAHMİN; E'de 35–55 — eklenen işler §10.4; ölçek için proje geçmişi: G116 bağımlılık yükseltmesi 14 koşu, G113 dalga 1 sekiz koşu).
- **En kritik kararlar:** **K-01** teknik yol + deneme; **K-02** canlı verinin ne zaman taşınacağı; **K-04** yedekleme (tek bilgisayar = tek arıza noktası); **(F) K-17** özel nitelikli verinin şifrelenmesi. Bunlardan önce bir **hızlı teyit**: **(F) K-16** — "memur" derken muhasebe rolünü mü kastettiniz? (kodda "memur" adlı rol yok).
- **Acil süreç uyarısı (F1 T110 doğruladı):** Geçiş bitene kadar `dev` → `main` birleştirmesi yapılmamalı. `main`'e her gönderim canlı veritabanına göç uygular (`.github/workflows/saas-deploy.yml` → `db push --linked`); söküm göçleri oraya ulaşırsa canlı okul verisi bozulur (§6 R-01).
- **Sizden 18 karar (§7.1) ve 11 olgu bilgisi (§7.3) bekleniyor;** her kararda önerilen varsayılan var. 🔒 adımlarınız: canlı verinin tam yedeği, canlı ölçüm sorguları (artık veritabanı yerel ayarı da), veli/öğretmenlere duyuru, sertifika/Mağaza/hesap işlemleri, hukukçu görüşü.

---

## §1 Bugünkü durum — sayılarla

### 1.1 Uygulamanın boyutu (yeniden ölçülenler Ek-1'de)

| Varlık | Sayı | Kaynak / komut |
|---|---|---|
| Sayfa (ekran) dosyası | `apps/web/src/routes/` altında **145** `.tsx`; yönlendiricide (`routes/router.tsx` › `createAppRouter`) **98** `path:` kaydı (yönlendirmeler dahil) | Ek-1 #26 |
| Ürün sahibi paneli / veli portalı ekranları | `routes/admin` **13** dosya · `routes/portal/parent` **13** dosya (11 alt rota + "Bugün" + kabuk) | Ek-1 #26; [A §4] |
| Arayüz kodu | **760** `.ts/.tsx` dosya, ≈**153 bin** satır; **56** özellik klasörü (`features/`) | [C §0.1]; Ek-1 #5 |
| **(F)** Okul bağlam kancası | `hooks/use-organization.tsx` › `useOrganization`: **120** dosya anar (C'nin `useOrganization(` çağrı kalıbıyla 114); 41 dosyada **168** `.eq('organization_id', …)` süzgeci | Ek-1 #33; [F2 E-01] |
| Veritabanı tablosu | **90** canlı tablo (+2 görünüm); 90'ının da RLS'i açık | [C §2.1]; Ek-1 #10 |
| SQL işlevi | **303** canlı (270 PL/pgSQL + 33 SQL; gövde ≈25,9 bin satır); istemcinin çağırdığı **154** RPC; **(F)** 30'unda sabit `'owner'`, 35'inde `'teacher'`, 17'sinde `'parent'`, 14'ünde `'accounting'` yazımı | [C §2.1, §1.4]; [F2 §4/5] |
| RLS politikası / tetikleyici | **≈212** / **101** | [C §2.1]; Ek-1 #11 |
| Zamanlanmış iş (gece işleri) | **10** (`pg_cron`) | Ek-1 #18 |
| Dosya kovası (bulutta dosya klasörü) | **9** | Ek-1 #17 |
| Edge Function | **26** (+ ortak `_shared`); ≈11,5 bin kod satırı (`_shared` hariç) | [C §3.1]; Ek-1 #3 |
| Migration | **267** dosya (≈89,6 bin satır); son damga `20261020130000` | Ek-1 #1 |
| pgTAP (veritabanı testi) | **149** dosya (148 + `supabase/tests/veli_portali.sql`), **7.197** iddia | Ek-1 #2, #7 |
| vitest (arayüz testi) | **532** test dosyası (534 izlenen dosya) | Ek-1 #6 |
| e2e (uçtan uca test) | **36** spec (proje kaydına göre 74 test); **(F)** 14'ü rol bağımlı (öğretmen geçen 7, veli 9, muhasebe 1) | Ek-1 #5, #45 |
| İzin anahtarı | **33**; kurucu 33 · yönetici 31 · öğretmen 8 · muhasebe 4 · veli 0 | Ek-1 #13 |
| **(F)** Belgeler | `docs/` altında **409** dosya (315'inde Netlify/Sentry/Supabase/Turnstile/Resend geçer); `teknik-mimari.md` 9.025 satır (304'ünde sağlayıcı adı); "yetkisiz" ekran durumu `UnauthorizedState` **65** dosyada | Ek-1 #35; [F2 E-14] |

### 1.2 Hangi katman web'e / buluta bağlı?

| Katman | Toplam | Web'e / buluta bağlı kısım | Yerelde aynen ya da küçük uyarlamayla kalan | Kaynak |
|---|---|---|---|---|
| Arayüz kodu | 760 dosya, ≈153 bin satır | Supabase'i yalnız **89 dosya** (≈24 bin satır, **%15,6**) tanıyor | **≈%84** Supabase'den habersiz; **(F)** okul bağlam kancası (120 dosya) Mimari 1'de tek üyelik satırıyla değişmeden çalışır | [C §0.1]; Ek-1 #8; [F2 E-01] |
| İstemcinin veri çağrıları | 501 çağrı yeri | **%29**: sunucu programı 94, giriş 32, dosya 17, canlı yayın 4 | **%71** PostgREST çağrısı (tablo 192 + RPC 162) — önerilen mimaride değişmez | [C §1.2] |
| Aynı çağrılar, klasöre göre | 501 | web/SaaS klasörleri 99 (**%20**) + rol portalı/mesaj/özet 69 (**%14**) | çekirdek 333 (**%66**) | [C Ek-3] (sezgisel, DOĞRULANMALI) |
| SQL işlevleri | 303 | ≈112 web/SaaS işlevi (**%37** adet, gövdenin **%23**'ü) + 13 rol yardımcısı | ≈178 alan işlevi (**%59** adet, gövdenin **%76**'sı) | [C §2.6] (sezgisel) |
| Migration | 267 | 124'ü (**%46**) Supabase platform nesnesine atıf yapar, 82'si (**%31**) yalnız "şu anki kullanıcı" işlevine | 61'i (%23) hiç atıfsız; **taklit katmanıyla 267'sinin tamamı** çalışır. **(F)** Taklit katmanı = roller (`anon`, `authenticated`, `service_role`, `authenticator` — 1.386 grant/revoke ifadesi; 233 dosya `authenticated` anar) + `auth`, `storage`, `cron` şemaları + **`extensions` şeması** (pgcrypto orada) | [C §2.7, §2.11]; [F2 E-02]; Ek-1 #42 |
| Edge Function | 26 | 10'u web/SaaS'a özgü (kod satırının **%24**'ü) | 16'sının mantığı (%76) yerelde aynen çalıştırılabilir | [C §3.1] |
| pgTAP | 149 / 7.197 | 145 dosya Supabase'e özgü test kurgusu kullanır; 7 abonelik + 16 platform dosyası (373 + 980 iddia) silinir ya da yeniden yazılır | taklit katmanıyla **≈%97** değişmeden koşar; **(F)** gömülü pakette pgTAP uzantısı yok (DK-2 önkoşulu) | [C §4.1]; [B §3, §7]; [F1 T20] |
| vitest | 532 | 92 dosyada abonelik izi, 101 dosya Supabase istemcisini taklit eder | veri işlevlerinin adları korunursa büyük çoğunluk aynen; **(F)** yönlendirici aynen kaldığı için `tests/routes` (126 dosya, hiçbiri gerçek yönlendiriciyi kurmaz) etkilenmez | [B §7.6]; [C §4.3]; Ek-1 #47 |
| e2e | 36 | 13'ü bulut girişi / e-posta / yönetici anahtarına bağlı; 7 abonelik, 5 platform; **(F)** 14'ü rol bağımlı | PostgREST/EF tabanlı akışların çoğu | [C §4.4]; [B §7.6]; [F2 E-11] |
| İnternet isteyen dış servis | 9 (Supabase, Turnstile, Google giriş, Sentry, Gemini, drand, Netgsm, Resend, Netlify) | 9'unun hiçbiri yerelde **zorunlu değil** | yapay zekâ, hata bildirimi, kura dış rastgeleliği isteğe bağlı kalabilir | [B §0.3] |
| Bulut envanteri (B) | 149 kalem | **81 KALDIR (%54)** | 40 yerel karşılık (%27) · 17 korunur (%11) · 11 karar (%7). **(F)** F2 iki kalemin sınıfını düzeltti (S15 hız sınırlayıcı: KALDIR + üç işlevde yeniden yazım; S31 KVKK: iki veli-yalnız işlev KORU değil DÖNÜŞTÜR) — toplamlar yeniden sayılmadı (±2 kalem) | [B §0.2]; [F2 Y-06, Y-07] |
| Rol işlevleri (A) | 111 | 32 kalkar (%29) | **(F)** 50 yöneticide zaten var (%45; biri kısmen) · **9** taşınır · 18 dönüşür · 2 karar | [A §0.1]; [F2 Y-02, Y-03] |

**Okuma:** Uygulamanın "bulut" bağımlılığı geniş ama **ince**: neredeyse hepsi tek bir kapıdan geçiyor (`apps/web/src/lib/supabase.ts` › `export const supabase`, tüm uygulamanın tek veritabanı bağlantı noktası). Bu kapı değiştirilerek trafiğin tamamı bilgisayardaki yerel servislere yönlendirilebilir [C §1.12]. **(F)** İkinci, daha küçük dikişler tarayıcıya özgü ilkellerdir: yazdırma (`lib/print.ts` › `belgeAdiylaYazdir`, tek `window.print()` çağrısı, 13 dosya kullanır), indirme (`lib/indir.ts` › `blobIndir`, Excel/CSV), pencere kapatma uyarısı (`beforeunload`, 2 dosya) ve sekme görünürlüğü (`visibilitychange`, kura Sahne Modu). Electron'da çalışırlar ama davranışları ayarlanmalıdır (DK-13) [F2 E-07, E-08; Ek-1 #28–#31].

---

## §2 Aday mimariler

Üç aday değerlendirildi [C §5, D §0.2]. Hepsinde ortak işler aynıdır (§2.4); fark, **veritabanının ve iş kurallarının** nasıl taşındığındadır. Masaüstü kabuğu üç adayda da **Electron** önerilir: Node ana süreci 16 sunucu programının mantığını ve veritabanı süreç denetçisini doğrudan barındırabilir [F1 T91]; yazdırma/PDF olgun; Tauri (Rust tabanlı, daha küçük çerçeve) ise Rust bilgisi ya da ek bir Node/Deno yan süreci ister ve PostgreSQL pakete girince boyut avantajı ≈%20–40'a iner [D §1.4, §1.8]. **(F)** D'nin Tauri aleyhine andığı "yan süreçler kısa görevler içindir" atfı kaynakta yok — Tauri'de uzun ömürlü yan süreç mümkündür [F1 T92]; öneri bu gerekçeye dayanmadığı için değişmez.

### 2.1 Mimari 1 — "Aynı motor, masaüstü gövde" (Electron + gömülü gerçek PostgreSQL 17 + PostgREST) — **ÖNERİLEN**

```
Windows masaüstü programı (Electron)
 ├─ Ekranlar: bugünkü React uygulaması (veri kodu DEĞİŞMEDEN)
 │     app:// özel şeması — "standard + secure" kayıtlı (yoksa localStorage kapalı)
 └─ Ana süreç (Node)
     ├─ Yerel ağ geçidi — yalnız 127.0.0.1 (bu bilgisayar)
     │     /rest/v1/*      → PostgREST 16.5 (yan süreç; server-host = 127.0.0.1 AÇIKÇA)
     │                          └→ PostgreSQL 17.11 (yan süreç; 127.0.0.1 + parola, ya da Unix soketi*)
     │     /functions/v1/* → 16 sunucu programının mantığı (Node içinde)
     │     /storage/v1/*   → bilgisayardaki dosya klasörleri
     │     /auth/v1/*      → sabit yerel oturum (2 uç)
     ├─ Köprüler: yazdır · PDF (A4) · "Farklı kaydet" · pencere kapatma onayı
     ├─ Zamanlayıcı: gece işleri + "açılışta kaçırılanı yakala"
     ├─ Göç koşucusu: güncellemede şema değişikliği + öncesinde otomatik yedek
     └─ Süreç denetçisi: pg_ctl ile başlat / "fast" kipte durdur, tek örnek kilidi
 * PostgreSQL 13'ten beri Windows'ta Unix soketi var; PostgREST'in Windows'ta onunla
   çalışması DOĞRULANMALI [F1 T16]. PostgREST'in varsayılan dinleme adresi tüm IPv4
   arayüzleridir ("!4") — 127.0.0.1 açıkça yazılmazsa okul ağına açılır [F1 T15].
```

| | |
|---|---|
| **Korunur** | 267 migration (taklit katmanıyla), 303 SQL işlevi, ≈212 politika, 101 tetikleyici, 7.197 pgTAP iddiasının ≈%97'si, istemcinin 354 PostgREST çağrısı ve `supabase-js` kütüphanesi, arayüzün ≈%92–98'i, **(F)** okul bağlam kancası (`useOrganization`, 120 dosya; tek `owner` üyelik satırıyla), 16 sunucu programının mantığı, `packages/shared` (%100), Docker'lı geliştirme ve test hattı |
| **Değişir** | `lib/supabase.ts` (trafik yerele yönlendirilir), giriş → sabit yerel oturum + uygulama kilidi, dosya deposu → yerel klasör, gece işleri → uygulama içi zamanlayıcı, PDF üretimi → ana süreç, sayfa sunumu → özel `app://` adresi, güvenlik başlıkları → Electron ayarı, **(F)** yazdır/indir/kapatma köprüleri (DK-13), kurulum/güncelleme/yedek/şifreleme denetimi (yeni) |
| **Silinir** | Supabase Auth/GoTrue (bulut giriş servisi), bulut dosya servisi, canlı yayın (Realtime), Netlify, sunucu programı çalışma ortamı (Deno), 10 web-özgü sunucu programı |
| **Artı** | Mantık yeniden yazılmaz → en düşük hata riski; test güvenlik ağı korunur; canlı veri `pg_dump` (veritabanı dökümü aracı) ile doğrudan taşınır; geliştirme hattı kesintisiz sürer; işe yaramazsa PGlite'a geçiş yolu açık |
| **Eksi** | İki yan süreç (`postgres.exe`, `postgrest.exe`); **(F)** ek Windows kitaplıkları: PostgreSQL ikilileri `VCRUNTIME140.dll` (Visual C++ 2015–2022) ister, PostgREST `libpq.dll` (+ bağımlıları) ister [F1 T14, T111]; **(F)** paketteki ≈190 çalıştırılabilir dosyanın hepsi imzasız (kırpılınca azalır) [F1 T54, T55]; kurulum ≈125–160 MB (TAHMİN — F1 bileşenleri ölçtü, toplamı ölçemedi [T89]); Türkçe kullanıcı adı yolu, "yönetici olarak çalıştır"; ileride PostgreSQL ana sürüm yükseltmesi zahmetli |
| **Büyüklük** | **ORTA** altyapı işi (≈14 iş paketi; E'de 12 — köprüler ve şifreleme denetimi eklendi) [C §5.1]; ürün sadeleştirmesi (abonelik, roller) bunun dışında ve her mimaride aynı |
| **Risk türü** | Operasyonel (Windows'ta çalıştırma ve imza) — teknik denemeyle ölçülebilir |

### 2.2 Mimari 2 — "Tek süreçli gömülü motor" (Electron + PGlite)

| | |
|---|---|
| **Korunur** | SQL varlığı ⚠ %90–100 (motor PostgreSQL 18.6; üretim 17 — uyum DOĞRULANMALI), arayüz, `packages/shared` |
| **Değişir** | PostgREST yok → 354 PostgREST çağrısı için ya bir "çevirici" yazılır ya da 89 veri dosyası yeniden yazılır; sunucu programlarındaki 195 veri çağrısı da yeniden bağlanır |
| **Silinir** | Mimari 1'deki bulut parçaları + PostgREST |
| **Artı** | Yan süreç, port, güvenlik duvarı, "yönetici" ve Türkçe yol sorunu yok; ARM dahil her işlemcide aynı |
| **Eksi** | Sürüm 0.5.15, rozeti "alfa"; tek bağlantı; ikincil ölçüme göre ≈575–650 MB bellek; 2026'da bildirilmiş "veri klasörü açılamıyor" ve uzun çalışma hataları; `pg_cron` yok. **(F)** pgTAP uzantısı PGlite'ta **var** (`@electric-sql/pglite-pgtap` 0.0.16); belirsiz olan, projenin 149 dosyasının taklit katmanıyla koşması [F1 T19] |
| **Büyüklük** | **BÜYÜK** |
| **Risk türü** | Motor olgunluğu |

### 2.3 Mimari 3 — "Hafif ama yeniden yazım" (Electron + SQLite)

| | |
|---|---|
| **Korunur** | Arayüzün ≈%80–85'i, `packages/shared`, kura motorunun TypeScript ikizi |
| **Değişir / yeniden yazılır** | 303 SQL işlevi (≈25,9 bin satır, para/kura/KVKK mantığı dahil) TypeScript'e; 90 tablonun yapısı; 89 dosyalık veri katmanı; **(F)** okul bağlam kancası ve 168 `organization_id` süzgeci (okul kimliği sökülürse); 101 taklitli test; 36 e2e |
| **Silinir** | ≈212 RLS politikası, 7.197 pgTAP iddiası (kod olarak), migration geçmişi |
| **Artı** | En hafif çalışma ortamı: yan süreç yok, veri tek dosyada, kolay yedek, hızlı açılış |
| **Eksi** | En yüksek hata (regresyon) riski; test güvenlik ağının kaybı; çok uzun süre "yarım ürün" |
| **Büyüklük** | **ÇOK BÜYÜK** |
| **Risk türü** | Yeniden yazım kapsamı |

### 2.4 Her mimaride ortak işler

Gece işleri için uygulama içi zamanlayıcı (açılışta telafi) · 9 kovanın 8'i yerel klasöre (destek ekleri kovası kalkar) · giriş/oturumun yerel kilitle değişmesi · sunucu programlarının yerel karşılığı · canlı verinin tek seferlik aktarımı · güncellemede şema göçü + öncesinde otomatik yedek · yedekleme/geri yükleme · **(F)** tarayıcı ilkellerinin masaüstü köprüsü (yazdır, PDF, indir, pencere kapatma) · **(F)** KVKK 2018/10 önlemleri (şifreleme, anahtarın ayrı tutulması, işlem kaydı) · **(F)** kod imzalama ya da Mağaza dağıtımı · ürün sadeleştirmesi (abonelik, roller, platform) [C §5.0].

### 2.5 Gerekçeli tek öneri ve karar kapısı

**Öneri: Mimari 1**, **RLS ve `organization_id` (okul kimliği) sütunları korunarak** (tek sabit okul satırı, tek yönetici üyelik satırı). Gerekçe: iş kurallarının yaşadığı yer SQL; onları ve test ağını %100 taşıyan tek yol bu; istemci dikişi tek dosyada; canlı veri aynı şemaya doğrudan taşınır; belirsizlik mantıkta değil Windows operasyonunda ve kısa bir denemeyle ölçülebilir [C §6.1, D §0.3]. `organization_id`'yi sökmek 83 tabloyu, 249 SQL işlevini, 134 politikayı, istemcinin 233 işlevini **(F)** ve okul bağlam kancasının 120 tüketicisini etkiler, hiçbir kazanç getirmez [C §5.5; F2 E-01]. **(F)** İkili kaynağı: **theseus-rs PostgreSQL 17.11.1** (2026-10-18; x64 ve ARM64; `pg_dump`, `pg_restore`, `psql`, `pg_ctl`, `initdb`, `pg_upgrade` dahil; pgcrypto var, `pg_cron` yok; SBOM'lu) — paket kırpılır (Python/Tcl ≈40 MiB) ve kendi sertifikamızla imzalanır [F1 T10, T12; Ek-1 #48]. PostgREST 16.5'in güvenlik notundaki 17.11 alt sınırını karşılar [F1 T03].

**Karar kapısı — 3–5 günlük teknik deneme (C'nin S1–S7 ve D'nin K1–K8 maddeleri birleştirildi; F1/F2 ile genişletildi):**

| # | Deneme | Geçme ölçütü (eşikler sizinle netleşir) |
|---|---|---|
| DK-1 | Windows'ta theseus PostgreSQL 17.11.1 (kırpılmış) + `initdb` (**(F)** yerel ayar **üretimle aynı** — 🔒 canlıda ölçülür; saat dilimi UTC) + Supabase taklit katmanı (roller `anon`/`authenticated`/`service_role`/`authenticator`; `auth.users`, **(F)** boş `auth.mfa_factors`, `auth.uid()`/`auth.jwt()`; `storage.*`; `cron.*`; **(F)** `extensions` şeması + pgcrypto oraya) + 267 migration (ya da tek "son durum" şema dosyası) | hatasız; süre ve disk boyutu ölçülür; **(F)** Ç, Ğ, İ, Ö, Ş, Ü ile başlayan adlar üretimle aynı sırada dizilir |
| DK-2 | **(F)** Önkoşul: pgTAP uzantı dosyaları `share/extension` altına eklenir, koşucu seçilir (Perl + `pg_prove` ya da psql tabanlı) [F1 T20]; sonra 149 pgTAP dosyası gömülü veritabanına karşı | ≥ %95 geçer; kalanlar (MFA/cron/dosya taklidi) sınıflanır |
| DK-3 | `supabase-js` → yerel ağ geçidi → PostgREST 16.5 + sabit kimlik belirteci: 10 temsilci akış (çocuk listesi, fatura listesi, kura işlemi, belge yükleme, PDF). **(F)** `server-host = 127.0.0.1`; `libpq.dll` ve bağımlıları `postgrest.exe` ile aynı klasörde (theseus'un MSVC `libpq.dll`'i ile uyum ya da zonky paketindeki altı DLL) [F1 T14] | arayüz kodu değişmeden çalışır; **(F)** `postgrest.exe` temiz makinede ek kurulum olmadan açılır |
| DK-4 | Sunucu programları Node kabuğunda: `document-pdf`, `manage-child-documents`, `manage-fees` | kaynak kodda sıfır değişiklik |
| DK-5 | Sabit yerel oturum (`hooks/use-session.tsx`, `routes/guards.tsx`, **(F)** `hooks/use-organization.tsx` değişmeden; tek `owner` üyelik satırı, `email_confirmed_at` dolu) | uygulama açılır; aktif okul tek satırdan çözülür |
| DK-6 | Temiz Windows 10 22H2 ve Windows 11 sanal makinesinde (**(F)** Visual C++ çalışma zamanı **kurulu olmadan**): kur → aç → güncelle → kaldır | yönetici izni istemez **ya da** VC++ için tek seferlik izin net biçimde istenir (aday çözüm: `vcruntime140.dll`'i uygulamayla taşımak — lisans incelemesi gerekir) [F1 T111]; veri korunur; Güvenlik Duvarı istemi çıkmaz |
| DK-7 | Türkçe karakterli kullanıcı adı (ör. `Çağlar Şimşek`) ile kurulum. **(F)** Kullanıcı-başına kurulum yolu `%LOCALAPPDATA%\Programs\…` kullanıcı adını içerdiğinden **hem ikili hem veri klasörü** sınanır [F1 T45] | veritabanı kurulur ve açılır (olmazsa ASCII kök stratejisi) |
| DK-8 | "Yönetici olarak çalıştır" (yükseltilmiş oturum) ve UAC'si kapalı yönetici hesabıyla açılış. **(F)** PostgreSQL bu iki durumda doğrudan başlatmayı reddeder; `pg_ctl` ve `initdb` kısıtlı jetonla başlatır (kaynak kodda doğrulandı) [F1 T04, T05] | ya çalışır (`pg_ctl` yolu) ya da net uyarı |
| DK-9 | Sert kapatma / elektrik kesintisi / Windows oturum kapatma. **(F)** Durdurma `pg_ctl stop -m fast` ile; `embedded-postgres` kitaplığının `taskkill /f` durdurması ve `%TEMP%`'e parola dosyası yazması kullanılmaz [F1 T07] | sonraki açılışta kendini kurtarır, veri kaybı yok |
| DK-10 | Defender + Akıllı Uygulama Denetimi (zorlayıcı kip) + SmartScreen, imzalı/imzasız. **(F)** Yüklenen her DLL için engel var mı; uygulama içi güncelleme indirmesi "web'den geldi" işaretini (Mark of the Web) taşıyor mu [F1 T55, T65] | davranış kayda geçer; imzalanacak dosya listesi çıkar |
| DK-11 | Açılış süresi, bellek (Windows 10, 8 GB RAM) ve kurulum boyutu | öneri: açılış < 15 sn, toplam RAM < 1,2 GB |
| DK-12 | PGlite karşılaştırması (yedek yol için): aynı migration'lar + pgTAP alt kümesi (uzantı PGlite'ta var) | Mimari 2'nin canlı kalıp kalmayacağı |
| **DK-13** (F) | Tarayıcı ilkelleri köprüsü: `belgeAdiylaYazdir` (yazdırma penceresi ve "PDF olarak kaydet" dosya adı önerisi `document.title`'dan); `blobIndir` → `will-download` kayıt penceresi [F1 T86]; **`beforeunload`** — Electron'da onay penceresi çıkmaz, kapanış **sessizce iptal** olur → ana süreçte `will-prevent-unload` ile Türkçe onay (Ek-1 #31); `useBlocker`; `visibilitychange` (Sahne Modu ayrı pencerede); `app://` şemasının `standard` + `secure` kaydı (Ek-1 #32); `printToPDF`'te A4 (varsayılan Letter) [F1 T82] | 13 yazdırma ekranı, Excel/CSV indirme, "kaydedilmemiş değişiklik" uyarısı ve Sahne Modu Electron'da doğru davranır |
| **DK-14** (F, K-06'ya bağlı) | Microsoft Store yolu: Electron + `postgres.exe`/`postgrest.exe` yan süreçleri Mağaza paketinde (`appx`/MSIX) çalışıyor mu; veri klasörü **AppData dışında** (Mağaza paketinde AppData'ya yazılan yeni dosyalar kaldırmada silinir — Ek-1 #50); 🔒 Partner Center ön kaydı (hesap türü, Türkiye'den kayıt, listeden gizleme) [F1 T64] | yol açılır ya da kapanır |

Kapılar geçmezse: Mimari 2 (PGlite) DK-12 sonuçlarıyla yeniden değerlendirilir; Mimari 3 yalnız ürün ciddi küçülürse düşünülür. DK-14 yalnız K-06'da Mağaza seçeneğine ilgi varsa koşulur.

### 2.6 Araştırmada DOĞRULANMALI kalan teknik noktalar

**(F) Bu turda kapananlar** [F1 §3 S11; Ek-1]:
- ~~PostgreSQL 17.11+ için Windows ikili kaynağı~~ → **çözüldü:** theseus-rs 17.11.1, x64 + ARM64, tam araç seti [F1 T10; Ek-1 #48].
- ~~Yan süreç ikililerinin imza durumu~~ → **çözüldü: hepsi imzasız** (theseus, zonky, PostgREST) [F1 T54]. Açık kalan: SAC'nin DLL'lere etkisi (aşağıda 10).
- ~~"Yönetici olarak çalıştır"~~ → kaynak kodda doğrulandı [F1 T04, T05]; fiilî deneme DK-8.
- ~~Electron'da "Farklı kaydet"~~ → `will-download`'da kayıt yolu verilmezse kayıt penceresi çıkar [F1 T86].
- ~~Playwright'ın Electron desteği~~ → deneysel, Electron 21+; test derlemesinde `nodeCliInspect` sigortası kapatılmamalı [F1 T85].
- ~~NSIS varsayılanları, `r2.dev`, S modu, drand CORS, PostgreSQL 19 saydam şifreleme, `drand-client` imza şeması~~ → çözüldü [F1 T45, T37, T75, T101, T93, T102].
- ~~`window.print()` (12 yer)~~ → yanlış sayım: 12 satırın 11'i yorum; tek gerçek çağrı `lib/print.ts` › `belgeAdiylaYazdir` [Ek-1 #28].

**Hâlâ açık (etki sırasıyla):**
1. **(F) Üretim veritabanının yerel ayarı (sıralama + harf katlama).** Yerel `initdb` üretimle **aynı** kurulmalı. `C` seçilirse Türkçe harfler Z'den sonra sıralanır (sunucu tarafı sıralama 37 dosyada `.order(` ile; SQL'de `order by c.first_name`, `ch.last_name`, `c.name` vb.); Türkçe Windows varsayılanı (tr-TR) seçilirse `lower('I')` = `ı` gibi davranışlar e-posta/ad karşılaştırmasını bozar. `packages/shared/src/turkish-search.ts` başlık yorumu üretimin "tr_TR OLMAYAN" yerel ayarda olduğunu söylüyor; kesin değer 🔒 canlıda ölçülür [F1 T27; C §2.10; Ek-1 #44].
2. **(F) Visual C++ çalışma zamanı:** theseus ve zonky PostgreSQL ikilileri `VCRUNTIME140.dll` ister; Windows'un parçası değil; sistem geneli kurulum yönetici izni ister; uygulamayla taşıma lisans incelemesi ister; hedef bilgisayarda zaten kurulu olabilir [F1 T111, B15].
3. **(F) `libpq.dll`:** `postgrest.exe` bunu statik olarak ister (temiz Windows 10'da açılmama vakası var); theseus'un MSVC `libpq.dll`'i ile uyum çalıştırılarak denenmeli [F1 T14, B16].
4. Türkçe karakterli kullanıcı adı/yol: `initdb --pwfile` geçici klasör sorunu; **(F)** hem veri hem ikili klasörü — veri ve ikililerin ASCII kökte (ör. `C:\IlkAdimPortal\`) tutulması ve izinleri [D §3.5; F1 T26, T45].
5. **(F) pgTAP gömülü paketlerde yok:** uzantı dosyaları + koşucu (DK-2 önkoşulu) [F1 T20].
6. Supabase taklit katmanının yeterliliği: tek yerel kullanıcının `email_confirmed_at` alanı dolu olmalı, yoksa bütün yetki yardımcıları boş döner (`eposta_dogrulanmis()`) [C §2.3]; **(F)** `auth.mfa_factors` boş tablo olmalı (altı ürün işlevindeki satır içi iki adımlı doğrulama kapısı "faktörsüz hesapta açık" çalışır) [F2 E-03]; **(F)** pgcrypto `extensions` şemasında olmalı (çağıran 27 işlev tanımı `search_path = public, extensions` taşır; C'nin "public'te olmalı" ifadesi kodla çelişir) [Ek-1 #42].
7. Tek "son durum" şema dosyasının (baseline) 267 migration'la aynı sonucu verdiği (şema karşılaştırması + pgTAP) [C §2.11].
8. Node kabuğunda sunucu programları: `npm:` içe aktarma eşlemesi, `Deno.serve` taklidi, `import.meta.url` [C §3.3].
9. PDF: `pdf-lib` 2021'den beri bakımsız; `@cantoo/pdf-lib` 2.11.1 ya da Electron `printToPDF` (A4 açıkça yazılır; varsayılan Letter) [D §9; F1 T82, T105]. **(F)** Gömülü yazı tipi 45,7 KB (B'deki ≈551 KB eski fonttu) — taşıması ucuz [F2 Y-05].
10. **(F)** Akıllı Uygulama Denetimi'nin imzasız DLL'leri de engellemesi; buna göre imzalanacak dosya sayısı (kırpılmamış theseus paketinde 190 çalıştırılabilir dosya) [F1 T55, B5].
11. **(F)** Microsoft Store yolunun uygulanabilirliği (DK-14): yan süreçler, veri klasörü, hesap türü (okul işletme yazılımı → "şirket" hesabı gerekebilir), Türkiye'den kayıt, listeden gizleme [F1 T64, B10].
12. **(F)** Sertifika sağlayıcılarının (SSL.com, Certum) Türkiye'den başvuru kabulü [F1 T60]; Windows'un Türkçe uyarı metinleri (gerçek ekran görüntüsüyle) [F1 T63].
13. **(F)** PostgREST'in Windows'ta Unix soketiyle çalışması (çalışmazsa 127.0.0.1 + parola + kimlik belirteci yeterli) [F1 T16, B9].
14. Açılış süresi, bellek, kurulum boyutu (Windows'ta hiç ölçülmedi) [D §1.4, §3.8; F1 T89].
15. **(F)** Electron'da "PDF olarak kaydet" dosya adının `document.title`'dan gelmesi ve blob indirmede kayıt penceresi (DK-13) [F2 E-07].
16. Geliştirme–çalışma paritesi: testler Docker'lı Supabase'de (gerçek `auth` şeması), masaüstü taklit katmanda koşacak; CI'da Windows koşucusuyla gömülü veritabanına karşı pgTAP koşusunun kota/maliyeti.
17. **(F)** Windows 10 tüketici ESU'sunun (ek güvenlik güncellemesi) 12 Ekim 2027'ye uzatıldığı — ikincil kaynaklar; birincil Microsoft sayfası 403 verdi [F1 T74, B11].
18. **(F)** Windows Güvenlik Duvarı'nın 127.0.0.1'e bağlı `postgres.exe` için istem gösterip göstermediği; antivirüs yanlış-pozitifi [F1 B8].

---

## §3 Tek yönetici rolü — birleştirme önerisi

### 3.1 Sayılar [A §0.1, F2 düzeltmesiyle]

| Rol | İşlev | Yöneticide zaten var | Taşınır | Dönüşür | Kalkar | Karar |
|---|---|---|---|---|---|---|
| Öğretmen | 39 | 24 | 4 | 5 | 5 | 1 |
| Muhasebe | 24 | 14 | 3 | 1 | 6 | 0 |
| Veli | 48 | **12** (biri kısmen: V-03) | **2** | 12 | 21 | 1 |
| **Toplam** | **111** | **50** | **9** | **18** | **32** | **2** |

**(F) Düzeltme** [F2 Y-02, Y-03; Ek-1 #36]: velinin ilaç kayıtları görünümü (V-21) A'da "zaten var" sayılmıştı; yöneticinin bu kayıtları gördüğü tek yer Öğretmen Odası › İlaç sekmesi (salt-okunur) — Sağlık ekranında ve çocuk detayında ilaç kaydı listesi yok, yalnız profildeki serbest metin `medication_notes` var. Öğretmen Odası dağıtılınca yönetici bu görünümü kaybeder → **TAŞI**. Künye kartı (V-03) kısmen var: çocuk detayının Genel sekmesinde sınıf öğretmeni adı yok.

**(F) "Memur" notu** [F2 E-15; Ek-1 #34]: İsteğinizdeki "memur" kelimesi kodda geçmiyor; uygulamanın giriş rolleri kurucu, yönetici, öğretmen, muhasebe, veli. A bunu sessizce "muhasebe" saydı. Bu okuma **K-16**'da sizden teyit edilir; yanlışsa muhasebenin 24 satırı yeniden değerlendirilir.

İzin düzeyinde iş yok: öğretmenin 8 ve muhasebenin 4 izin anahtarının hepsi yöneticide zaten var (Ek-1 #13). Gerçek iş, yöneticiyi **açıkça reddeden** işlemler, ekran/pano parçaları ve **(F)** izin anahtarı yerine sabit rol adı kullanan işlevlerdir (§3.5).

### 3.2 Taşınacak işlevler (yöneticiye açılır)

| Kaynak | İşlev | Yeni yeri / yeniden çerçeveleme |
|---|---|---|
| Ö-02 | Yoklama eylem kartı ("Bugünkü yoklama N / M — Yoklama al") | Birleşik panoda sabah rutini kartı |
| Ö-05 | Öğretmen hızlı eylemleri (Günlük Rapor Ekle, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı, Yoklama Al) | Birleşik "Yeni" menüsü |
| Ö-15 | İlaç kaydı (bugün yalnız öğretmen: `log_medication`) | Sağlık › "İlaç Kayıtları" + hızlı eylem; veritabanı kapısı öğretmenden yöneticiye; rıza kapısı kalır |
| **V-21** (F) | İlaç kayıtlarının dökümü (bugün yöneticide yalnız Öğretmen Odası › İlaç sekmesi, salt-okunur) | Sağlık › "İlaç Kayıtları" listesi (Ö-15 ile aynı ekran); Öğretmen Odası dağıtılmadan **önce** kurulur |
| Ö-16 | Gelişim raporu yaz/yayınla (+ yapay zekâ taslağı) | Yeni menü öğesi "Gelişim Raporları"; yazdır/PDF; yapay zekâ K-12'ye bağlı |
| M-02, M-03 | Tahsilat özeti, gider kategori kırılımı | Panoda katlanır "Finans" bölümü |
| M-16 | "Gelir Ekle" kısayolu | Birleşik "Yeni" menüsü |
| V-27 | Çocuğun veri paketi (KVKK erişim hakkı) | Çocuk detayı › "Veri paketi (KVKK)"; üretici bugün veli kimliğine bağlı (`log_data_export` yalnız velilik kimliğiyle), yönetici için uyarlanır (DOĞRULANMALI) |
| **V-03** (F, kısmen) | Künye kartındaki sınıf öğretmeni adları | Çocuk detayı › Genel sekmesine "Sınıf öğretmeni" satırı (personel kaydından; Ö-37 dönüşümüyle birlikte) |

### 3.3 Dönüştürülecekler (işlev yaşar, biçimi değişir)

| Bugün | Yerelde (öneri) | Bağlı karar |
|---|---|---|
| Öğretmen–veli mesajlaşması + Mesaj Merkezi (Ö-12, V-10, V-42) | **Görüşme Notları:** veliyle telefon/yüz yüze/WhatsApp görüşmesi çocuk dosyasına tarih, kanal, özet ve takip günüyle kaydedilir; takip günü gelenler panoda. **(F) Yeni tablo gerekir** (migration + RLS + pgTAP): mevcut `communication_logs` bir çıktı üretim günlüğüdür (yalnız tebligat/hatırlatma/resmî yazı/kayıt belgesi türü, "üretildi/kopyalandı/yazdırıldı" eylemi, ≤ 200 karakter başlık); çocuk bağı, kanal, not gövdesi, takip tarihi yok [F2 Y-04; Ek-1 #37] | K-10, K-11 |
| Velinin mazeret bildirimi (V-15) | **Mazeret kaydı ekle:** yönetici girer, tek adımda onaylı; yoklamaya "mazeretli" yazılır (veli-yalnız `create_absence_notice` kapısı yeniden yazılır) | — |
| Velinin dekont yüklemesi + onay kuyruğu (V-18, M-08) | Tahsilat kaydına isteğe bağlı **"Belge ekle"** (dekont/makbuz fotoğrafı ya da PDF); kuyruk kalkar. **(F)** Bugünkü imzalı yükleme akışı (`manage-payment-receipts` sunucu programı + `payment-receipts` kovası) yönetici için yeniden kullanılır; veli-yalnız `submit_payment_receipt` düşer — B'nin bu altyapıya verdiği "yerel karşılık" sınıfı bu karara bağlıdır [F2 E-17] | K-10 |
| Velinin rıza vermesi / KVKK talebi (V-25, V-26) | Islak imzalı **rıza formu yazdır** + yönetici kaydı (+ tarama eki); "KVKK talebi kaydet". **(F)** Yönetici adına rıza bugün de var (`set_consent`); veli-yalnız `set_own_consent` ve `create_kvkk_request` yalnız `guardians.user_id = auth.uid()` olan hesapla çalışır → olduğu gibi kullanılamaz, yönetici kaydı için yeniden yazılır (B'nin "KORU" sınıfı bu ikisi için yanlış) [F2 Y-06] | K-15 |
| Duyuru, günlük akış, gelişim raporu, karne, galeri (V-09, V-11, V-19, V-20, V-30) | **Çıktı:** A4 yazdır/PDF, metni kopyala, sınıf telefon listesi, foto arşivi; okundu izleri kalkar. **(F)** Hepsi `belgeAdiylaYazdir` / `blobIndir` ilkellerine dayanır (DK-13). Foto arşivi için öneri **seçilen klasöre dosya olarak kaydet**: ZIP yeni bir paket ister (bugün doğrudan bağımlılık yok, yalnız `exceljs`'in dolaylı `jszip`'i) [F2 E-07, E-10] | K-09 |
| "Yayınla" = veli görsün (Ö-14, Ö-16, Ö-20) | **"Taslak / Hazır"** ayrımı (yarım raporun yanlışlıkla yazdırılmasını önler) | K-10 |
| Öğretmen Odası ekranı (Ö-10) | **Dağıtılır:** sekmeleri kendi menü öğelerine (Günlük Akış, Galeri, Gelişim Raporları, Görüşme Notları, **(F)** İlaç Kayıtları); eski `/portal/teacher?sekme=…` adresleri yönlendirilir | — |
| Sınıf–öğretmen ataması hesap üzerinden (Ö-37) | Personel kaydına bağlanır (öğretmen hesabı gerekmez). **(F)** Etkisi geniş: 7 SQL işlevi (`current_teacher_class_ids`, `current_teacher_child_ids`, `send_message`, `import_teachers_to_staff`, `get_rollover_roster`, `apply_academic_year_rollover`, `get_shared_distributions`) ve 10 arayüz dosyası (`features/children/api.ts`, `features/classes/api.ts`, `features/summaries/api.ts`, `features/data-export/paketler.ts`, `routes/classes/detail.tsx` …); **akademik yıl devri** (`apply_academic_year_rollover` yeni yıla `class_teachers` satırlarını kopyalar) ve devir sihirbazı (`features/academic-year`) da değişir [F2 E-06; Ek-1 #46] | — |
| "Kim yaptı" izi (Ö-38) | İsteğe bağlı **"hazırlayan öğretmen"** seçimi (personel listesinden) | K-10 |
| Öğretmen Özeti / Veli Özeti raporları (Ö-35, V-43) | "Personel ve Sınıf Özeti" / "Veli ve Aidat Takibi" | — |
| Herkese açık ön kayıt formu (V-37) | Yöneticinin "ön kayıt girişi" + boş form yazdır + Excel içe aktarma | K-09 |
| Herkese açık kura sayfaları (V-38) | Yerel tören/**Sahne Modu** penceresi + yazdırılabilir sonuç/tutanak | K-09, K-13 |
| Rol bazlı yardım içerikleri (Ö-31) | Tek yönetici kataloğu | — |

### 3.4 Kaldırılacaklar (32 satır, başlıcaları)

Veli portalı tümüyle (`features/parent-portal` 6.403 satır + `routes/portal/parent` 489 satır; menüsü, mobil alt gezinmesi, zili, yardım içeriği) · okundu işaretleri, okunmamış rozetleri · muhasebenin dar öğrenci listesi ve bu rol için yazılmış `isAccounting` dalları — **(F)** A'nın saydığı `features/fees/api.ts`, `routes/fees/index.tsx`, `useMuhasebeOgrencileri` dışında beş dosyada daha: `features/children/muhasebe-api.ts`, `features/children/components/muhasebe-liste.tsx`, `features/fees/components/generate-invoices-dialog.tsx`, `features/fees/disa-aktarim.ts`, `features/reminders/api.ts` [F2 E-12] · davet akışları (öğretmen/veli/muhasebe) · dört menü ağacı → bir · beş pano varyantı → bir · rol rozetleri (**(F)** `RoleBadge` 5 dosyada; A'da 7 [F2 Y-01]) ve giriş ekranındaki rol kartları · öğretmene "şube taslağı paylaşma" · "Bekleyen Dekontlar" ve "Hızlı Bağlantılar" pano blokları · **(F)** 14 rol bağımlı e2e senaryosu yeniden yazılır ya da silinir (adı A ve B'de geçmeyenler: `duyuru-analitik`, `operasyon`, `sube-dagitimi`, `yeni-menusu`) [F2 E-11; Ek-1 #45] [A §2–§5].

### 3.5 Önemli teknik düzeltme — "yazar-rolü kapıları" ve gizli rol bağımlılıkları

C, tek rolün veritabanında yalnız iki yardımcıyla (`current_role`, `role_can`) sağlanabileceğini söylüyor [C §2.6]. Kod bunun **gerekli ama yeterli olmadığını** gösteriyor: `current_role()` zaten `organization_members.role` alanını okuyor (Ek-1 #23); tek yerel kullanıcıya `owner` üyeliği vermek yeter. Ancak aşağıdaki işlevler kurucu/yöneticiyi **açıkça reddediyor** ya da ona boş sonuç döndürüyor (kapı örnekleri Ek-1 #11'de; tam liste [A §1.4]; F2 D-14 bağımsız doğruladı):

- Yalnız öğretmen: `log_medication`, `save_development_report`, `publish_development_report` (`if v_role <> 'teacher' then raise exception 'yetkisiz'`), EF `ai-assistant` `development-report`.
- Yalnız veli: `create_absence_notice` (`<> 'parent'`), `request_child_contact`, `submit_payment_receipt`, `mark_bulletin_read`, `mark_announcements_read`, `get_guardian_documents`, `set_own_consent`, `create_kvkk_request`, `log_data_export`, `bulletin_unread_summary`.
- Öğretmen + veli: `send_message` (`not in ('teacher','parent')`), `mark_thread_read`, `unread_summary`.

Bunlardan **yaşayacak olanların** (ilaç, gelişim raporu, mazeret kaydı, veri paketi, rıza/KVKK talep kaydı) kapısı hedefli olarak yeniden yazılmalı; diğerleri kaldırılır. **Dikkat:** G105 (abonelik süresi) 84 işlevin gövdesini migration dosyalarında değil, canlı veritabanı kataloğunda (`pg_get_functiondef` + `execute`) yeniden yazdı (Ek-1 #12). Bu yüzden gövdeler **eski migration dosyasından kopyalanmamalı**, katalogdan alınmalı; aksi hâlde silinen kapılar geri gelir.

**(F) F2'nin bulduğu gizli bağımlılıklar** (her biri ilgili aşamanın aynı paketinde ele alınır):

1. **Sabit `'owner'` yazımı** [F2 E-04; Ek-1 #40]: 303 canlı işlevin 30'unda `'owner'` sabiti geçer. Okul veri paketi ve KVKK dışa aktarma işlevleri (`log_organization_export`, `export_organization_pii`) `current_role(v_org) is distinct from 'owner'` ile kapılı; `log_staff_export` owner/admin ya da personelin kendisi. Arayüzde Veliler ekranının "Dışa aktar"ı ve okul veri paketi `can('org.audit')` (yalnız kurucu) kapısına bağlı. **Sonuç:** tek rolün veritabanındaki değeri **`owner`** kalır (CLAUDE.md "enum değerlerini değiştirme" kuralı da bunu ister); arayüz etiketi eşlemeyle "Yönetici" olur; "İşlem ve Erişim Kayıtları" (`org.audit`) kapatılırsa bu dışa aktarmalar da kapanır (§7.2).
2. **Paralel rol çözücüler** [F2 E-05]: kura modülünün kendi aktör çözücüsü `g41_actor_role` + `g41_actor_location_ids` (`20260829150000_g41_kilit_rpc.sql`; destek oturumunda `'owner'` döner; pgTAP `98_g41_akis_b`, `98_g41_akis_c`, `139_g105_abonelik_suresi` anar), `user_can_access_location` (kampüs nakli), `current_org_yonetim_ids` (G114), `get_org_health_consent_status`, `get_rollover_roster`, `get_shared_distributions`. A'nın `current_*` listesi bunları kapsamıyor.
3. **Satır içi iki adımlı doğrulama (MFA) kapısı** [F2 E-03]: yalnız `mfa_aal2_kapisi` politikasında ve 45 `admin_*` işlevinde değil, 6 ürün işlevinin gövdesinde de: `get_entry_card`, `soft_delete_guardian`, `hukuki_onay_ver`, `set_own_consent`, `log_organization_export`, `export_organization_pii` (+ `ef_rol_baglami`, `abonelik_donemi_gecerli`). Kapı "doğrulanmış faktörü olmayan hesapta açık" çalışır: `mfa_dogrulanmis_faktor_var()` sabit `false` döndüren kalıntı olarak bırakılırsa davranış değişmez; işlev silinirse bu gövdeler önce yeniden yazılır.
4. **Hız sınırlayıcı** [F2 Y-07; Ek-1 #39]: B "KALDIR" diyor; ama `log_organization_export` (`'export:'`), `export_organization_pii` (`'export-pii:'`) ve `log_staff_export` (`'export-staff:'`) `rate_limit_hit` çağırır (saatte 20). Tablo/işlev düşürülürse bu üç KVKK dışa aktarma işlevi aynı işte yeniden yazılır.
5. **Okul bağlam kancası** [F2 E-01; Ek-1 #33]: `hooks/use-organization.tsx` (120 dosya anar) çok-üyelikli "aktif okul" seçimini (`ACTIVE_ORG_KEY = 'anaokulu.aktif-org-id'`, localStorage), destek oturumunda sanal `owner` üyeliğini ve okul askısı yönlendirmesini taşır. Mimari 1'de kanca tek üyelik satırıyla **değişmeden** çalışır; yalnız destek ve askı dalları Y3'te sökülür. `setActiveOrganization` hiçbir ekrandan çağrılmıyor (ölü kod).
6. **Üyelik rolü kısıtı** (bu revizyon; Ek-1 #41): `organization_members.role` metin + CHECK kısıtıdır (`20260803100000_saglamlastirma.sql`: `check (role in ('owner','admin','teacher','parent'))`; `accounting` sonradan G34 ile) — fiilen bir enum. E'nin "kısıt yalnız `owner`" önerisi CLAUDE.md "enum değerlerini değiştirme" kuralına değer → varsayılan: **kısıt daraltılmaz**, uygulama yalnız `owner` üyeliği yaratır (§7.2).

**(F) Yöntem kuralı:** her söküm adımının kabul ölçütüne "kaldırılan nesneyi çağıran **son** işlev gövdeleri listesi boş" eklenir (F2'nin yöntemi: her `public` işlevin son tanımında kalıp arama; G105 katalog yeniden yazımı nedeniyle canlıda da `pg_get_functiondef` ile ölçülür).

### 3.6 Birleşik menü taslağı (22 öğe; bugün 21) [A §6.1]

| Grup | Öğeler |
|---|---|
| Üst | Genel Durum · Yardım Merkezi |
| Öğrenci Takibi | Yoklama (Bugün · Geçmiş · Devamsızlık Uyarıları · **Mazeret Kayıtları**) · Günlük Rapor · Öğrenciler · Veliler · Sınıflar · Sağlık (+ **İlaç Kayıtları**: kayıt + geçmiş liste — Ö-15 + V-21) · **Gelişim Raporları** *(yeni)* · Evrak |
| İletişim ("Veli İletişimi" olabilir) | Duyurular · Günlük Akış *(kendi rotası)* · **Görüşme Notları** *(yeni)* · **Galeri** *(yeni)* · Takvim |
| Muhasebe | Aidatlar (Faturalar · Planlar · Hatırlatmalar; satırda "Belge ekle") · Gelir-Gider |
| Personel & Servis | Personel (Personel · İzinler) · Servis |
| Yönetim | Kayıt ve Kura · Raporlar (Analitik · Personel ve Sınıf Özeti · Veli ve Aidat Takibi) · Ayarlar |

Menüden çıkanlar: Mesajlar (Mesaj Merkezi), Öğretmen Odası. Ayarlar 12 sayfadan 9'a iner (biri şartlı): "Hesaplar & Davetler", "Abonelik", "Destek" kalkar; "Kampüsler" kampüs sayınıza bağlı [A §6.5].

**Birleşik pano (12 blok):** selamlama · Dikkat Gerektirenler (birleşik liste) · **Yoklama eylem kartı** · yönetici görev listesi + Günün Akışı · raporsuz sınıf uyarısı · aidat kartları · tıklanır yoklama sayaçları · kampüs kırılımı (şartlı) · tek "Kura" bloğu · **Finans özeti** (katlanır) · servis şeridi · duyurular [A §6.2].

**Birleşik "Yeni" menüsü (15 eylem):** Öğrenci Ekle, Başvuru Ekle · Yoklama Al, Günlük Rapor Ekle, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı, *Mazeret Kaydı Ekle*, *Görüşme Notu Ekle* · Duyuru Ekle, Etkinlik Ekle · Fatura Üret, Gider Ekle, Gelir Ekle · Personel Ekle (ilk 8'i görünür, gerisi "Daha fazla" altında önerilir) [A §6.3].

### 3.7 Kullanıcı kararı gereken maddeler

K-09 (veliye bilgi akışı), K-10 (dönüşen dört özellik), K-11 (rolsüz kalan eski veriler), K-14 (görünüm), **(F) K-16** ("memur" teyidi). Varsayılanla ilerlenecek küçük maddeler §7.2'de (rol adı ve iç değeri, İşlem ve Erişim Kayıtları, pano düzeni, kampüs, rol kısıtı).

**Uygulama sırası (A'nın önerisi, korunmalı):** önce taşı, sonra dönüştür, en son sil. Yönetici menüsündeki "Öğretmen Odası" ve "Günlük Akış" öğeleri ile taşınacak üç hızlı eylem bugün `/portal/teacher?sekme=…` adreslerine bağlı (Ek-1 #14); önce silinirse menü kırılır. **(F)** Ayrıca: ilaç kayıtları listesi (V-21) Öğretmen Odası'ndan önce kurulur; sınıf–öğretmen ataması personel kaydına taşınmadan yıl devri işlevleri değiştirilmez [F2 Y-02, E-06].

---

## §4 Web / bulut sökümü ve abonelik sökümü

### 4.1 Gruplanmış liste [B §0.2, F2 eklemeleriyle]

| Grup | Kalem | KALDIR | YEREL KARŞILIK | KORU | KARAR | Başlıca parçalar |
|---|---:|---:|---:|---:|---:|---|
| Abonelik | 27 | 27 | 0 | 0 | 0 | 4 tablo (`plans`, `subscriptions`, `subscription_requests`, `trial_notifications`) · 23 işlev düşer · 95 işlevde kapı satırı · 9 tabloda tetikleyici · 3 dosya politikası · 10 sunucu programında kapı · `features/subscription` (10 dosya) · `/settings/abonelik/plan`, `/subscription-expired` · deneme e-postası hattı · **(F)** `effective_feature` çağıran 29 işlev (26'sı `ozellik_yok` fırlatır; 3'ü — `get_prereg_form`, `submit_prereg`, `import_children` — sessiz dal) [F2 D-24] |
| Ürün sahibi (platform) paneli | 13 | 11 | 0 | 2 | 0 | `/admin` 13 sayfa (4.887 satır) · `features/platform-admin` 51 dosya (8.208 satır) · `platform-admin` sunucu programı (18 eylem) · 47 `admin_*` işlevi · destek talepleri · destek oturumu (her tabloda `destek_yazma_bekci` tetikleyicisi; **(F)** `use-organization.tsx`'te sanal üyelik dalı) · platform duyuruları. KORU: okul işlem kaydı (`audit_log`), okul kimliği sütunları |
| Kimlik ve oturum | 19 | 12 | 5 | 1 | 1 | kayıt, e-posta doğrulama, şifre sıfırlama, davet, Google ile giriş, robot doğrulaması (Turnstile), iki adımlı doğrulama (MFA) + her tablodaki `mfa_aal2_kapisi` **(F)** + 6 ürün işlevinde satır içi MFA kapısı (§3.5 m.3), e-posta doğrulama kapısı (G110), oturum jetonları. Yerine: yerel kilit, ilk açılış sihirbazı, lisans (EULA) ekranı |
| Halka açık sayfalar | 12 | 5 | 3 | 1 | 3 | `/kura/:kod/takip`, `/dogrula`, `/on-kayit` formu; `lottery-verify`, `public-prereg`, `health` sunucu programları; **(F)** `rate_limit_peek` kullanan `lottery_public_*` işlevleri. Sahne Modu yerel pencereye dönüşür; kura motoru KORU |
| Sunucu-yan işler | 31 | 9 | 16 | 3 | 3 | 26 sunucu programı (6 kalkar · 5 karar · 15 yerel karşılık) · 10 gece işi (6 yerel · 4 kalkar) · 9 kova (8 yerel klasör) · PDF üretimi · kötüye kullanım sınırları (**(F)** KALDIR, ama 3 KVKK dışa aktarma işlevi bağlı — §3.5 m.4) · tekrar-gönderim koruması · canlı yayın · e-posta |
| Barındırma, CI/CD, güvenlik başlıkları, dış hesaplar | 47 | 17 | 16 | 10 | 4 | `netlify.toml`, `_redirects`, `_headers` (içerik güvenlik kuralı → Electron'a), HSTS, paket bütçesi, sosyal medya etiketleri, Sentry eklentisi, `saas-deploy.yml`, `trial-emails.yml`, GitHub gizlileri (9 + 5), sunucu anahtarları (18), 2 Netlify sitesi, 2 Supabase projesi, **(F)** uptime izleyici hesabı (UptimeRobot/Better Stack — kurulup kurulmadığı DOĞRULANMALI) [F2 E-13]. KORU: CI (uyarlanır), e2e (uyarlanır), yazı tipleri, tasarım bekçileri |
| **Toplam** | **149** | **81** | **40** | **17** | **11** | (F2'nin S15/S31 düzeltmeleri toplamları ±2 kalem değiştirebilir; yeniden sayılmadı) |
| **(F) Belgeler ve kurallar** (B'nin 149 kalemi dışında) | — | — | — | — | K-18 | `docs/` 409 dosya (315'inde sağlayıcı adı) · `teknik-mimari.md` §3, §4, §5, §6, §7, §8, §11, §12, §14, §16 yeniden yazılır (B yalnız §6/§7.1/§7.2c/§19'u anıyordu) · CLAUDE.md'de eskiyen maddeler (ürün/stack satırı, "Çok kiracılılık", "Süreç: push/deploy", "Hesap/altyapı durumu", G91, G105, G110, "4 durum") · README.md/README.en.md'de "Veli Portalı", "Öğretmen Odası", "Platform Yönetimi", "Roller", "Mimari ve teknoloji", "Kurulum ve geliştirme", "Dağıtım ve dallar", "Destek" bölümleri [F2 E-14] |

Abonelik izinin dosya düzeyi: **473 dosya** kod düzeyinde iz taşıyor; 148'i geçmiş migration (dokunulmaz) → **325 dosya** düzenlenir ya da silinir [B §7.1].

### 4.2 Söküm ilkeleri

1. **Kırmadan kalkanlar önce:** abonelik ve ürün sahibi paneli, yerel karşılık istemeden sökülebilir.
2. **"Önce karşılığını kur, sonra sök":** giriş ekranı yerel kilit hazır olunca, bulut dosya servisi yerel klasör hazır olunca, sunucu PDF'i yerel üretim hazır olunca kalkar.
3. **Barındırma dosyaları geç, dış hesaplar en son** (canlı veri taşınıp 30 gün paralel çalıştıktan sonra, 🔒).
4. **Her söküm kendi commit'inde yeşil kalır:** bağlı bekçi testleri ve pgTAP `plan()` sayıları aynı işte güncellenir; eşik içeren bekçiler (`h1-parite-guard` ≥ 60 rota dosyası, `pgtap-fikstur-eposta-bekcisi` ≥ 145 dosya, `e2e-import-zinciri-bekcisi` ≥ 4 spec, `design-guard`, `satir-atif-bekcisi`) körlemesine değil gerekçeyle yeniden ayarlanır [B §7.6].
5. **Sahte-yeşile dikkat:** test kurgularından yalnız abonelik satırları çıkarılır; üyelik ve veri satırları korunur (G110 dersi: üyelik silinirse "göremez" testleri boş kümeden geçer) [B §7.9].
6. **(F) Söküm öncesi bağımlılık taraması:** kaldırılacak tablo/işlev/kanca için "çağıran son gövdeler" listesi çıkarılır ve aynı işte ele alınır (§3.5 yöntem kuralı) — F2 bu turda dört gizli bağımlılık buldu (hız sınırlayıcı, satır içi MFA, `'owner'` sabiti, `g41_actor_role`).
7. **(F) Belgeler aynı işte:** `teknik-mimari.md` "tek doğru kaynak" olduğundan her davranış değişikliği ilgili bölümü aynı commit'te günceller; belge işi Y10'a yığılmaz.

### 4.3 Abonelik söküm sırası [B §7.8, uyarlanmış]

1. Arayüz kapıları: `RequireActiveSubscription`, `/subscription-expired`, pano ve üst bant uyarıları, paket özellik kapısı (`orgFeaturesQueryOptions`, 13 dosya), `/settings/abonelik/plan`, "Abonelik" ayar grubu → özellikler daima açık. *Tek başına güvenli adım.*
2. Sunucu programı kapıları (10 programdaki tarih/durum denetimi) ve `tests/ef-abonelik-kapisi.test.ts`.
3. SQL kapıları — **tek migration paketinde:** 95 işlev kapısız yeniden yazılır (**gövdeler canlı katalogdan**), 9 tablodan tetikleyici, 3 dosya politikası, `ozellik_yok` blokları (26 işlev) **(F)** + 3 sessiz `effective_feature` dalı, öğrenci/personel sınırları (5 işlev), yardımcı işlevler; **aynı değişiklikte** pgTAP `139`, `138`, `19`, `25`, `26` silinir.
4. Test kurgusu temizliği: 85 pgTAP dosyasındaki 110 `insert into subscriptions` ifadesi, `supabase/seed.sql`, e2e `helpers/kurulum.ts`; **(F)** geliştirici tohumları `.claude/araclar/buyuk-tohum.sql` ve `zengin-tohum.sql` (**Fable'ın aracıdır; Sonnet'e atanamaz**) ve `supabase/perf/` altındaki 4 ölçüm dosyası [F2 E-16].
5. Platformun abonelik yüzeyi: 15 `admin_*` işlevi, `/admin/plans`, `/admin/requests`, `/admin/emails`; `create_organization_with_setup` içindeki 30 günlük deneme satırı (Ek-1 #24).
6. Deneme hattı: zamanlanmış iş `scan-trial-notifications`, `trial-emails` programı, `trial-emails.yml`, iki e-posta şablonu.
7. Tablolar: `trial_notifications` → `subscription_requests` → `subscriptions` → `plans`; işlem kaydı kataloğundaki 12 anahtar (katalog–migration–belge parite bekçileriyle).
8. Ortak paket (`abonelik.ts`, `features.ts`, `permissions.ts`'teki `org.subscription`), 33 hata sözlüğü, README'ler, `teknik-mimari.md` §6, CLAUDE.md'deki G105 kuralı (kullanıcı kararıyla).

**Not:** `abonelik_donemi_gecerli` içinde destek oturumu muafiyeti ve **(F)** satır içi MFA denetimi var; abonelik, destek oturumu ve MFA sökümleri bu noktada birbirine değer [B §7.9; F2 E-03]. Geçiş sırasında uygulamayı çalışır tutmak için C'nin önerdiği "kalıcı abonelik satırı" en fazla **geçici köprü** olabilir; sizin isteğiniz tam söküm olduğundan bu aşama köprü kaldırılmadan kapanmaz.

### 4.4 Web/bulut söküm sırası (aşamalara eşlenmiş; §8)

- **Y3:** ürün sahibi paneli, destek talepleri, destek oturumu (**(F)** + `use-organization.tsx`'teki sanal üyelik ve okul askısı dalları), platform duyuruları, deneme e-postası, kayıt / e-posta doğrulama / şifre sıfırlama / Google / Turnstile / MFA (**(F)** satır içi 6 işlev kapısı Y5'e dek sabit-`false` kalıntıyla açık), halka açık kura takip + ön kayıt + `health`, **(F)** hız sınırlayıcı + 3 dışa aktarma işlevinin yeniden yazımı. Önce `features/platform-admin/use-imlecli-liste.ts` ortak bir yere taşınmalı — `features/guardians/use-veliler.ts` onu kullanıyor (Ek-1 #25).
- **Y4:** davet akışları (rol işiyle birlikte).
- **Y7:** giriş ekranı → yerel kilit; bulut dosya servisi, PDF, gece işleri → yerel karşılık; **(F)** tarayıcı ilkelleri köprüsünün son hâli (DK-13); `netlify.toml`, `_redirects`, `_headers`, HSTS, paket bütçesi, sosyal medya etiketleri; Sentry (K-12).
- **Y8:** `saas-deploy.yml`, `trial-emails.yml` kalkar; `saas-ci.yml` ve `saas-e2e.yml` masaüstüne uyarlanır.
- **Y10:** dış hesaplar (🔒); **(F)** belgelerin son tutarlılık taraması (K-18).

### 4.5 Dış hesapların kapatılma sırası (hepsi 🔒) [B §1]

1. Hiçbir hesap, yerel uygulama canlı veriyle doğrulanmadan kapatılmaz.
2. Tam yedek (veritabanı + 9 kova), iki ayrı yerde.
3. Netlify sitesi önce yayından kaldırılır (silinmez), 30 gün sonra silinir. Eski `ilkadim.netlify.app` ve Firebase projesi de bu adımda (zaten bekleyen 🔒 madde).
4. Supabase projeleri önce duraklatılır (`anaokulu-prod`, sonra `anaokulu-dev`), sonra silinir.
5. Anahtarlar iptal: Sentry, Cloudflare Turnstile, Google OAuth istemcileri, Gemini anahtarı (K-12'de korunmuyorsa), Netgsm (varsa), GitHub Actions gizlileri/değişkenleri.
6. **(F)** Uptime izleyici hesabı (UptimeRobot/Better Stack) kurulduysa kapatılır [F2 E-13; §7.3].
7. GitHub deposu kalır (kaynak kod ve test hattı).

**(F) Yeni açılabilecek hesaplar** (K-06/K-07'ye bağlı): kod imzalama sertifikası (SSL.com ya da Certum) **ya da** Microsoft Partner Center (Mağaza); güncelleme dağıtım deposu (GitHub, 2FA zorunlu).

---

## §5 Veri göçü — canlı okul verisinin yerel uygulamaya taşınması

### 5.1 Ne taşınır

- Canlı Supabase üretim veritabanının ürün tabloları (90 tablonun abonelik/platform/destek/kötüye kullanım sınırı/tekrar-gönderim tabloları dışındakiler; mesaj, okundu ve davet tabloları K-11'e göre arşivlenir ya da taşınır).
- `auth.users`'tan yalnız kimlik ve e-posta sütunları: 68 yabancı anahtar ve "kim yaptı" izleri bu satırlara bağlı. Parola özetleri **taşınmaz**. **(F)** `auth.mfa_factors` taşınmaz (boş kalır; §2.6 m.6).
- **(F)** `class_teachers` atamaları personel kaydına (`staff_members`) eşlenerek taşınır (Ö-37); eşleşmeyen satırlar raporlanır.
- 9 dosya kovasının 8'i (destek ekleri hariç): çocuk/personel fotoğrafları, evraklar, makbuzlar, galeri, rapor ve bülten fotoğrafları, okul logosu, gelir-gider belgeleri. Yol düzeni (`{okul kimliği}/…`) aynen korunur.
- Rıza kanıtları (`consents`: kim, ne zaman, hangi metin sürümü, hangi kanal) **mutlaka korunur**.

### 5.2 Yaklaşım (Mimari 1'de şema aynı kaldığı için doğrudan)

1. **Kaynak seviyesi:** canlının migration seviyesi ölçülür (🔒; beklenen son damga `20261020130000`). Yerel uygulamanın "başlangıç şeması" bu seviyeyle aynı yapılır; söküm migration'ları onun üstüne gelir. Böylece aktarım = "veriyi canlıyla aynı şemaya yükle, ardından yerel göç zincirini çalıştır" — normal bir güncellemeyle aynı yol. **(F)** Aynı anda canlının **yerel ayarı** ölçülür (🔒): `select datcollate, datctype, datlocprovider from pg_database where datname = current_database();` — yerel `initdb` aynı değerlerle kurulur (R-18).
2. **Dışa aktarma (🔒):** veritabanı dökümü (`pg_dump --data-only`, yalnız gerekli şemalar) + 8 kovanın indirilmesi. **(F)** Uygulama paketindeki `pg_dump` 17.11 (theseus paketi içerir) bu iş için kullanılabilir; bağlantı bilgisi yalnız sizin bilgisayarınızda girilir, ajanlar görmez.
3. **İçe aktarma:** uygulama içinde "Canlıdan taşı" sihirbazı → tablo başına satır sayısı, kova başına dosya sayısı ve toplam boyut, örnek özet değerleri raporu.
4. **Prova:** geçiş gününden önce en az bir kez, hedef bilgisayarda; sayım raporu canlıdan alınan sayımla birebir eşleşmeli; **(F)** Türkçe adlarla sıralama örneği canlıyla aynı.
5. **Geçiş günü:** canlı site bakım/salt-okunur moda alınır → son döküm → içe aktarma → sayım eşleşmesi → yerel kullanım başlar.
6. **30 gün paralel:** canlı salt-okunur kalır (geri dönüş yolu); sonra §4.5 sırası.

Mevcut "okul veri paketi" (Excel, `features/data-export`) ilişkisel yeniden yükleme için yeterli değil; yalnız ek güvence yedeği olarak alınır [B H43; Ek-1 #22].

### 5.3 Riskler

| Risk | Önlem |
|---|---|
| Kaynak ve hedef şema seviyesi farklı | Canlının migration listesi önceden ölçülür; başlangıç şeması ona göre üretilir |
| `auth.users` satırları taşınmazsa 68 yabancı anahtar kırılır | Kimlik/e-posta sütunları taklit tabloya taşınır |
| Kişisel veri ajanlara görünür | Bütün komutları siz çalıştırırsınız; araç yalnız sayıları gösterir; döküm dosyası şifreli tutulur ve iş bitince güvenle silinir (KVKK); **(F)** taşınabilir bellekle taşınacaksa şifreli + parola ayrı yerde (KVKK 2018/10 m.5b) |
| Geçiş sürerken canlıda veri değişiyor | Son döküm geçiş günü alınır; o gün canlı salt-okunur |
| Dosya sayısı/boyutu bilinmiyor | Canlı ölçüm (🔒; DOĞRULANMALI) — indirme süresi ve disk ihtiyacı buna göre |
| Türkçe karakter, saat dilimi, sıra sayaçları | UTF8 döküm, `timestamptz` UTC, sayaç değerleri dökümle gelir; sayım + örnek karşılaştırma |
| **(F)** Sıralama / harf katlama farkı (üretim ↔ yerel) | 🔒 yerel ayar ölçümü + aynı ayarla `initdb` + Türkçe ad sıralama örnek karşılaştırması (DK-1) |
| **(F)** Sınıf–öğretmen atamaları hesaplara bağlı (`class_teachers.user_id`) | Göçte personel kaydına eşleme tablosu; eşleşmeyenler raporlanır, sizin onayınızla elle eşlenir |
| Veli ve öğretmenler portal erişimini kaybeder | Önceden duyuru; isteyene mesaj geçmişi çıktısı (K-11) |
| Canlıyı salt-okunur yapmanın yolu | Bugünkü platform duyurusu/`bakim_modu` mekanizmasının buna uygunluğu DOĞRULANMALI |

### 5.4 Sizin adımlarınız (🔒)

1. 🔒 Supabase panelinden veritabanı bağlantı parolasını hazırlayın (ajan görmez).
2. 🔒 **Tam yedek** (veritabanı + 9 kova) — iki ayrı yerde, biri internetten bağımsız diskte. Ajan komutları ve adımları yazılı verir.
3. 🔒 Canlı ölçüm sorgularını çalıştırın (kampüs sayısı, kullanıcı/veli hesap sayıları, kova boyutları, migration seviyesi, **(F)** veritabanı yerel ayarı); yalnız sayıları paylaşın.
4. 🔒 Veli ve öğretmenlere duyuru: portal kapanıyor; bilgiler artık çıktı/WhatsApp ile gelecek.
5. 🔒 Geçiş günü canlıyı bakım moduna alın; son dökümü alın.
6. 🔒 Yerel uygulamada "Canlıdan taşı" sihirbazını çalıştırın; sayım raporunu onaylayın.
7. 🔒 30 gün sonra hesap kapatma sırası (§4.5).

---

## §6 Riskler ve önlemler

| # | Risk | Neden önemli | Önlem | Aşama |
|---|---|---|---|---|
| R-01 | **Canlıya yanlışlıkla dağıtım** | `main`'e her gönderim canlı veritabanına göç uygular (`saas-deploy.yml` `on: push: branches: [main]` + `db push --linked`, Ek-1 #27; F1 T110 doğruladı); söküm göçleri (tablo silme, politika silme) canlı okul verisine ulaşabilir | Geçiş bitene kadar `dev` → `main` birleştirmesi yok; son birleştirmeden **önce** dağıtım hattı kaldırılır; canlıda acil hata çıkarsa yol için dal politikasına geçici istisna kararı (K-02) | Y0, Y8, Y10 |
| R-02 | **Tek bilgisayar = tek arıza noktası** | Disk arızası, çalınma, fidye yazılımı → tüm okul verisi gider; bugün bile geri yükleme tatbikatı hiç yapılmadı (`docs/runbooks/restore.md` "Tatbikat Kaydı" tablosu boş, Ek-1 #21) | Otomatik şifreli yedek (kapanış + günlük + her güncelleme ve imha öncesi), harici disk, geri yükleme sihirbazı, düzenli prova | Y8 (K-04) |
| R-03 | **Göç sırasında veri kaybı** | Gerçek okul verisi, rıza kanıtları, dosyalar | Prova, sayım eşleşmesi, 30 gün salt-okunur paralel, iki ayrı tam yedek | Y0, Y10 (K-02) |
| R-04 | **Veri güvenliği / KVKK yerelde** **(F)** | Veritabanı dosyaları diskte düz metin; PostgreSQL'in kendi saydam şifrelemesi yok (19 RC1 dahil) [F1 T93]; **KVKK 2018/10** (resmî metin okundu, Ek-1 #51) özel nitelikli veri (çocuk sağlık bilgisi) için **kriptografik muhafaza**, anahtarların **farklı ortamda** tutulması, tüm hareketlerin işlem kaydı, taşınabilir bellekte şifreleme + anahtar ayrı, güvenlik güncellemesi takibi istiyor; veri ihlali bildirimi 72 saat (Kurul Kararı 2019/10) | **K-17:** disk şifrelemesi (BitLocker yalnız Pro/Enterprise/Education; Cihaz Şifrelemesi tüm sürümlerde ama Microsoft hesabı ister — yerel hesapta korumasız kalır [F1 T77]) zorunlu önkoşul ya da ek alan şifrelemesi; kurtarma anahtarı veri diskinde değil; uygulama kilidi (parola/PIN + boşta kilit); şifreli yedek + parolası ayrı yerde; işlem kaydı (`audit_log`) açık; veritabanı ve ara program yalnız 127.0.0.1 + rastgele parola/anahtar; sırlar Windows DPAPI'de (`safeStorage` async API — senkron API Electron 46'da kalkıyor [F1 T81]); Electron/PostgreSQL güvenlik güncellemesi takvimi; olay planı yerel senaryolara uyarlanır | Y6, Y8 (K-03, K-17) |
| R-05 | **Güncellemenin barındırılması (Netlify gidince)** | "Tek tık" güncelleme için bir dağıtım yeri gerekir; özel depoda her bilgisayara jeton gerekir (yapımcılar "çok özel durumlar" diyor; jeton düz metin okunabilir [F1 T32]) | Yalnız kurulum dosyalarını tutan ayrı herkese açık GitHub deposu (kaynak kod özel kalır; GitHub Releases'te toplam boyut ve bant genişliği sınırsız [F1 T33]) + 2FA; alternatif Cloudflare R2 (`generic` sağlayıcı + özel alan adı); **(F)** ya da Mağaza | Y8 (K-07) |
| R-06 | **Kod imzalama** **(F)** | Microsoft Artifact Signing Türkiye'de kullanılamıyor [F1 T49]; gömülü PostgreSQL ve PostgREST ikililerinin **hepsi imzasız** (ölçüldü) [T54]; kırpılmamış theseus paketinde **190** çalıştırılabilir dosya [T55]; Windows 11 Akıllı Uygulama Denetimi zorlayıcı kipte imzasız çalıştırılabiliri hiç açmaz ve uygulama başına istisna yoktur [T53]; tek okulda SmartScreen itibarı birikmez [T52] | Paketi kırp (Python/Tcl ≈40 MiB, kullanılmayan uzantı ve araçlar); üçüncü taraf dosyaları yükseltmede **bir kez** imzala, her sürümde yalnız kendi dosyalarını; `signingHashAlgorithms: ['sha256']` (varsayılan çift imza sayıyı ikiye katlar) [T61]; sertifika: SSL.com eSigner yıllık $180 / 240 imza (+ $1 ek imza) ya da Certum bulut €209'dan / ayda 5.000 imza [T56, T57] — çok dosyalı pakette Certum kotası daha uygun; sertifika ömrü ≈459 gün [T58]; **ya da Microsoft Store** (Microsoft yeniden imzalar, SmartScreen uyarısı çıkmaz, kayıt ücretsiz) [T64]; imzasız pilot yalnız SAC kapalı bilgisayarda | Y1 (DK-10, DK-14), Y8 (K-06) |
| R-07 | **Güncelleme zinciri** **(F)** | Yerleşik geri alma yok; şema göçü ileri yönlü; GitHub hesabı güven kökü; 26.x'te `autoInstallOnAppQuit` varsayılan açık — Windows oturum kapanırken başlayan kurucu yarıda kesilirse uygulama bozulabilir [F1 T39]; electron-builder 27 imzasız güncellemeyi **varsayılan olarak** reddeder (iki bayrakla kapatılabilir) [T41] | electron-builder `v26` etiketine sabitlenir (26.18.1 / electron-updater 6.8.12; `latest` 27 kararlı olunca kayacak) [T29; Ek-1 #49]; `autoInstallOnAppQuit = false`, yalnız "Güncelle ve yeniden başlat" düğmesi; güncellemeden önce zorunlu yedek + "yedekten geri dön" sihirbazı; 2FA | Y8 |
| R-08 | **drand (kura dış rastgeleliği)** | İnternet yoksa ya da okul ağı engellerse çekiliş yapılamaz | Bugün de var olan "salon" yolu (komisyonun salonda belirlediği 6 haneli sayı; 10 dakika eşiği, Ek-1 #19); tutanağa yöntem açıkça yazılır; drand sunucuları CORS'a açık [F1 T101] | Y7 (K-13) |
| R-09 | **Windows uyumluluğu** **(F)** | Türkçe karakterli kullanıcı adı yolu (ikili + veri); "yönetici olarak çalıştır"; Defender taraması; güvenlik duvarı istemi; **Visual C++ çalışma zamanı ve `libpq.dll` bağımlılığı** [F1 T14, T111]; PostgREST'in varsayılan dinleme adresi tüm IPv4 arayüzleri (`!4`) — açıkça 127.0.0.1 yazılmazsa okul ağına açılır [T15]; S modundaki bilgisayara Mağaza dışı uygulama kurulamaz [T75]; Windows 10 22H2 ana desteği 14 Ekim 2025'te bitti (tüketici ESU 12 Ekim 2027'ye uzatıldı — ikincil kaynak; okul/kurum yönetimindeki bilgisayarlar kapsam dışı) [T69, T74]; PostgREST'in ARM64 sürümü yok | DK-6…DK-11; ASCII kök; `pg_ctl` ile başlatma/durdurma; PostgREST `server-host = 127.0.0.1`, PostgreSQL `listen_addresses = '127.0.0.1'`; VC++ çözümü (DK-6); kullanıcı-başına kurulum; Windows 11 önerisi | Y1, Y6 (K-08) |
| R-10 | **Test güvenlik ağının aşınması** | 7.197 iddianın büyük bölümü rol/abonelik kurgularına dayanıyor; toplu silmede eşik bekçileri kırılır; yanlış temizlik sahte-yeşil üretir | §4.2 ilkeleri; her söküm kendi commit'inde yeşil; eşikler gerekçeyle; "yönetici her şeyi yapar" duman testleri | Y2–Y5 |
| R-11 | **Yazar-rolü kapıları ve katalog gövdeleri** | Yardımcıları değiştirmek tek rolü açmaz; eski dosya gövdeleri kapıları geri getirir | §3.5 hedefli yeniden yazım, gövdeler canlı katalogdan | Y4, Y5 |
| R-12 | **Uzun geçiş ve canlı bakım** | Dal politikası yalnız `dev` + `main`; geçiş aylarca sürebilir | Canlıda yalnız acil düzeltme; yol K-02'de karara bağlanır | Y0 |
| R-13 | **Geliştirme–çalışma paritesi** | Testler Docker'lı Supabase'de, masaüstü taklit katmanda; **(F)** gömülü pakette pgTAP uzantısı yok [F1 T20] | pgTAP'ın gömülü veritabanına karşı da koşması (DK-2, uzantı + koşucu önkoşuluyla), CI'da periyodik koşu | Y6, Y8 |
| R-14 | **Yeni bağımlılıklar** | Electron, electron-builder 26, electron-updater 6, PostgreSQL (theseus) ve PostgREST ikilileri, PDF kütüphanesi (`@cantoo/pdf-lib` ya da yalnız `printToPDF`), zamanlayıcı (`croner` 11), şifreleme (`age-encryption` 0.3.1), **(F)** kura imza doğrulama (`drand-client` 1.4.2), pgTAP uzantısı (yalnız test), ZIP (yalnız istenirse) [F1 T98, T102, T105] | CLAUDE.md gereği her biri önce gerekçesiyle size sorulur; kurulum tek kartlık bağımlılık koşusuyla | Y1, Y6–Y8 |
| R-15 | **Electron güvenlik güncellemeleri** | Chromium uygulamayla gelir; desteklenen son 3 sürüm, 8 haftalık tempo [F1 T68] | Yükseltme takvimi; güncelleme hattı zaten bunu taşır; KVKK 2018/10 "güvenlik güncellemesi takibi" ile bağlanır | Y8+ |
| R-16 | **Bakımsız PDF kütüphanesi** | `pdf-lib` 2021'den beri güncellenmiyor, webp gömemiyor | `@cantoo/pdf-lib` 2.11.1 ya da Electron `printToPDF` (A4 açıkça; varsayılan Letter [F1 T82]) denemesi; **(F)** gömülü yazı tipi 45,7 KB — taşıma ucuz [F2 Y-05] | Y7 |
| **R-17** (F) | **Electron'da pencere kapatma uyarısı** | `beforeunload` kullanan iki yer (ayarlardaki "kaydedilmemiş değişiklik" uyarısı `kaydedilmemis-uyari.tsx`, okul veri paketi indirmesi `use-okul-paketi.ts`) Electron'da onay penceresi göstermez; kapanışı **sessizce iptal eder** — kullanıcı "kapat"a basar, hiçbir şey olmaz (Ek-1 #31) [F2 E-08] | Ana süreçte `will-prevent-unload` ile Türkçe onay penceresi; DK-13 | Y6 |
| **R-18** (F) | **Sıralama ve harf katlama paritesi** | Yanlış yerel ayar → Türkçe adlar yanlış sırada ya da `I`/`ı` eşleşmeleri bozuk; hata sessizdir, testler yakalamayabilir [F1 T27; Ek-1 #44] | 🔒 üretim ölçümü + aynı ayarla `initdb` + DK-1 sıralama örneği + göç provasında karşılaştırma | Y0, Y1, Y6, Y10 |
| **R-19** (F) | **Gizli bağımlılıklar** | "Kırmadan kalkar" sanılan söküm adımları (hız sınırlayıcı, MFA yardımcısı, `'owner'` sabiti, `g41_actor_role`, `class_teachers`) ürün işlevlerini kırabilir [F2 E-03…E-06, Y-07] | Söküm öncesi son-gövde bağımlılık taraması kabul ölçütüne yazılır (§3.5, §4.2 m.6); "yönetici her şeyi yapar" duman testleri | Y2–Y5 |
| **R-20** (F) | **Mağaza yolunda veri kaybı** | Mağaza (MSIX) paketinde AppData'ya yazılan yeni dosyalar kaldırmada silinir (Microsoft belgesi, Ek-1 #50) | Veri klasörü AppData dışında (ASCII kök); DK-14 | Y1, Y8 (yalnız K-06 (d)) |
| **R-21** (F) | **Belge ve kural ayak izi** | `teknik-mimari.md` "tek doğru kaynak"; web dönemi anlatımı kalırsa sonraki ajanlar yanlış kurala göre çalışır; CLAUDE.md'deki G105/G110/G91 kuralları silinen nesneleri zorunlu kılmaya devam eder [F2 E-14] | Her aşamada ilgili bölüm aynı commit'te; kural değişikliği onayla tek commit; K-18 | Y2–Y10 |
| **R-22** (F) | **"Memur" kapsamının yanlış okunması** | Kullanıcının "memur" dediği rol kodda yok; yanlış okuma muhasebenin 24 satırlık kapsamını değiştirir [F2 E-15] | K-16 teyidi Y0'da | Y0 |
| **R-23** (F) | **Aynı bilgisayarda birden çok Windows hesabı** | Kurulum ve veri kullanıcı-başınadır; farklı Windows hesabıyla giren kişi ayrı (boş) bir okul verisi görür [D R-35] | Herkes aynı Windows hesabını kullanır (K-03 (b)) ya da makine-geneli veri klasörü ek tasarımı | Y6 (K-03) |

---

## §7 KULLANICIYA SORULACAK KARARLAR

### 7.0 Kaynak eşlemesi

| Bu raporda | Kaynak raporlardaki karşılığı |
|---|---|
| K-01 | C §6.1–6.2 ve D §0.3 önerileri (kaynaklarda soru olarak yok) |
| K-02 | B K3 · C Ö1 |
| K-03 | A Karar-8 (b) · B K2 · C Ö2, Ö5, Ö6 · D Q-D7, Q-D9 · **(F)** D R-35 |
| K-04 | B K4 · C Ö3 · D Q-D6 · **(F)** F1 S1 (KVKK 2018/10 m.5b), T78 |
| K-05 | B K1 |
| K-06 | D Q-D1 · **(F)** F1 S2, S3, T56, T57, T63, T64 |
| K-07 | D Q-D2 · C Ö10 · **(F)** F1 S7, T31, T33, T37 |
| K-08 | C Ö9 · D Q-D5, Q-D10 · **(F)** F1 S8, T74, T75 |
| K-09 | A Karar-1 · B K6, K7 · C Ö8 · **(F)** F2 E-07, E-10 |
| K-10 | A Karar-2, Karar-3, Karar-4, Karar-5 · **(F)** F2 Y-04, E-17 |
| K-11 | A Karar-9 |
| K-12 | A Karar-10 · B K8, K9, K10 · C Ö7 · D Q-D3, Q-D8 · **(F)** F1 T103, T104 |
| K-13 | B K5 · D Q-D4 · **(F)** F1 T101, T102 |
| K-14 | Sizin "harika bir tema" isteğiniz (kaynaklarda soru olarak yok) |
| K-15 | A Karar-6 · B K12 · **(F)** F1 S1 |
| **K-16** (F) | F2 E-15 (A'ya önerilen yeni Karar-13) |
| **K-17** (F) | F1 S1, T93, T95, T77 · D §8.1 |
| **K-18** (F) | F2 E-14 (B'ye önerilen yeni K13) |
| Varsayılanla (§7.2) | A Karar-7, Karar-8 (a), Karar-11, Karar-12 · B K11 · C Ö4, Ö11 · **(F)** F2 E-04, E-09, E-10, E-16, Y-07 · bu revizyon (rol kısıtı) |
| Olgu soruları (§7.3) | **(F)** F1 T75, T77, T53 · F2 E-13, E-15 · A Karar-12 · D R-35 |

### 7.1 Kararlar

**Yanıt sırası önerisi (F):** önce **K-16** (tek cümlelik teyit), sonra **K-01, K-02, K-04, K-17, K-03, K-05**; ardından K-06…K-15 ve K-18. Numaralar E ile aynı kaldı; yeni kararlar K-16…K-18.

**K-01 — Önerilen teknik yolu ve önce kısa bir deneme yapılmasını onaylıyor musunuz?**
- Seçenekler: **(a)** Önerilen yol (Electron + bilgisayara gömülü gerçek PostgreSQL); önce **3–5 günlük** deneme (DK-1…DK-13; Mağaza ilginiz varsa DK-14), sonuçlar size raporlanır, sonra kesinleşir · (b) Deneme yapmadan doğrudan önerilen yolla başla · (c) En hafif ama en uzun yol: veritabanını SQLite'a baştan yaz.
- **Önerilen:** (a).
- Neyi değiştirir: tüm yol haritası; deneme başarısızsa yedek yol (PGlite) devreye girer; Electron, PostgreSQL/PostgREST ikilileri vb. yeni paketler için ayrıca onayınız istenir. **(F)** Deneme, F1'in açtığı soruları da kapatır: Visual C++ ve `libpq.dll` ihtiyacı, imzasız dosyaların Windows 11'deki davranışı, yazdırma/kapatma köprüleri.

**K-02 — Canlı web sitesi geçiş bitene kadar nasıl yaşasın ve veriyi ne zaman taşıyalım?**
- Seçenekler: **(a)** Canlı site olduğu gibi çalışır (yalnız acil düzeltme); yerel uygulama hazır olunca son veri taşınır; canlı 30 gün salt-okunur kalır; sonra kapatılır · (b) Taşıdıktan hemen sonra kapat · (c) Veri taşınmaz, yerel uygulama boş başlar.
- **Önerilen:** (a).
- Neyi değiştirir: aktarım aracının kapsamı, bir ay ek Netlify/Supabase maliyeti, geri dönüş yolu, veli/öğretmen duyuru zamanı. Geçiş süresince `main`'e birleştirme yapılamaz; canlıda acil hata çıkarsa düzeltme yolu için dal politikasına geçici istisna gerekir (o an ayrıca sorulur). Canlıyı salt-okunur yapmanın yolu DOĞRULANMALI.

**K-03 — Bilgisayarı kim kullanacak ve uygulama açılırken parola istensin mi?**
- Seçenekler: **(a)** Yalnız ben; açılışta parola/PIN + boşta otomatik kilit + parolayı unutursam diye "kurtarma anahtarı" dosyası · (b) Başkaları da (sekreter, muhasebeci) aynı bilgisayardan girer; yine tek yönetici rolü, ortak parola · (c) Kilit olmasın; bilgisayar açılınca doğrudan açılsın.
- **Önerilen:** (a). (Disk şifrelemesi artık ayrı karar: K-17.)
- Neyi değiştirir: kilit ekranı, kurtarma akışı, KVKK önlemleri. Bugünkü rollerin "en az yetki" koruması (ör. muhasebeci sağlık bilgisini göremez) tek rolde kalkar; (b)'de bu koruma hiç olmaz. **(F)** (b)'de herkes **aynı Windows hesabını** kullanmalıdır: kurulum ve veri kullanıcı-başınadır, farklı Windows hesabıyla giren kişi boş bir okul verisi görür; ortak veri için makine-geneli klasör ek tasarım ister [D R-35].

**K-04 — Veri yalnız bu bilgisayarda olacak; yedekleme nasıl olsun?**
- Seçenekler: **(a)** Otomatik ve şifreli: her kapanışta, her gün ve her güncelleme/imha öncesi; harici disk ya da USB klasörüne (yeri ilk kurulumda seçilir) · (b) (a) + OneDrive/Google Drive klasörüne şifreli kopya · (c) Yalnız elle "Yedek al" düğmesi.
- **Önerilen:** (a); (b) isteğe bağlı.
- Neyi değiştirir: geri yükleme sihirbazı, yedek parolası (kaybı = yedeğin kaybı), (b)'de verinin yurt dışı sunucuya gitmesi (KVKK değerlendirmesi). **(F)** KVKK 2018/10 m.5b gereği taşınabilir bellekteki yedek şifreli olur ve **yedek parolası / kurtarma kodu aynı USB'de durmaz** (kâğıda yazılıp ayrı saklanır). (b)'de OneDrive yalnız Belgeler/Masaüstü gibi eşitlenen klasörleri taşır, `AppData`'yı taşımaz — yedek o klasöre şifreli yazılır [F1 T78].

**K-05 — Bu uygulamayı yalnız kendi okulunuzda mı kullanacaksınız?**
- Seçenekler: **(a)** Yalnız kendi okulum · (b) Birkaç tanıdık okula da kurulacak · (c) Herkes indirebilsin.
- **Önerilen:** (a); lisans ve güncelleme yapısı (b)'ye açık bırakılır.
- Neyi değiştirir: lisans sözleşmesi (EULA) ve gizlilik metinleri, imza sertifikasının aciliyeti, güncelleme kanalının görünürlüğü, destek yükü, "veri sorumlusu kim" sorusu; **(F)** Mağaza seçilirse hesap türü.

**K-06 — Kurulum dosyası nasıl imzalansın ya da dağıtılsın?** **(F: seçenek eklendi, önerilen değişti)**
- Seçenekler: (a) Pilot imzasız (yazılı kurulum rehberiyle), kalıcı kullanıma geçmeden sertifika · **(b)** Kod imzalama sertifikası (OV): SSL.com eSigner yıllık $180 / 240 imza ya da Certum bulut €209'dan / ayda 5.000 imza — paket kırpılsa da her PostgreSQL yükseltmesinde onlarca dosya imzalanacağından Certum'un kotası daha rahat · (c) Hiç imzalanmasın · **(d) Microsoft Store üzerinden dağıtım** — Microsoft paketi yeniden imzalar, SmartScreen uyarısı çıkmaz, Mağaza güncellemeyi de taşır, geliştirici kaydı ücretsiz (resmî kimlik + özçekim doğrulaması); uygunluğu DK-14 ile denenir.
- **Önerilen:** kalıcı kullanım için **(b)**; DK-14 olumlu çıkarsa **(d)** (ücretsiz ve uyarısız) (b)'nin yerine geçebilir. Pilot, okul bilgisayarında Akıllı Uygulama Denetimi kapalıysa (§7.3) imzasız (a) yapılabilir. E'nin önerisi (a) idi; F1 ölçümü: gömülü veritabanı ve ara program ikililerinin **hiçbiri imzalı değil** ve Akıllı Uygulama Denetimi zorlayıcı kipteyse imzasız sürüm **hiç açılmaz**, uygulama başına istisna yoktur.
- Neyi değiştirir: Windows uyarıları; yıllık maliyet ve kimlik doğrulama süreci (CA'ların Türkiye'den başvuru kabulü DOĞRULANMALI; sertifika ≈459 gün geçerli); (d)'de Mağaza kuralları, hesap türü (okul işletme yazılımı için "şirket" hesabı gerekebilir — DOĞRULANMALI), veri klasörünün AppData dışında tutulması (kaldırmada silinir), K-07'nin anlamsızlaşması. Windows'un Türkçe uyarı metinleri ("Windows bilgisayarınızı korudu", "Ek bilgi → Yine de çalıştır") gerçek ekran görüntüsüyle doğrulanacak (DOĞRULANMALI).

**K-07 — "Tek tıkla güncelleme" dosyaları nerede dursun?**
- Seçenekler: **(a)** Yalnız kurulum dosyalarını tutan ayrı, herkese açık bir GitHub deposu (ücretsiz; kaynak kod özel kalır; dosya başına < 2 GiB, toplam boyut ve bant genişliği sınırsız) · (b) Cloudflare R2 + kendi alan adınız (electron-builder 26'da `generic` sağlayıcıyla; `r2.dev` adresi üretimde kullanılamaz) · (c) Otomatik güncelleme yok; yeni sürümü elle kurarım · **(F)** (d) K-06'da Mağaza seçilirse güncellemeyi Mağaza taşır (bu soru kalkar).
- **Önerilen:** (a).
- Neyi değiştirir: güncellemenin tek tıkla gelmesi; kurulum dosyasını herkesin indirebilmesi (lisans metni K-05 ile birlikte); GitHub hesabında iki adımlı doğrulama zorunlu olur. **(F)** electron-builder `v26` hattına sabitlenir; güncelleme yalnız "Güncelle ve yeniden başlat" ile kurulur (oturum kapanırken yarım kurulum riski — R-07).

**K-08 — Hangi Windows bilgisayarlarda çalışmalı?**
- Seçenekler: **(a)** Windows 10 (22H2) ve Windows 11, 64 bit Intel/AMD · (b) Yalnız Windows 11 · (c) (a) + ARM işlemcili Windows 11 (ek test, yavaş emülasyon).
- **Önerilen:** (a); ARM sonraki sürümde.
- Neyi değiştirir: test edilecek bilgisayar türleri; **(F)** Windows 10'un ana desteği 14 Ekim 2025'te bitti, ev kullanıcıları için ek güvenlik güncellemeleri (ESU) 12 Ekim 2027'ye uzatıldı (ikincil kaynak; okul/kurum yönetimindeki bilgisayarlar kapsam dışı) — KVKK'nın "güvenlik güncellemesi takibi" şartı açısından Windows 11 önerilir; **(F)** "S modu"ndaki bilgisayara bu uygulama (Mağaza dışından) kurulamaz, S modundan kalıcı çıkış gerekir; veritabanı ara programının ARM sürümü yok.

**K-09 — Velilerin internetten gördüğü sayfalar kalkıyor; bilgiler veliye nasıl ulaşsın?**
- Seçenekler: (A) Yalnız yazdır / PDF · (B) A + "metni kopyala" (WhatsApp'a siz yapıştırırsınız) · **(C)** B + her velinin WhatsApp penceresini hazır mesajla tek tıkla açan bağlantı (ücretsiz; her mesajı siz gönderirsiniz) · (D) C + e-posta gönderimi.
- **Önerilen:** (C). Kura sonuçları basılı liste/tutanak + paylaşılabilir PDF; çekiliş töreni ekranı (Sahne Modu) okulda yerel pencere olarak kalır; ön kaydı yönetici girer (+ boş form yazdır, Excel'den toplu alma). **(F)** Galeri arşivi seçilen klasöre dosya olarak kaydedilir (ZIP yeni paket ister).
- Neyi değiştirir: duyuru, günlük akış, gelişim raporu, karne, galeri, aidat hatırlatması çıktıları; herkese açık kura takip, doğrulama ve ön kayıt sayfaları ile ilgili sunucu programları kalkar. **(F)** Bu çıktıların hepsi bugünkü yazdırma (`belgeAdiylaYazdir`) ve indirme (`blobIndir`) ilkellerine dayanır; masaüstünde DK-13 ile doğrulanır [F2 E-07].

**K-10 — Rol birleştirmede biçim değiştiren dört özellik önerildiği gibi olsun mu?**
- Önerilenler: (1) Mesajlar → **Görüşme Notları** (görüşmeyi tarih, kanal, özet, takip günüyle kaydet; **(F)** bunun için yeni bir veritabanı tablosu kurulur — bugünkü iletişim günlüğü bu işe uygun değil); (2) "Yayınla" → **"Taslak / Hazır"**; (3) Dekont onayı → tahsilat kaydına isteğe bağlı **"Belge ekle"** (**(F)** bugünkü dekont yükleme altyapısı yöneticiye açılarak yeniden kullanılır); (4) Kayıtlarda isteğe bağlı **"hazırlayan öğretmen"** seçimi (personel listesinden, hesap gerekmez).
- Seçenekler: **(a)** Dördü de önerildiği gibi · (b) Tek tek konuşalım · (c) Dördü de kaldırılsın (en sade).
- **Önerilen:** (a).
- Neyi değiştirir: Mesajlar, günlük rapor, günlük akış, gelişim raporu, aidat ekranları; veritabanında "kim yaptı" bilgisini taşıyan alanlar (44 migration dosyasında 69 kullanıcıya bağlı alan); **(F)** (1) yeni tablo + erişim kuralı + test ister (Y4'ün boyutu).

**K-11 — Rol kalkınca anlamsızlaşan eski kayıtlar ne olsun?** (öğretmen–veli mesaj geçmişi, öğretmen/veli/muhasebe hesap kayıtları, okundu işaretleri, davetler)
- Seçenekler: **(A)** Mesaj geçmişi Excel/PDF olarak arşivlenip silinir; hesap kayıtları silinir; **rıza kanıtları korunur** · (B) Hepsi korunur ama ekranlarda görünmez · (C) Hepsi silinir.
- **Önerilen:** (A). Her silme öncesi ayrıca onayınız alınır. **(F)** Sınıf–öğretmen atamaları silinmez, personel kaydına dönüştürülerek korunur.
- Neyi değiştirir: veri taşıma kapsamı, KVKK saklama yükümlülüğü, veritabanı sadeleştirmesinin boyutu.

**K-12 — İnternet gerektiren isteğe bağlı özellikler ne olsun?** (yapay zekâ taslakları ve Yardım Merkezi'nde soru sorma, hata bildirimi, devamsızlık SMS'i)
- Seçenekler: **(a)** Yapay zekâ **korunur ama varsayılan KAPALI**; açmak için okulun kendi Google anahtarı girilir (sorular Google'a gider, uyarı gösterilir); hata bildirimi yalnız bilgisayarda kayıt + "Tanılama paketi oluştur" düğmesi; SMS kaldırılır (canlıda zaten kapalı) · (b) Yapay zekâ tamamen kaldırılır, yerine hazır şablon metinler · (c) (a) + onaylı otomatik hata gönderimi (Sentry) + kendi Netgsm hesabıyla SMS.
- **Önerilen:** (a). Yardım Merkezi'nin internetsiz çalışan konu rehberi her durumda kalır.
- Neyi değiştirir: hukuki metinlerdeki Google/Sentry/Netgsm anlatımı, internet bağımlılığı, Sentry hesabının kapanması, kodda sabit yazılı kişisel destek e-posta adresinin yerine ne konacağı. **(F)** Anahtar Windows DPAPI ile saklanır ve yalnız ana süreçten kullanılır; 28 Mayıs 2026'dan beri yeni Google anahtarları varsayılan olarak kısıtlı açılıyor [F1 T103]; bilgisayarda çalışan yerel model seçeneği (Gemma 4: en küçüğü ≈2,9 GB, bugünkü modelin karşılığı ≈14,4 GB bellek [F1 T104]) önerilmez.

**K-13 — Kura çekilişinde dış rastgelelik kaynağı (drand) kullanılmaya devam etsin mi?**
- Seçenekler: **(a)** İnternet varsa drand, yoksa komisyonun salonda belirlediği sayı (bugünkü yedek tasarım) · (b) Her zaman çevrimdışı: salon sayısı + bilgisayarın güvenli rastgele sayısı · (c) Yalnız drand (internet zorunlu).
- **Önerilen:** (a).
- Neyi değiştirir: çekilişin dışarıdan doğrulanabilirliği, tutanak metni (çevrimdışı yöntem açıkça yazılır); **(F)** imza doğrulaması için `drand-client` 1.4.2 paketi önerilir (açık kaynak; quicknet imza şemasını içerir) [F1 T102].

**K-14 — Uygulamanın görünümü (tema) nasıl olsun?**
- Seçenekler: (a) Bugünkü görünüm korunur, yalnız masaüstüne uyarlanır (pencere, açılış ekranı, uygulama simgesi, kurulum görselleri) · **(b)** Bugünkü yapı korunur, görünüm tazelenir: 2–3 görsel taslak sunulur, siz seçersiniz (renkler, köşeler, yoğunluk; açık ve koyu tema) · (c) Baştan yeni bir tasarım dili.
- **Önerilen:** (b). Renk ve ölçüler tek merkezden (tasarım "token"ları) yönetildiği için ekranları yeniden yazmadan değişebilir.
- Neyi değiştirir: `apps/web/src/styles/app.css` tasarım değerleri, tasarım bekçi testleri, `/dev/showcase` vitrini, ekran görüntüleri.

**K-15 — Hukuki metinler ve kâğıt rıza modeli kimin gözünden geçsin?**
- Seçenekler: **(a)** Metinleri biz uyarlarız (kurulumda lisans sözleşmesi, kısa gizlilik bildirimi, okul aydınlatma metninin "altyapı sağlayıcıları" bölümü, ıslak imzalı rıza formu + tarama eki); okulda gerçek kullanımdan önce hukukçuya gösterilir · (b) Yalnız kendi okulunuz için sadeleştirilmiş metinlerle başlanır, hukukçu sonra.
- **Önerilen:** (a). (Bu rapor hukuki görüş değildir.) **(F)** Hukukçuya ayrıca sorulacak: disk şifrelemesi (BitLocker/Cihaz Şifrelemesi) KVKK 2018/10'daki "kriptografik yöntemlerle muhafaza" şartını karşılıyor mu (K-17)?
- Neyi değiştirir: okul aydınlatma metninin sürümü yükseltilirse mevcut velilerin onayı "Güncellenmeli"ye düşer; rıza kanıtı modeli (bugün IP + metin sürümü, yerelde ıslak imza); okulun tek başına veri sorumlusu olması.

**K-16 — "Memur" derken hangi rolü kastettiniz?** **(F, yeni — hızlı teyit)**
- Neden soruluyor: İsteğinizde "memur, öğretmen ve velilere yönelik roller" yazıyor; uygulamada "memur" adlı bir rol yok. Giriş rolleri: Kurucu, Yönetici, Öğretmen, Muhasebe, Veli. Araştırma "memur"u Muhasebe saydı. Personel kayıtlarında "idari" (sekreter vb.) görev türü var ama bu bir giriş rolü değil.
- Seçenekler: **(a)** Muhasebe rolünü kastettim · (b) Sekreter/idari personeli kastettim (onların işleri de yöneticide toplansın) · (c) Başka bir şeyi kastettim (açıklarım).
- **Önerilen:** (a).
- Neyi değiştirir: muhasebe rolünün 24 işlevinin kapsamı (§3.1); (b)'de idari personel bir giriş rolü olmadığı için ek ekran işi yok, personel kayıtları aynen kalır.

**K-17 — Çocukların sağlık bilgisi gibi özel nitelikli veriler bilgisayarda nasıl korunsun?** **(F, yeni)**
- Neden soruluyor: KVKK Kurulu'nun 2018/10 sayılı kararı (resmî metin okundu) bu tür verinin elektronik ortamda "kriptografik yöntemler kullanılarak muhafaza edilmesini", anahtarların "güvenli ve farklı ortamlarda" tutulmasını, işlemlerin kayıt altına alınmasını ve taşınabilir bellekte şifrelemeyi istiyor. Veritabanı programının kendi şifrelemesi yok. Önceki öneri ("kurulumda BitLocker açık mı denetle ve uyar") bu şartı karşılamayabilir.
- Seçenekler: **(a)** Disk şifrelemesi **zorunlu önkoşul:** BitLocker (Windows Pro) ya da Cihaz Şifrelemesi (Windows Home; Microsoft hesabı gerekir) kapalıysa uygulama bunu açılışta bildirir ve sağlık/ilaç/özel durum ekranlarını şifreleme açılana dek kilitler; kurtarma anahtarı bilgisayarda değil (Microsoft hesabında ya da kâğıtta) · (b) (a) + sağlık alanlarının uygulama içinde ayrıca şifrelenmesi (en güçlü; bu alanlarda arama/sıralama kaybı ve ek geliştirme) · (c) Yalnız uyarı (önceki öneri; hukuki risk).
- **Önerilen:** (a); hukukçu (K-15) yetmez derse (b).
- Neyi değiştirir: kurulum sihirbazı ve açılış denetimi, okul bilgisayarının Windows baskısı/hesap türü (§7.3), yedek şifrelemesi (K-04), işlem kaydının açık kalması (§7.2), olay planı.

**K-18 — Web dönemine ait belgeler (raporlar, planlar, görev kartları) ne olsun?** **(F, yeni)**
- Neden soruluyor: İsteğiniz "yalnız web için yazılmış çalışmaları ve dosyaları da kaldır". Uygulamanın kendisinden ayrı olarak `docs/` altında 409 belge var (315'inde Netlify/Sentry/Supabase vb. geçiyor); `teknik-mimari.md` (projenin tek doğru kaynağı), CLAUDE.md ve README de web ürününü anlatıyor.
- Seçenekler: **(a)** Canlı belgeler (`teknik-mimari.md`, CLAUDE.md, README'ler, `docs/runbooks`, hukuki metinler) yerel ürüne göre yeniden yazılır; tarihli raporlar/planlar **olduğu yerde tarihçe** olarak kalır, `docs/` başına tek bir "web dönemi" notu eklenir · (b) Tarihli belgeler tek bir arşiv klasörüne taşınır (içlerindeki bağlantılar güncellenir) · (c) Tarihli belgeler silinir (git geçmişinde kalır; karar kayıtlarındaki bağlantılar kırılır).
- **Önerilen:** (a). Uygulamaya giren hiçbir dosya web'e özgü kalmaz; belgeler uygulamaya girmez, kararların gerekçesini taşır.
- Neyi değiştirir: belge işinin boyutu; silme ya da taşıma yapılacaksa her liste ayrıca onayınıza sunulur (CLAUDE.md "silmeden önce sor").

### 7.2 Varsayılanla ilerlenecek küçük kararlar (itiraz etmezseniz)

- Tek rolün adı **"Yönetici"**; "Kurucu" etiketi kalkar [A Karar-8 (a)]. **(F)** Veritabanındaki değeri **`owner`** kalır, etiket eşlemeyle "Yönetici" olur (CLAUDE.md enum kuralı; 30 işlevde `'owner'` sabiti) [F2 E-04].
- **(F)** Üyelik rol kısıtı (metin + CHECK) **daraltılmaz**; uygulama yalnız `owner` üyeliği yaratır; eski rol satırları K-11'e göre [Ek-1 #41].
- "İşlem ve Erişim Kayıtları" tutulmaya devam eder ve yönetici görür (KVKK erişim kaydı) [A Karar-7 (A)]. **(F)** KVKK 2018/10 m.3c ("tüm hareketlerin işlem kaydı") ile de uyumlu; bu kapı (`org.audit`) Veliler dışa aktarmasını ve okul veri paketini de taşır, kapatılmaz [F2 E-04].
- Pano tek sayfa, katlanır bölümlerle; "Yeni" menüsünde ilk 8 eylem görünür; menü adları birlikte kesinleşir [A Karar-11 (A)].
- Kampüs yapısı: canlı verideki kampüs sayısı okunur (DOĞRULANMALI); tek kampüsse seçici gizlenir, veri yapısı korunur [A Karar-12].
- Gece işleri: uygulama açılırken kaçırılanlar yapılır, açıkken günde bir; KVKK imhasında "Bekleyen imha — onaylıyor musunuz?" ekranı ve öncesinde otomatik yedek [B K11 (a)].
- Kurulum kullanıcı-başına (yönetici izni istemez; güncellemeler de UAC istemez [F1 T44]) [D Q-D9]. **(F)** Visual C++ çalışma zamanı eksikse çözüm DK-6 sonucuna göre (uygulamayla taşıma ya da tek seferlik izin).
- Kura modülü kalır ("tüm özellikler" isteğiniz) [C Ö4].
- Demo veri yok; ilk kurulum canlı veriyle (K-02'ye bağlı) [C Ö11].
- "Her ekranda 4 durum" tasarım kuralının "yetkisiz" ayağı tek rolde anlamsızlaşır → kural 3 duruma iner (CLAUDE.md değişikliği, ilgili aşamada onayınızla); **(F)** `UnauthorizedState` 65 dosyada kalkar ya da K-17 kilidi gibi başka bir anlama devredilir.
- Windows Hello ile giriş sonraki sürüme; önce parola/PIN [D Q-D7].
- **(F)** Kayıt belgelerinin kalıcı PDF arşivi (`generated_documents`) korunur; PDF'ler bilgisayarda üretilir (DK-4); bugünkü yazdırma yolu (`belgeAdiylaYazdir`) aynen kalır [F2 E-09].
- **(F)** Galeri dışa aktarma "klasöre kaydet" olur; ZIP yalnız isterseniz ve paket onayıyla [F2 E-10].
- **(F)** Hız sınırlayıcı kalkar; ona bağlı üç dışa aktarma işlevi aynı işte yeniden yazılır (yerel sayaç bırakılmaz). Yapay zekâ korunursa (K-12) günlük kullanım sayacının yerel karşılığı aynı işte kararlaştırılır [F2 Y-07; B S15].
- **(F)** Geliştirici tohum dosyaları (`.claude/araclar/*-tohum.sql`) Fable tarafından ayıklanır (iş akışında Sonnet'e atanamaz) [F2 E-16].

### 7.3 (F) Sizden öğrenmemiz gereken bilgiler (karar değil, olgu)

Bunlar seçim değil; doğru planı kurmak için bilmemiz gereken gerçekler. Yanıtlarınız DK-6/DK-10, K-06, K-08 ve K-17'yi doğrudan etkiler.

1. **Okul bilgisayarı:** Windows 10 mu 11 mi? Home mu Pro mu? 64 bit mi? Bellek (RAM) ve boş disk? (Ayarlar → Sistem → Hakkında.)
2. **Windows hesabı:** Bilgisayara Microsoft hesabıyla mı, yerel hesapla mı giriliyor? Kullanıcı adında Türkçe karakter (ç, ğ, ı, ö, ş, ü) var mı?
3. **Disk şifrelemesi:** BitLocker ya da Cihaz Şifrelemesi açık mı? (Ayarlar → Gizlilik ve güvenlik → Cihaz şifrelemesi; Pro'da Denetim Masası → BitLocker Sürücü Şifrelemesi.)
4. **Akıllı Uygulama Denetimi ve S modu:** Windows Güvenliği → Uygulama ve tarayıcı denetimi → Akıllı Uygulama Denetimi ayarları: Açık / Değerlendirme / Kapalı? Bilgisayar "S modu"nda mı? (Ayarlar → Sistem → Etkinleştirme.)
5. **Kurumsal yönetim:** Bilgisayar bir kurum ağına (etki alanı / Intune) bağlı mı? (Güncelleme süresi ve dolaşan profil açısından.)
6. **Kampüs sayısı:** Okulunuzun kaç kampüsü/şubesi var? (🔒 canlı ölçüm de doğrular.)
7. **İnternet:** Okul ağında `api.drand.sh` gibi adreslere erişim açık mı, filtre var mı? (Kura için.)
8. **Tüzel kişilik:** Okulun ya da sizin bir şirketiniz var mı? (İmza sertifikası ve Mağaza hesap türü için.)
9. **İzleme hesabı:** UptimeRobot ya da Better Stack gibi bir "site ayakta mı" izleme hesabı açtınız mı? (Kapatma listesi için.)
10. **Uzaktan erişim:** Bilgisayara uzaktan bağlanan biri ya da araç (AnyDesk, TeamViewer vb.) var mı? (KVKK 2018/10 m.3e: uzaktan erişimde iki adımlı doğrulama.)
11. 🔒 **Canlı ölçümler:** migration seviyesi, veritabanı yerel ayarı, kova boyutları, kullanıcı/veli hesap sayıları — komutları ajan yazılı verir, siz çalıştırıp yalnız sayıları paylaşırsınız.

---

## §8 Taslak yol haritası

### 8.1 Genel bakış

| Aşama | Ad | Önce bitmesi gereken | Bağlı karar | TAHMİN koşu | Çıktı ve kabul kapısı |
|---|---|---|---|---|---|
| **Y0** | Hazırlık ve güvenlik ağı | — | Hepsi; **(F)** önce K-16 | 0–1 (belge) | Kararlar yazılı ve `teknik-mimari.md` §19'da; **(F)** §7.3 olgu bilgileri alınmış; plan (görev başına kabul ölçütü) onaylı; 🔒 tam yedek iki yerde + sayım tablosu; canlı ölçüm sayıları (**(F)** yerel ayar dahil); "geçiş bitene kadar `main`'e birleştirme yok" kuralı yazılı |
| **Y1** | Teknik deneme | Y0 | K-01, K-08, **(F)** K-06 (DK-14) | **3–4** (E: 2–3) | DK-1…DK-13 (+ koşullu DK-14) ölçüm raporu; mimari kararı §19'a; **(F)** ikili kaynağı, imzalanacak dosya listesi, VC++/`libpq` çözümü kararı; geçemezse yedek yol değerlendirmesi |
| **Y2** | Abonelik sökümü | Y0 | — | 4–6 | Abonelik kalıbı kodda 0 (geçmiş migration'lar hariç); 4 tablo yok; tüm testler yeşil; bekçiler gerekçeli güncel; **(F)** tohum ve ölçüm dosyaları ayıklanmış (`.claude/araclar` Fable'da) |
| **Y3** | Ürün sahibi paneli ve web'e özgü yüzeylerin sökümü | Y2 | K-09 | **5–7** (E: 4–6) | `/admin`, destek, destek oturumu, platform duyuruları, kayıt/şifre sıfırlama/Google/Turnstile/MFA, halka açık sayfalar yok; **(F)** hız sınırlayıcı yok ve 3 dışa aktarma işlevi yeniden yazılmış; `use-organization.tsx`'te destek/askı dalı yok; son-gövde bağımlılık taraması boş; testler yeşil |
| **Y4** | Tek yönetici — Dalga A (ekranlar ve iş akışları) | Y3 | K-09, K-10, K-11, **(F)** K-16 | **7–11** (E: 6–10) | 22 öğeli menü, 12 bloklu pano, 15 eylemli "Yeni" menüsü; Öğretmen Odası adresleri yönlendirilmiş; **(F)** İlaç Kayıtları listesi (V-21); Görüşme Notları yeni tablosuyla; sınıf–öğretmen ataması personel kaydına + yıl devri uyarlanmış; 14 rol bağımlı e2e yeniden yazılmış; ekran taraması (`ui:tara`) temiz; testler yeşil |
| **Y5** | Tek yönetici — Dalga B (veritabanı) | Y4, Y1 (kimlik modeli) | K-10, K-11 | **4–6** (E: 3–5) | Yeni üyelik yalnız `owner` (kısıt daraltılmadan); öğretmen/veli yardımcıları ve politikaları yok; yazar-rolü kapıları yeniden yazılmış; **(F)** paralel rol çözücüler sadeleşmiş; satır içi MFA kapıları yeniden yazılmış ve `mfa_dogrulanmis_faktor_var()` kaldırılmış; `'owner'` sabitleri korunmuş; `organization_id` + RLS korunmuş; pgTAP rol testleri yeniden yazılmış + "yönetici her şeyi yapar" duman testleri |
| **Y6** | Masaüstü çekirdeği | Y1 (geçti), Y5 | K-03, K-08, **(F)** K-17 | **5–7** (E: 4–6) | Temiz sanal makinede kur → aç → kapat; bütün yönetici ekranları açılır; pgTAP gömülü veritabanında ≥ %95; **(F)** köprüler (DK-13) çalışır; pencere kapatma onayı Türkçe; PostgREST/PostgreSQL yalnız 127.0.0.1; veri klasörü `AppData\Roaming` dışında |
| **Y7** | Yerel karşılıklar + web barındırma sökümü | Y6 | K-12, K-13 | 5–8 | Dosya, PDF (A4), gece işleri, kura, yardım, yazdır/dışa aktar yerelde; giriş → yerel kilit; Netlify/Supabase-bulut/Sentry/Turnstile izi 0 (yeni "bulut bekçisi" testi); seçili Electron uçtan uca akışları yeşil |
| **Y8** | Dağıtım ve veri güvenliği | Y7 | K-04, K-05, K-06, K-07, K-15, **(F)** K-17 | **4–6** (E: 3–5) | Kurulum dosyası (imzalı ya da Mağaza paketi); güncelleme turu (eski → yeni, veri korunur); yedek–geri yükleme provası kayıtlı; **(F)** KVKK 2018/10 denetim listesi (disk şifrelemesi denetimi/kilidi, şifreli yedek + parola ayrı, işlem kaydı, güncelleme takvimi) uygulanmış; `saas-deploy.yml` ve `trial-emails.yml` yok; CI masaüstüne uyarlanmış |
| **Y9** | Görünüm ve deneyim | Y4 (ekranlar son hâlinde) | K-14 | 2–4 | Görsel taslak onaylı; tasarım/kontrast bekçileri ve ekran taraması temiz; açılış ekranı, simge, kurulum görselleri |
| **Y10** | Veri göçü, pilot ve geçiş | Y8, Y9 | K-02, K-11, K-15, **(F)** K-18 | **3–4** (E: 2–3) | Prova sayım raporu birebir (**(F)** sıralama örneği dahil); pilot kabul; geçiş günü; 30 gün paralel; 🔒 hesaplar kapatılmış; **(F)** belgeler K-18'e göre son hâlinde; `main`'e birleştirme (onayınızla) |
| | **Toplam** | | | **≈42–64** (E: 35–55) | |

Kısaltmalar: "koşu" = `fable-opus-sonnet` iş akışının bir çalıştırılması (Opus böler, iki Sonnet yazar, Opus denetler). TAHMİN dayanağı §0. Aşama başına alt ve üst sınırların toplamı 42 ve 64'tür.

### 8.2 Aşama ayrıntıları (iş paketleri)

**Y0 — Hazırlık ve güvenlik ağı**
- İP-0.1 §7 kararları (K-01…K-18) ve §7.3 olgu bilgileri; `teknik-mimari.md` §19'a "yerel dönüşüm" karar satırı ve yeni aşama tablosu (bugünkü §1 "10. İkinci müşteri" aşaması K-05'e göre kapanır ya da askıya alınır).
- İP-0.2 Plan belgesi (`writing-plans`; her görevde dosya, çıktı, test kabul ölçütü).
- İP-0.3 🔒 Canlı tam yedek + 🔒 canlı ölçüm (§5.4 adım 2–3; **(F)** yerel ayar sorgusu dahil); ajan komutları ve adımları hazırlar, veriye dokunmaz.
- İP-0.4 Dağıtım emniyeti: R-01 kuralının CLAUDE.md'ye işlenmesi (onayınızla).
- **(F)** İP-0.5 K-16 teyidi; yanıta göre muhasebe kapsamının (§3.1) kesinleşmesi.

**Y1 — Teknik deneme**
- İP-1.1 Yeni bağımlılık önerisi (Electron, electron-builder `v26`, theseus PostgreSQL 17.11.1, PostgREST 16.5, **(F)** pgTAP uzantı dosyaları — yalnız test) → onayınız.
- İP-1.2 DK-1…DK-13 (+ K-06'ya bağlı DK-14); deneme kodu ayrı bir klasörde; Y6'ya temel olur ya da silinir (silme öncesi onay).
- İP-1.3 Ölçüm raporu + mimari kararı + **(F)** imzalanacak dosya listesi, VC++/`libpq` çözümü, yerel ayar kararı.

**Y2 — Abonelik sökümü** — §4.3'teki 8 adım; adım 3 (SQL kapıları) tek migration paketi. Bekçiler: pgTAP `139`, `138`, `19`, `25`, `26`, `88`, `120`; `ef-abonelik-kapisi`, `platform-sabit-sql-paritesi`, işlem kaydı parite bekçileri. **(F)** `effective_feature`'ın 3 sessiz dalı ve tohum/ölçüm dosyaları dahil; `.claude/araclar/*-tohum.sql` Fable'da.

**Y3 — Ürün sahibi paneli ve web'e özgü yüzeyler**
- İP-3.1 `use-imlecli-liste.ts` ortak yere taşınır (Veliler ekranı kullanıyor).
- İP-3.2 `/admin` ağacı, `features/platform-admin`, `platform-admin` programı, 47 `admin_*` işlevi, pgTAP `133`/`134` ve 16 platform test dosyası.
- İP-3.3 Destek talepleri, destek oturumu (`destek_yazma_bekci`), platform duyuruları + canlı yayın kanalı; **(F)** `hooks/use-organization.tsx`'teki destek oturumu sanal üyeliği ve okul askısı dalları [F2 E-01].
- İP-3.4 Kayıt, e-posta doğrulama, şifre sıfırlama, Google ile giriş, Turnstile, MFA (+ her tablodaki `mfa_aal2_kapisi` ve pgTAP `66`); **(F)** satır içi 6 işlev kapısı Y5'e dek `mfa_dogrulanmis_faktor_var()` sabit-`false` kalıntısıyla açık kalır [F2 E-03]; giriş ekranı Y7'ye dek kalır.
- İP-3.5 Halka açık kura takip/doğrulama, ön kayıt formu, `lottery-verify`, `public-prereg`, `health` (K-09); **(F)** `rate_limit_peek` kullanan `lottery_public_*` işlevleri.
- **(F)** İP-3.6 Hız sınırlayıcı: `rate_limits`, `rate_limit_hit`, `rate_limit_peek`, `request_ip`, `cleanup_rate_limits`, `_shared/rate-limit.ts`, `rate-limit-kalan.ts`, pgTAP `20_rate_limit_fn`; **aynı işte** `log_organization_export`, `export_organization_pii`, `log_staff_export` yeniden yazılır (gövdeler katalogdan) [F2 Y-07].

**Y4 — Tek yönetici Dalga A** (önce taşı → sonra dönüştür → en son sil)
- İP-4.1 Taşınanlar: §3.2 (ilaç ve gelişim raporu için veritabanı kapısı da bu işte açılır; **(F)** V-21 İlaç Kayıtları listesi Öğretmen Odası dağıtılmadan önce; V-03 sınıf öğretmeni adı).
- İP-4.2 Dönüşenler: §3.3 (**(F)** Görüşme Notları **yeni tablo + RLS + pgTAP** ile; Mazeret kaydı; Belge ekle — dekont yükleme altyapısı yeniden kullanılır; rıza/KVKK talep kaydı — veli-yalnız iki işlevin yönetici karşılığı; çıktı şablonları; Öğretmen Odası'nın dağıtılması ve eski adreslerin yönlendirilmesi; **(F)** sınıf–öğretmen ataması personel kaydına + akademik yıl devri: `apply_academic_year_rollover`, `get_rollover_roster`, devir sihirbazı).
- İP-4.3 Silinenler: veli portalı, öğretmen portalı kabuğu, muhasebe dalları (**(F)** A'nın listesi + 5 dosya), davet akışları, dört menü → bir, beş pano → bir, rol rozetleri (**(F)** `RoleBadge` 5 dosya).
- **(F)** İP-4.4 Testler: 14 rol bağımlı e2e senaryosu (`abonelik-suresi`, `davet-giris`, `iletisim`, `komut-kutusu`, `operasyon`, `saglik-kayit`, `sube-dagitimi`, `destek-gecmis-aski`, `duyuru-analitik`, `kayit-belgesi-pdf`, `veli-portal`, `yardim-merkezi`, `yeni-menusu`, `muhasebe`) yeniden yazılır ya da silinir; e2e altyapısı (`playwright.config.ts`, `global-setup.ts`, `helpers/giris.ts`, `fikstur-deseni.ts`) tek yöneticiye uyarlanır [F2 E-11].
- `frontend-design` becerisi devrede; her ekranda yükleniyor/boş/hata durumları.

**Y5 — Tek yönetici Dalga B (veritabanı)**
- İP-5.1 Üyelik: yeni üyelik yalnız `owner`; **(F)** rol kısıtı daraltılmaz (§7.2); `invitations` ve `user_locations` (kampüs kararına göre).
- İP-5.2 Öğretmen/veli yardımcıları (`current_teacher_*`, `current_guardian_child_ids`) kalkar; 20 veli (`*_guardian_select` / `*_parent_select`) ve 18 öğretmen (`*_teacher_select`) politikası silinir, tek politikaların içindeki veli/öğretmen dalları (28 + 33 politika) sadeleşir [A §1.5]; **(F)** paralel rol çözücüler (`g41_actor_role`, `g41_actor_location_ids`, `user_can_access_location`, `current_org_yonetim_ids`, `get_org_health_consent_status`, `get_shared_distributions`) sadeleşir [F2 E-05]; yazar-rolü kapıları §3.5 (gövdeler katalogdan); **(F)** `'owner'` sabitleri korunur.
- İP-5.3 "Hazırlayan" alanı (K-10).
- **(F)** İP-5.4 Satır içi MFA kapılarının (6 ürün işlevi + `ef_rol_baglami`) yeniden yazımı; ardından `mfa_dogrulanmis_faktor_var()` ve `hesap_dogrulanmis_faktor_var()` kaldırılır [F2 E-03].
- İP-5.5 pgTAP rol testlerinin yeniden yazımı (**(F)** `98_g41_akis_b`, `98_g41_akis_c` dahil); `plan()` sayıları gerekçeli.

**Y6 — Masaüstü çekirdeği**
- İP-6.1 Electron kabuğu: tek örnek kilidi; özel `app://` adresi **(F)** `standard` + `secure` + `supportFetchAPI` ayrıcalığıyla kayıtlı (aksi hâlde localStorage kapalı — Ek-1 #32) ve sayfa yenilemede `index.html`'e düşme (kendimiz yazarız; `protocol.registerSource` deneysel [F1 T80]); içerik güvenlik kuralı; yeni pencere/dış bağlantı kuralları; **(F)** `will-prevent-unload` ile Türkçe kapatma onayı (R-17); **(F)** Electron sigortaları test derlemesiyle birlikte tasarlanır (Playwright `_electron` için `nodeCliInspect`).
- İP-6.2 Süreç denetçisi: theseus PostgreSQL 17.11.1 (kırpılmış); `pg_ctl` ile başlat / `stop -m fast` (**(F)** `embedded-postgres` kitaplığının `taskkill /f` durdurması ve `%TEMP%` parola dosyası kullanılmaz [F1 T07]); `listen_addresses = '127.0.0.1'` (ya da Unix soketi — DOĞRULANMALI) + parola; **(F)** PostgREST `server-host = 127.0.0.1`, boş port; `libpq.dll` yerleşimi; VC++ çözümü; ASCII veri kökü — veritabanı asla `userData` (Electron varsayılanı `%APPDATA%`, yani Roaming) altında değil [F1 T83]; sırlar `safeStorage` async API ile DPAPI'de.
- İP-6.3 Yerel ağ geçidi + sabit kimlik belirteci + Supabase taklit katmanı (roller; `auth` + boş `auth.mfa_factors`; `storage`; `cron`; **(F)** `extensions` şeması + pgcrypto); `lib/supabase.ts` dikişi; **(F)** yerel ayar paritesi.
- İP-6.4 Göç koşucusu (başlangıç şeması + yeni migration'lar, öncesinde yedek).
- İP-6.5 İlk açılış sihirbazı (okul bilgisi, eğitim yılı, sınıflar; `create_organization_with_setup`'ın yerel karşılığı, deneme satırı olmadan).
- İP-6.6 Uygulama kilidi (K-03) + **(F)** disk şifrelemesi denetimi ve özel nitelikli ekran kilidi (K-17).

**Y7 — Yerel karşılıklar + web barındırma sökümü**
- İP-7.1 Dosyalar: 8 kova → yerel klasör; dosya türü doğrulaması (`_shared/magic-bytes.ts`) ve rıza kapıları korunur; dosyayı varsayılan programla açma.
- İP-7.2 PDF: kayıt belgeleri, makbuz, kura tutanağı, devamsızlık yazısı (A4 açıkça, Türkçe; `@cantoo/pdf-lib` ya da `printToPDF`; gömülü yazı tipi 45,7 KB).
- İP-7.3 Zamanlayıcı: 6 iş + açılışta telafi + imha onay ekranı.
- İP-7.4 Kura: drand ana süreçten ya da arayüzden (K-13; `drand-client` 1.4.2) + salon yolu; Sahne Modu yerel pencere (**(F)** `visibilitychange` davranışı DK-13'e göre); tutanaktaki web adresi satırları.
- İP-7.5 Yardım Merkezi konu kataloğu uygulamaya taşınır; yapay zekâ K-12'ye göre.
- İP-7.6 Yazdır / "Farklı kaydet" köprüsünün son hâli (**(F)** `belgeAdiylaYazdir`, `blobIndir`, `useBlocker` — DK-13 sonuçlarıyla); giriş ekranı → yerel kilit; `netlify.toml`, `_redirects`, `_headers`, HSTS, paket bütçesi, sosyal medya etiketleri, Sentry (K-12).

**Y8 — Dağıtım ve veri güvenliği**
- İP-8.1 NSIS kurulum dosyası (kullanıcı-başına; varsayılan yol `%LOCALAPPDATA%\Programs\<ad>`), lisans ekranı (K-15), uygulama simgesi; **(F)** VC++ dağıtımı (DK-6 kararına göre).
- İP-8.2 `electron-updater` 6.x (**(F)** `v26` etiketi; `autoInstallOnAppQuit = false`) + yayın deposu (K-07) ya da Mağaza (K-06 (d)); "Güncelle ve yeniden başlat" düğmesi, sürüm notları.
- İP-8.3 Otomatik şifreli yedek (`age` ya da AES-256-GCM), geri yükleme sihirbazı, güncelleme öncesi zorunlu yedek (K-04); **(F)** yedek parolası/kurtarma kodu yedek ortamında saklanmaz (KVKK 2018/10 m.5b).
- İP-8.4 İmza (K-06): **(F)** paket kırpma, üçüncü taraf dosyaları yükseltmede bir kez imzalama, yalnız `sha256`; ya da Mağaza paketi (`appx`; veri klasörü AppData dışında); tanılama paketi (K-12).
- **(F)** İP-8.5 KVKK 2018/10 denetim listesi (K-17): disk şifrelemesi denetimi/kilidi, işlem kaydı açık, Electron/PostgreSQL güncelleme takvimi, yıllık güvenlik kontrolü, olay planının yerel sürümü.
- İP-8.6 CI: masaüstü paketleme + pgTAP (Windows koşucusu, pgTAP uzantısıyla); `saas-deploy.yml`, `trial-emails.yml` kalkar.

**Y9 — Görünüm ve deneyim** — görsel taslaklar → seçiminiz → tasarım değerleri; açılış ekranı, pencere çubuğu, kurulum görselleri; açılış hızı; erişilebilirlik.

**Y10 — Veri göçü, pilot ve geçiş** — §5 adımları (**(F)** yerel ayar ve sıralama karşılaştırması, sınıf–öğretmen eşlemesi dahil); pilot kullanım; geçiş günü; 30 gün paralel; 🔒 hesap kapatma (**(F)** uptime hesabı dahil); README ve hukuki metinlerin son hâli; **(F)** belgeler K-18'e göre ve `teknik-mimari.md`'nin son tutarlılık taraması; `main`'e birleştirme (onayınızla, dağıtım hattı kalkmış olarak).

### 8.3 Mevcut süreç kurallarıyla yürütme

- Her aşama önce **plan** olarak size sunulur ve onayınız beklenir (CLAUDE.md "planı sun, onay bekle"); plan `writing-plans` ile, görev başına kabul ölçütü zorunlu.
- Her görev `fable-opus-sonnet` iş akışıyla, **dosya yoluyla** çağrılır: Opus böler → iki Sonnet yazar → Opus denetler (`tsc --noEmit`, ilgili testler, `git diff --name-only`); en fazla 2 düzeltme turu.
- Fable build + lint + commit yapar; Türkçe Conventional Commits (`feat|fix|docs|test|refactor|chore`), görev numarası mesajda.
- Yalnız `dev` dalı; her ayrı iş kendi commit'i; aşama kapanışında `dev`'e toplu push. **`main`'e birleştirme yalnız Y10'da ve onayınızla**, dağıtım hattı kaldırılmış olarak (R-01).
- **Silmeden önce sorulur:** her aşamanın silme listesi plan onayında ayrıca gösterilir.
- **Yeni paket önce sorulur:** Electron ailesi, PostgreSQL/PostgREST ikilileri, PDF kütüphanesi, zamanlayıcı, şifreleme, **(F)** `drand-client`, pgTAP uzantısı, (istenirse) ZIP; kurulum tek kartlık bağımlılık koşusuyla.
- Test kapıları: pgTAP (Docker'lı yerel yığın, pinli CLI `supabase@2.122.0`), hedefli vitest, ilgili e2e; Y6'dan itibaren pgTAP ayrıca gömülü veritabanına karşı; Electron uçtan uca testleri Playwright `_electron` ile (deneysel; sigorta politikasıyla birlikte).
- **(F)** Her söküm kartının kabul ölçütünde "son-gövde bağımlılık taraması boş" yazar (§3.5, §4.2 m.6).
- **(F)** `teknik-mimari.md` güncellemesi her aşamada aynı commit'te yapılır (tek doğru kaynak kuralı); Y10'a yığılmaz.
- **(F)** `.claude/araclar/` altındaki tohum dosyaları Fable'ın aracıdır; Sonnet'e atanamaz (iş akışı `.claude` yolunu Fable bulgusu sayar) [F2 E-16].
- Kural değişiklikleri: CLAUDE.md'deki G105 (abonelik), G91 (ürün sahibi MFA), G110 (e-posta doğrulama), Netlify/dağıtım, "4 durum", "Çok kiracılılık", **(F)** ürün/stack satırı ve "Hesap/altyapı durumu" maddeleri ilgili aşamada, onayınızla ve tek commit'le güncellenir. **(F)** G40 (grant modeli) Mimari 1'de roller korunduğu için geçerli kalır; yalnız `supabase_auth_admin` notu eskir. `teknik-mimari.md` her davranış değişikliğinde §19 satırı + ilgili bölüm.
- Ekran işi olan her aşamada `frontend-design` becerisi devrede.

### 8.4 Açık işlerle etkileşim (proje hafızasından)

- **G117 Koşu 2** (bağımlılık soğuma turu, 2026-11-05 sonrası — tarihi geldi): netlify CLI yükseltmesi anlamsızlaşır; diğer paket yükseltmeleri dönüşümle çakışmaması için Y2 öncesine küçük tutulmalı ya da dönüşüm planına katılmalı (sizin kararınız).
- **G118 SEO** ve **alan adı + Resend** 🔒 adımları: web kalktığı için iptal adayı.
- **G113 dalga 2** ve **G115 havuzu**: tek yönetici kapsamına göre yeniden süzülmeli.
- **`ilkadim.netlify.app` + Firebase** kapatma 🔒: Y10 hesap kapatma listesine katılır.
- **README** (G119): Y10'da yerel ürüne göre yeniden yazılır (K-18).

---

## §9 Raporlar arası çelişkiler ve düzeltmeler

| # | Konu | Raporlar ne diyor | Kod / birincil kaynak ne diyor (Ek-1) | Sentezde kullanılan |
|---|---|---|---|---|
| 1 | pgTAP iddia toplamı | B: 7.238 · C: 7.197 | Yorum dışı `select plan(N)` toplamı **7.197** (149 satır); B'nin yöntemi yorumlardaki `plan(` ifadelerini de saymış (154 satır) | **7.197** (`teknik-mimari.md` §19 G116 kaydıyla aynı) |
| 2 | Supabase istemcisini kullanan dosya | B: 93 · C: 89 | İki farklı kalıpla da **89** | **89**; B'nin 93'ü yeniden üretilemedi |
| 3 | `.from(` tablo çağrısı | B: ≈196 · C: 192 · D: 242 | D'nin 242'si `Array.from(` (32) ve `storage.from(` gibi Supabase dışı eşleşmeleri içeriyor | **192** (C, yapı ayrıştırıcısıyla) |
| 4 | Canlı tablo | A, B: 91 · C: 90 | 91 benzersiz `create table` adı var; `lottery_draws` `20260803110000_kura_sema.sql`'de düşürülüp yeniden yaratılmamış | **90** |
| 5 | RLS politikası | A: ≈214 · B: 369 (ham `create policy`) · C: 212 | Yorum dışı satırda 348 `create` / 134 `drop` (C: 347 / 133; fark dolar-tırnak içi ±1) | **≈212** |
| 6 | `admin_*` işlev sayısı | A: "47, belgede 45, fark DOĞRULANMALI" | 47 ad; 46'sı DEFINER; 45'i STRICT aal2 — pgTAP `133` B0 = 45 yalnız bu alt kümeyi sayar; F2 D-21: 47 = 45 + muaf `admin_end_all_support_sessions` + DEFINER olmayan `admin_audit_actions` | Çelişki yok: **47 / 45** farklı şeyleri sayar |
| 7 | Tek rolün SQL'de sağlanması | C: "iki yardımcıyı değiştirerek 143+126 işleve dokunmadan" | `current_role()` zaten üyelik rolünü okuyor; ama `log_medication`, `save/publish_development_report`, `create_absence_notice`, `send_message` vb. sahibi açıkça reddediyor; **(F)** ayrıca `'owner'` sabiti, paralel çözücüler, satır içi MFA | **Hedefli yeniden yazım gerekli** (§3.5) |
| 8 | Abonelik stratejisi | C: kalıcı abonelik satırıyla kapıları açık tut · B: 95 işlevin tam sökümü | Kullanıcı isteği: "tamamen kaldır" | **Tam söküm** (B); kalıcı satır yalnız geçici köprü |
| 9 | İşlev gövdeleri | B, C: "son tanım" migration dosyalarından | G105 84 işlevi katalogda (`pg_get_functiondef` + `execute`) yeniden yazdı | **Gövdeler canlı katalogdan** alınmalı |
| 10 | Edge Function sınıflaması | B: 6 kaldır / 5 karar / 15 yerel · C: 10 sil / 16 koru | Yöntem farkı: C `create-organization`, `manage-staff`, `lottery-verify`, `public-prereg`'i "sil" sayıyor | `create-organization` → ilk açılış sihirbazı; `manage-staff` davet kısmı silinir, kalanı doğrudan işlev çağrısı; `lottery-verify` ve `public-prereg` K-09'a göre (öneri: sil) |
| 11 | Platform ortak kancaları | B: `use-excel-aktar` → Veliler, `use-imlecli-liste` → `routes/classes/index.tsx` | Dış ürün tüketicisi yalnız `features/guardians/use-veliler.ts` → `use-imlecli-liste`; `classes/index.tsx` yalnız yorumda anıyor; `use-excel-aktar` dışarıda içe aktarılmıyor | Y3'te yalnız `use-imlecli-liste` taşınır |
| 12 | PostgreSQL ikili kaynağı | D §0.3: "17.11'de dene"; D §3.11: "theseus öner"; E: DOĞRULANMALI | **(F)** theseus-rs 17.11.1 var (x64 + ARM64, tam araç seti) [F1 T10; Ek-1 #48] | **theseus-rs 17.11.1** (kırpılmış, kendi sertifikamızla imzalı) |
| 13 | Yapay zekâ varsayılanı | A: kaldır + şablon (sonra isteğe bağlı) · B: isteğe bağlı kendi anahtarınla · D: varsayılan kapalı + rıza | — | "Tüm özellikler kalsın" isteğinize en yakın: **korunur, varsayılan KAPALI** (K-12) |
| 14 | Görev metnindeki sayılar | Görev: 58 özellik klasörü, 30 e2e, 48 test, 4 kova, `pg_net`/`vault` 3 dosya | 56 · 36 · 532 test dosyası (48 üst düzey öğe) · 9 kova · gerçek kodda 0 | Ölçülen değerler |
| 15 | Yöntem farkı (çelişki değil) | `auth.uid()` 932 (B, D, ham) / 871 (C, yorum dışı); `references auth.users` 69 / 68; EF satırı 17.699 (B) / 11.545 (C, kod satırı) / 20.232 (D, `_shared` dahil) | Sayım yöntemleri farklı | Her sayı yöntemiyle birlikte anılır |
| 16 | Adlandırma çakışması | B kararları K1–K12; D deneme kapıları K1–K8 | — | Bu raporda kararlar **K-01…K-18**, deneme kapıları **DK-1…DK-14** |
| 17 | Yönlendirici | B: hash ya da bellek yönlendiricisi seçeneği · D: özel `app://` adresi + `index.html`'e düşme | Tek yerde `createBrowserRouter` (`routes/router.tsx` › `createAppRouter`); **(F)** `tests/routes` 126 dosyanın hiçbiri gerçek yönlendiriciyi kurmuyor (120'si bellek yönlendiricisiyle tek sayfa) [F2 Y-08; Ek-1 #47] | **D'nin önerisi** (yönlendirici aynen kalır; test etkisi yok) |
| **18** (F) | `window.print()` kullanımı | D: "12 yer" | 12 satırın 11'i yorum; tek gerçek çağrı `lib/print.ts` › `belgeAdiylaYazdir`, 13 dosya onu çağırır [F2 E-07; Ek-1 #28] | **1 çağrı + 13 çağıran dosya** |
| **19** (F) | Veli-yalnız KVKK işlevleri | B S31: KORU · A V-25/V-26: DÖNÜŞTÜR | `set_own_consent`, `create_kvkk_request` yalnız veli kimliğiyle çalışır [F2 Y-06] | **A** (yönetici adına yeniden yazım); E §3.5 zaten A'yı izliyordu |
| **20** (F) | Hız sınırlayıcı | B S15: KALDIR (bağımlılıksız) | 3 KVKK dışa aktarma işlevi `rate_limit_hit` çağırır [F2 Y-07; Ek-1 #39] | KALDIR + 3 işlevde aynı işte yeniden yazım |
| **21** (F) | İlaç kayıtlarının yöneticide görünümü | A V-21: ZATEN VAR | Sağlık ekranında liste yok; yalnız Öğretmen Odası sekmesi [F2 Y-02; Ek-1 #36] | **TAŞI** |
| **22** (F) | pgcrypto şeması | C §2.10: "`public`'te olmalı" | pgcrypto `extensions` şemasında; çağıran 27 işlev tanımı `search_path = public, extensions` taşır; `20260823120000_g27_search_path.sql` gerekçesi bunu belgeliyor (Ek-1 #42) | Taklit katmanı `extensions` şemasını yaratıp pgcrypto'yu oraya kurar |
| **23** (F) | EF PDF yazı tipi boyutu | B S08: ≈551 KB | 45.733 bayt (alt küme font) [F2 Y-05; Ek-1 #38] | **45,7 KB** |
| **24** (F) | Dekont yükleme altyapısı | B S03: yerel karşılık (bağımsız) · A Karar-5: dekont kuyruğu kalkar | B'nin sınıfı A'nın kararına bağlı [F2 E-17] | K-10 (3) "Belge ekle" kabul edilirse altyapı yöneticiye açılarak yeniden kullanılır |
| **25** (F) | `useOrganization` dosya sayısı | C: 114 · F2: 120 | `useOrganization(` çağrı kalıbı 114 (C); herhangi geçiş 120 (Ek-1 #33) | Yöntem farkı; ikisi de anılır |
| **26** (F) | Görüşme Notları altyapısı | A: `communication_logs` genişletilebilir (DOĞRULANMALI) | Şema uygun değil (çocuk bağı, kanal, not, takip tarihi yok) [F2 Y-04; Ek-1 #37] | **Yeni tablo** |

---

## §10 Çürütme ve eleştiri turunun etkisi

### 10.0 Özet

- **F1 (teknik çürütme):** D'nin ve E'nin 111 teknik iddiası birincil kaynakla (üretici belgesi, kaynak kod, resmî kayıt) sınandı: **87 doğru**, **8 yanlış** (5'i açıkça: theseus 17.x yok sanılması, PostgREST'in ek bağımlılık istemediği, Windows'ta Unix soketi olmadığı, tüketici ESU tarihi, Tauri yan süreç atfı; 3'ü kısmen: PGlite pgTAP, R2 sağlayıcı listesi, "v27 imzasız güncellemeyi reddedecek"), **16 belirsiz** (3'ü bu turda çözüldü). Sentezi değiştiren 11 bulgu (S1–S11).
- **F2 (eksiklik eleştirisi):** A ve B kod bağımsız taranarak denetlendi: **17 eksik**, **11 yanlış**, **24 doğrulanan iddia** (22 doğru, 2 kısmen); raporlarda geçen 877 dosya yolunun ve 917 simge adının hepsi depoda var. Sapmalar sayısal değil anlamsal: başka yerde de yaşayan bağımlılıklar, iki raporun birbirine çapraz bağlanmaması, birkaç yanlış olgu.
- **Bu revizyon:** sentezi değiştiren bulgular 24 ölçüm satırıyla (≈35 ayrı denetim) yeniden ölçüldü (Ek-1 #28–#51). **Hepsi F1/F2'yi doğruladı**; ek olarak bir düzeltme (C'nin pgcrypto şeması ifadesi, §9 #22) ve iki yeni bulgu çıktı: Electron'da `beforeunload` kapanışı sessizce iptal eder (R-17); üyelik rolü enum benzeri bir CHECK kısıtıdır (§3.5 m.6). Ham D raporundan da bir madde sentezdeki yerini aldı: aynı bilgisayarda farklı Windows hesapları ayrı veri görür (R-23, K-03).
- **Değişmeyen:** önerilen mimari (Mimari 1), "önce küçült, sonra taşı" sırası, 11 aşamalı yapı, R-01 dağıtım uyarısı, abonelikte tam söküm, `organization_id` + RLS'in korunması.

### 10.1 Değişen iddialar

| # | E'deki ifade | Yeni ifade | Kaynak | Bölüm |
|---|---|---|---|---|
| 1 | PostgreSQL 17.11+ Windows ikili kaynağı belirsiz; EnterpriseDB ya da 18.6 düşünülmeli | theseus-rs 17.11.1 var (x64 + ARM64, `pg_dump`/`pg_restore` dahil) | F1 T10; Ek-1 #48 | §0, §2.5, §2.6, §9 #12 |
| 2 | (D) PostgREST'in Windows kurulumunda ek bağımlılık gerekmez | `postgrest.exe` `libpq.dll` (+ 5 yardımcı DLL) ister | F1 T14 | §2.1, DK-3, R-09 |
| 3 | (örtük) temiz makinede yönetici izinsiz kurulum | PostgreSQL ikilileri Visual C++ çalışma zamanı ister; sistem geneli kurulumu yönetici izni ister | F1 T111 | DK-6, R-09, §7.2 |
| 4 | Yan süreç ikilileri imzasız olabilir | Hepsi imzasız (ölçüldü); kırpılmamış pakette 190 çalıştırılabilir dosya | F1 T54, T55 | §2.1, R-06, K-06 |
| 5 | K-06 önerisi (a) "pilot imzasız" | Kalıcı için (b) sertifika; DK-14 olumluysa (d) Mağaza; (a) yalnız SAC kapalı pilot | F1 S2, S3 | K-06 |
| 6 | Kurulumda BitLocker / Cihaz Şifrelemesi denetlenir ve uyarılır | KVKK 2018/10 özel nitelikli veri için kriptografik muhafaza + anahtarın farklı ortamda tutulmasını şart koşuyor; yeni karar K-17 | F1 S1, T95; Ek-1 #51 | R-04, K-03, K-17 |
| 7 | electron-builder 27 imzasız güncellemeyi reddedecek | Varsayılan olarak reddeder; iki bayrakla kapatılabilir; 26.x'te konu yok | F1 T41 | R-07 |
| 8 | 26.x hattında kal | `v26` etiketiyle sabitle (26.18.1 / 6.8.12); `autoInstallOnAppQuit = false` | F1 T29, T39; Ek-1 #49 | R-07, K-07, İP-8.2 |
| 9 | Alternatif Cloudflare R2 | 26.x'te `generic` sağlayıcı + özel alan adı; `r2.dev` üretimde olmaz | F1 T31, T37 | K-07, R-05 |
| 10 | Windows 10 güvenlik desteği bitti (K-08 gerekçesi) | Ana destek bitti; tüketici ESU 12 Ekim 2027'ye uzatıldı (ikincil kaynak; kurum bilgisayarları kapsam dışı) | F1 T74 | K-08, R-09 |
| 11 | (D) Windows'ta Unix soketi yok, TCP şart | PostgreSQL 13'ten beri Windows'ta Unix soketi var; PostgREST desteği DOĞRULANMALI; PostgREST `server-host` açıkça 127.0.0.1 (varsayılan tüm IPv4 arayüzleri) | F1 T15, T16 | §2.1, R-09, İP-6.2 |
| 12 | PGlite'ta pgTAP desteği belirsiz | Uzantı var; projenin dosyalarının taklitle koşması belirsiz | F1 T19 | §2.2, DK-12 |
| 13 | (örtük) 149 pgTAP dosyası gömülü veritabanına karşı koşar | Gömülü paketlerde pgTAP yok; uzantı + koşucu önkoşul | F1 T20 | DK-2, R-13 |
| 14 | `initdb` `C`/UTF8 + UTC paritesi | Üretimle **aynı** yerel ayar (🔒 ölçüm); `C` Türkçe sıralamayı bozar | F1 T27; Ek-1 #44 | §2.6, R-18, §5 |
| 15 | `window.print()` (12 yer) | 1 gerçek çağrı + 13 çağıran dosya | F2 E-07; Ek-1 #28 | §1.2, §2.6, §9 #18 |
| 16 | Rol işlevleri: 51 zaten var, 8 taşınır | 50 zaten var (biri kısmen), 9 taşınır (V-21) | F2 Y-02, Y-03; Ek-1 #36 | §0, §1.2, §3.1, §3.2 |
| 17 | Görüşme Notları bir biçim değişikliği | Yeni tablo (migration + RLS + pgTAP) gerekir | F2 Y-04; Ek-1 #37 | §3.3, K-10, İP-4.2 |
| 18 | (B) Hız sınırlayıcı bağımsız kalkar | 3 KVKK dışa aktarma işlevi ona bağlı | F2 Y-07; Ek-1 #39 | §3.5, §4, İP-3.6 |
| 19 | Tek rol için iki yardımcı + yazar-rolü kapıları yeterli değil | Ayrıca 30 işlevde `'owner'` sabiti, paralel rol çözücüler, satır içi MFA, okul bağlam kancası | F2 E-01, E-03…E-05 | §3.5, Y3, Y5 |
| 20 | İP-5.1 "üyelik rolü kısıtı yalnız `owner`" | Kısıt daraltılmaz (CLAUDE.md enum kuralı); yeni üyelik yalnız `owner` | Bu revizyon; Ek-1 #41 | §3.5 m.6, §7.2, İP-5.1 |
| 21 | Teknik deneme 2–3 gün; DK-1…DK-12; 35–55 koşu | 3–5 gün; DK-1…DK-14; 42–64 koşu | Bu revizyon | §0, §2.5, §8.1 |
| 22 | (D) Tauri yan süreçleri kısa görevler içindir | Kaynakta yok; Electron önerisi Node ana süreci ve yazdırma olgunluğuyla gerekçelenir | F1 T92 | §2 |
| 23 | (C) pgcrypto `public`'te olmalı | `extensions` şemasında | Bu revizyon; Ek-1 #42 | DK-1, §9 #22 |
| 24 | (B) EF yazı tipi ≈551 KB | 45,7 KB | F2 Y-05; Ek-1 #38 | §2.6, R-16, §9 #23 |
| 25 | Türkçe uyarı metinleri ("Windows bilgisayarınızı korudu → Yine de çalıştır") olgu olarak | DOĞRULANMALI (gerçek ekran görüntüsüyle) | F1 T63 | K-06 |
| 26 | `beforeunload` için ayrı not yok | Electron'da onay penceresi çıkmaz, kapanış sessizce iptal olur → `will-prevent-unload` | Bu revizyon; Ek-1 #31 | DK-13, R-17, İP-6.1 |

### 10.2 Eklenen eksikler

| Konu | Kaynak | Eklendiği yer |
|---|---|---|
| Microsoft Store (MSIX/`appx`) dağıtım yolu ve AppData'nın kaldırmada silinmesi | F1 S3, T64; Ek-1 #50 | K-06 (d), K-07 (d), DK-14, R-20, §4.5 |
| Visual C++ çalışma zamanı ve `libpq.dll` bağımlılıkları | F1 S4, T14, T111 | §2.1, DK-1/3/6, R-09, İP-6.2, İP-8.1 |
| KVKK 2018/10 şartları (kriptografik muhafaza, anahtar ayrı ortamda, işlem kaydı, taşınabilir bellek, güncelleme takibi, uzaktan erişimde iki adım) | F1 S1, T95; Ek-1 #51 | R-04, K-04, K-15, K-17, §7.2, §7.3, İP-8.5 |
| pgTAP'ın gömülü pakette olmaması | F1 S6, T20 | DK-2, R-13, İP-1.1 |
| Okul bağlam kancası `useOrganization` (120 dosya) | F2 E-01 | §1.1, §2.1, §3.5 m.5, İP-3.3 |
| Supabase rolleri ve `extensions` şeması | F2 E-02 + bu revizyon | §1.2, DK-1, İP-6.3 |
| Satır içi MFA kapıları (6 ürün işlevi) | F2 E-03 | §3.5 m.3, §4.1, İP-3.4, İP-5.4 |
| Sabit `'owner'` yazımı ve `org.audit`'in dışa aktarmaları taşıması | F2 E-04 | §3.5 m.1, §7.2 |
| Paralel rol çözücüler (`g41_actor_role` vb.) | F2 E-05 | §3.5 m.2, İP-5.2, İP-5.5 |
| `class_teachers` tüketicileri ve akademik yıl devri | F2 E-06 | §3.3, §5.1, §5.3, İP-4.2 |
| Tarayıcı yazdır/indir ilkelleri | F2 E-07 | §1.2, DK-13, K-09, İP-7.6 |
| Tarayıcı yaşam döngüsü API'leri (`beforeunload`, `useBlocker`, `visibilitychange`) | F2 E-08 + bu revizyon | DK-13, R-17, İP-6.1, İP-7.4 |
| Kalıcı PDF arşivi sorusu | F2 E-09 | §7.2 |
| ZIP'in yeni paket istemesi | F2 E-10 | §3.3, K-09, §7.2, R-14 |
| 14 rol bağımlı e2e senaryosu ve e2e altyapısı | F2 E-11 | §1.1, §3.4, İP-4.4 |
| Muhasebe dallarının 5 ek dosyası | F2 E-12 | §3.4, İP-4.3 |
| Uptime izleyici hesabı | F2 E-13 | §4.1, §4.5, §7.3 |
| Belge ve kural ayak izi | F2 E-14 | §1.1, §4.1, §4.2 m.7, K-18, R-21, §8.3 |
| "Memur" teriminin teyidi | F2 E-15 | §3.1, K-16, R-22, İP-0.5 |
| Geliştirici tohum ve ölçüm dosyaları (`.claude/araclar` Fable'da) | F2 E-16 | §4.3, §7.2, §8.3 |
| İki raporun çapraz bağımlılık notları (dekont altyapısı, KVKK işlevleri) | F2 E-17, Y-06 | §3.3, §9 #19, #24 |
| Aynı bilgisayarda farklı Windows hesabının ayrı veri görmesi | D R-35 (ham rapordan) | K-03, R-23 |
| Söküm öncesi son-gövde bağımlılık taraması yöntemi | F2 yöntemi | §3.5, §4.2 m.6, §8.3 |
| Olgu soruları listesi | F1 T53, T75, T77; F2 E-13, E-15 | §7.3 (yeni) |

### 10.3 Karar sorularına etkisi

- **Önerisi değişen tek karar: K-06** — (a) "pilot imzasız" → kalıcı için **(b)** sertifika; yeni **(d) Microsoft Store** seçeneği DK-14'e bağlı olarak (b)'nin yerine geçebilir; (a) yalnız Akıllı Uygulama Denetimi kapalı pilot bilgisayarda.
- **İçeriği değişen kararlar:** K-01 (3–5 gün; DK-13/14), K-03 (aynı Windows hesabı şartı; şifreleme K-17'ye taşındı), K-04 (yedek parolası ayrı ortamda; OneDrive notu), K-07 (R2 ayrıntısı; Mağaza'da soru kalkar), K-08 (ESU tarihi; S modu), K-09 (galeri klasöre; ilkeller DK-13), K-10 (Görüşme Notları yeni tablo; dekont altyapısı), K-11 (sınıf–öğretmen atamaları korunur), K-12 (anahtar saklama; yerel model önerilmez), K-13 (`drand-client`), K-15 (şifrelemenin hukuki yeterliliği).
- **Eklenen kararlar:** **K-16** ("memur" teyidi), **K-17** (özel nitelikli verinin şifrelenmesi), **K-18** (web dönemi belgeleri). Toplam karar 15 → **18**.
- **§7.2'ye eklenen varsayılanlar:** rolün iç değeri `owner`; rol kısıtı daraltılmaz; işlem kaydı ve `org.audit` dışa aktarmaları kalır; kalıcı PDF arşivi kalır; galeri klasöre kaydedilir; hız sınırlayıcı yeniden yazımla kalkar; tohum dosyaları Fable'da; `UnauthorizedState` akıbeti; VC++ çözümü.
- **Yeni §7.3:** karar olmayan 11 olgu sorusu (Windows baskısı/hesap türü, şifreleme, SAC/S modu, kurum yönetimi, kampüs, internet erişimi, tüzel kişilik, izleme hesabı, uzaktan erişim, canlı ölçümler).
- **Yanıt sırası:** K-16 → K-01, K-02, K-04, K-17, K-03, K-05 → diğerleri.

### 10.4 Yol haritasına etkisi

| Aşama | E | Bu belge | Ne eklendi |
|---|---|---|---|
| Y0 | 0–1 | 0–1 | İP-0.5 K-16 teyidi; §7.3 olgu bilgileri; yerel ayar ölçümü |
| Y1 | 2–3 | **3–4** | DK-13 (köprüler), DK-14 (Mağaza, koşullu); DK-1/2/3/6/7/8/9/10 genişledi; imza listesi, VC++/`libpq`, yerel ayar kararları |
| Y2 | 4–6 | 4–6 | 3 sessiz `effective_feature` dalı; tohum/ölçüm dosyaları |
| Y3 | 4–6 | **5–7** | İP-3.6 hız sınırlayıcı + 3 işlev; MFA satır içi kalıntı stratejisi; `use-organization.tsx` destek/askı dalları |
| Y4 | 6–10 | **7–11** | V-21/V-03; Görüşme Notları tablosu; sınıf–öğretmen ataması + yıl devri; İP-4.4 e2e (14 spec) |
| Y5 | 3–5 | **4–6** | Paralel rol çözücüler; İP-5.4 satır içi MFA yeniden yazımı; rol kısıtı daraltılmaz |
| Y6 | 4–6 | **5–7** | Köprüler, kapatma onayı, `app://` ayrıcalıkları, `server-host`, VC++/`libpq`, Roaming dışı veri, K-17 denetimi |
| Y7 | 5–8 | 5–8 | PDF A4, `drand-client`, köprünün son hâli |
| Y8 | 3–5 | **4–6** | İP-8.5 KVKK 2018/10 denetim listesi; imza (kırpma, tek imza) ya da Mağaza paketi; `v26` + `autoInstallOnAppQuit = false` |
| Y9 | 2–4 | 2–4 | — |
| Y10 | 2–3 | **3–4** | K-18 belgeler; uptime hesabı; sıralama karşılaştırması; sınıf–öğretmen eşlemesi |
| **Toplam** | **35–55** | **42–64** | |

Aşama sayısı (11) ve sırası değişmedi. Süreç kurallarına üç madde eklendi (§8.3): son-gövde bağımlılık taraması kabul ölçütü, `teknik-mimari.md`'nin her aşamada güncellenmesi, `.claude/araclar` dosyalarının Fable'da kalması.

### 10.5 DOĞRULANMALI listesinin durumu

- **Kapananlar:** PostgreSQL 17.11+ ikili kaynağı (T10); yan süreç imzası (T54 — imzasız); NSIS varsayılanları (T45); `r2.dev` (T37); S modu (T75); drand CORS (T101); PostgreSQL 19 saydam şifreleme (T93 — yok); `drand-client` şeması (T102); `will-download` (T86); Playwright `_electron` (T85, kısmen); `window.print()` sayısı (Ek-1 #28); Electron `beforeunload` davranışı (Ek-1 #31); Mağaza paketinde AppData'nın kaldırmada silinmesi (Ek-1 #50); KVKK 2018/10 içeriği (T95; Ek-1 #51); communication_logs uygunluğu (Y-04 — uygun değil).
- **Yeni açılanlar:** Visual C++ çalışma zamanı (T111); `libpq.dll` uyumu (T14); pgTAP uzantısı + koşucu (T20); Mağaza yolunun uygulanabilirliği (T64); Unix soketi (T16); üretim yerel ayarı (T27); ESU birincil doğrulaması (T74); CA'ların Türkiye kabulü (T60); Türkçe uyarı metinleri (T63); SAC'nin DLL'lere etkisi (T55); disk şifrelemesinin hukuki yeterliliği (K-15/K-17); "memur" anlamı (K-16); uptime hesabının varlığı (§7.3).

### 10.6 Bu revizyonda yeniden ölçülenler

Ek-1 #28–#51. Özet: F2'nin depo iddiaları (E-01, E-04, E-06, E-07, E-08, E-11, E-14, E-15, Y-02, Y-04, Y-05, Y-07, Y-08) ve F1'in sentezi en çok değiştiren dış iddiaları (T10, T29, T95, Electron belgeleri, MSIX davranışı) birebir tuttu. Sapma yalnız sayım yönteminden: `useOrganization` 120 (her geçiş) / 114 (çağrı kalıbı, C); yönlendirici kaynağını metin olarak okuyan bekçi testleri F2'de 10, bu ölçümde 11 dosya (kalıp farkı).

### 10.7 Kapsam dışı bulgular (düzeltilmedi; yalnız not)

- `announcements_delete` politikası yalnız `org.admin`'e izin verir; arayüzdeki öğretmen "kendi duyurusunu sil" düğmesi veritabanında reddedilir [F2 D-07] — öğretmen rolü kalkınca anlamsızlaşır.
- `hooks/use-organization.tsx` › `setActiveOrganization` hiçbir ekrandan çağrılmıyor (ölü kod) [F2 E-01].
- C raporundaki "pgcrypto `public`'te olmalı" ifadesi kodla çelişiyor (§9 #22); C raporu düzeltilmedi, bu sentezde not edildi.
- `packages/shared/src/turkish-search.ts` başlık yorumu kalıcı çözüm olarak `tr-TR-x-icu` sıralama kuralını "AÇIK KARAR" diye anıyor; yerel sürümde yerel ayar kararıyla (R-18) birlikte ele alınabilir.

---

## Ek-1 — Doğrulama örneklemi (koşulan salt-okunur komutlar)

Komutlar `E:/Proje/Kayıt` kökünde Git Bash ile koşuldu. #1–#27 önceki sentezde (E), #28–#51 bu revizyonda.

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
| **28** | `window.print()` gerçek çağrısı | `git grep -n "window\.print(" -- apps/web/src ':!*.test.*'` | 12 satır; 11'i yorum (`dialog.tsx`, `evrak-ozet.tsx`, `tebligat-modal.tsx`, `saglik-istatistik.tsx`, `saglik-tablosu.tsx`, `aday-karti.tsx`); tek gerçek çağrı `lib/print.ts` (`belgeAdiylaYazdir` içinde) → D'nin "12 yer"i yorumları sayıyor |
| **29** | Yazdır/indir ilkellerinin yayılımı | `git grep -l "belgeAdiylaYazdir(" -- apps/web/src ':!*.test.*' ':!apps/web/src/lib/print.ts' \| wc -l` · `git grep -l data-print-area … \| wc -l` · `git grep -l blobIndir …` | 13 · 20 · `lib/csv.ts`, `lib/excel.ts`, `lib/indir.ts` ✔ (F2 E-07) |
| **30** | Tarayıcı yaşam döngüsü API'leri | `git grep -nE "beforeunload\|visibilitychange\|useBlocker" -- apps/web/src ':!*.test.*'` | `beforeunload`: `features/settings/components/kaydedilmemis-uyari.tsx`, `features/data-export/use-okul-paketi.ts`; `useBlocker`: `kaydedilmemis-uyari.tsx` (+ kura sihirbazı yorumları); `visibilitychange`: `features/kura-public/components/sahne.tsx` ✔ (F2 E-08) |
| **31** | Electron'da `beforeunload` davranışı | `curl -sL https://raw.githubusercontent.com/electron/electron/main/docs/api/browser-window.md` ve `…/web-contents.md` | "Unlike usual browsers that a message box will be prompted to users, returning a non-void value will silently cancel the close"; `will-prevent-unload` olayı ile ele alınır → R-17 |
| **32** | Electron özel şemada depolama | `curl -sL …/electron/main/docs/api/protocol.md` | Standart olmayan şemada "(localStorage, cookies…) are disabled"; örnek `{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }` → İP-6.1 |
| **33** | Okul bağlam kancası | `git grep -l "useOrganization" -- apps/web/src \| wc -l` · `git grep -hE "\.eq\(['\"]organization_id['\"]" -- apps/web/src \| wc -l` (+ `-l`) · `git grep -n setActiveOrganization` · `git grep -n ACTIVE_ORG_KEY` | 120 · 168 satır / 41 dosya · `setActiveOrganization` yalnız kancanın içinde tanımlı, çağıran ekran yok · `ACTIVE_ORG_KEY = 'anaokulu.aktif-org-id'` ✔ (F2 E-01) |
| **34** | "Memur" kelimesi | `git grep -il "memur" -- .` | Kodda 0; yalnız 2 belge: `docs/audit/41-kura-mevzuat-arastirmasi.md` ve G99 tasarım belgesi ("memur ücret ve giderleri" gider kalemi) → rol değil ✔ (F2 E-15) |
| **35** | Belge ve "yetkisiz" ekran ayak izi | `git ls-files docs \| wc -l` · `git grep -l UnauthorizedState -- apps/web/src \| wc -l` | 409 · 65 ✔ (F2 E-14) |
| **36** | İlaç kayıtlarının istemcideki yeri | `git grep -l "medication_logs" -- apps/web/src ':!*.test.*'` | `features/medication/api.ts`, `features/teacher-portal/components/ilac-sekmesi.tsx`, `features/parent-portal/components/ilac-karti.tsx`, `features/data-export/paketler.ts`, `features/data-export/messages.ts` — Sağlık ekranında yok → V-21 TAŞI ✔ (F2 Y-02) |
| **37** | `communication_logs` şeması | `awk '/create table[^;]*communication_logs/,/\);/' supabase/migrations/20260806190000_iletisim_logu_sema.sql` | `log_type` (tebligat, hatirlatma, resmi_yazi; G46 ile kayit_belgesi), `action` (uretildi, kopyalandi, yazdirildi), `title`/`target_summary` ≤ 200, `recipient_count`; çocuk bağı, kanal, not, takip tarihi yok ✔ (F2 Y-04) |
| **38** | EF PDF yazı tipi boyutu | `wc -c supabase/functions/_shared/inter-base64.ts` | 45.733 bayt ✔ (F2 Y-05) |
| **39** | Hız sınırlayıcıya bağlı işlevler | `grep -l rate_limit_hit supabase/migrations/*.sql` + üç dosyada `create or replace function` / `rate_limit_hit` satırları | 6 migration'da geçer; 3'ünde yalnız yorum (`g26_haklar_export`, `g41_public_rpc`, `g57_purge_queue_rpc`); gerçek çağrılar `20260918110000_g69_veri_disa_aktarma.sql` ve `20260919100000_g69_f_kapanis.sql` içinde `'export:'`, `'export-pii:'`, `'export-staff:'` anahtarlarıyla, eşik `> 20` (saatlik) ✔ (F2 Y-07) |
| **40** | Dışa aktarmada sabit `'owner'` | `grep -nE "is distinct from 'owner'" …g69_veri_disa_aktarma.sql …g69_f_kapanis.sql` | `log_organization_export` ve `export_organization_pii`: `if public.current_role(v_org) is distinct from 'owner' then` ✔ (F2 E-04) |
| **41** | Üyelik rolü kısıtı | `grep -nE "role in \('owner'" supabase/migrations/*.sql` | `20260803100000_saglamlastirma.sql`: `check (role in ('owner','admin','teacher','parent'))` (metin + CHECK; `accounting` sonradan) → enum benzeri; CLAUDE.md enum kuralı |
| **42** | pgcrypto şeması | `grep -hiE "create extension" supabase/migrations/*.sql \| sort \| uniq -c` · `grep -hoE "(extensions\.)?(digest\|gen_random_bytes)\(" … \| sort \| uniq -c` · `search_path` dökümü · `sed -n` `20260823120000_g27_search_path.sql` | `create extension if not exists pgcrypto;` (şemasız, `20260803110000_kura_sema.sql`); `digest(` 36 / `gen_random_bytes(` 21 çıplak çağrı; 27 işlev tanımı `search_path = public, extensions`; G27 gerekçesi: pgcrypto Supabase varsayılanıyla `extensions` şemasında, `public`'te değil → C §2.10 düzeltildi |
| **43** | Supabase yönetim rolleri | `grep -nE "supabase_(auth_)?admin" supabase/migrations/*.sql` (yorum dışı) | Yalnız 3 işlevde dize sabiti: `current_user not in ('postgres','service_role','supabase_admin','supabase_auth_admin')` (`20260727214711_platform.sql`, `20260901120000_g43_bayrak_oturum.sql`, `20260924170000_g91_platform_mfa_zorlamasi.sql`) → rol nesnesi gerekmez |
| **44** | Sıralama ve yerel ayar izleri | `grep -hoiE "collate *\"?[a-zA-Z0-9_.-]+\"?" supabase/migrations/*.sql` · `git grep -lE "\.order\(" -- apps/web/src ':!*.test.*' \| wc -l` · `git grep -lE "localeCompare\(\|Intl\.Collator" … \| wc -l` · `grep -hoiE "order by [a-z_.]*(first_name\|last_name\|name)…"` · `sed -n 1,30p packages/shared/src/turkish-search.ts` | 1 `collate "C"` · 37 · 13 · `order by c.first_name` 7, `ch.last_name` 6, `c.name` 6… · yorum: üretim "tr_TR OLMAYAN" yerel ayarda, `ilike` yalnız ASCII katlıyor → R-18 |
| **45** | Rol bağımlı e2e senaryoları | `grep -l teacher apps/web/e2e/*.spec.ts \| wc -l` (aynısı `parent`, `accounting`, birleşik) | 7 · 9 · 1 · benzersiz 14 ✔ (F2 E-11) |
| **46** | `class_teachers` istemci tüketicileri | `git grep -l "class_teachers" -- apps/web/src ':!*.test.*' \| wc -l` | 10 ✔ (F2 E-06) |
| **47** | Yönlendirici testleri | `ls apps/web/tests/routes \| wc -l` · `grep -rl createAppRouter apps/web/tests \| wc -l` · `grep -rl "routes/router" apps/web/tests \| wc -l` | 126 · 0 · 11 (yönlendirici kaynağını metin olarak okuyan bekçiler) ✔ (F2 Y-08; F2 10 diyor — kalıp farkı) |
| **48** | theseus PostgreSQL 17.11.1 | `git ls-remote --tags https://github.com/theseus-rs/postgresql-binaries.git` | `17.10.0`, `17.10.1`, `17.11.0`, `17.11.1` etiketleri var ✔ (F1 T10) |
| **49** | electron-builder hatları | `npm view electron-builder dist-tags --json` · `npm view electron-updater dist-tags --json` | `latest` 26.18.0, `v26` 26.18.1, `next` 27.0.0-alpha.14 · `latest` 6.8.11, `v26` 6.8.12, `next` 7.0.0-alpha.13 ✔ (F1 T29) |
| **50** | Mağaza paketinde AppData | `curl -sL https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-behind-the-scenes` | AppData'da yeni dosyalar paket-özel konuma yönlendirilir; kaldırmada "any redirected writes to AppData or the registry … are removed" → R-20, DK-14 |
| **51** | KVKK 2018/10 resmî metni | `curl -sL https://www.kvkk.gov.tr/Icerik/4110/2018-10` | "a) Verilerin kriptografik yöntemler kullanılarak muhafaza edilmesi, b) Kriptografik anahtarların güvenli ve farklı ortamlarda tutulması, c) … tüm hareketlerin işlem kayıtlarının güvenli olarak loglanması, e) Verilere uzaktan erişim gerekiyorsa en az iki kademeli kimlik doğrulama"; taşınabilir bellekte "kriptografik yöntemlerle şifrelenmesi ve kriptografik anahtarın farklı ortamda tutulması" ✔ (F1 T95) → R-04, K-17 |

Salt-okunurluk: revizyon boyunca depoda yalnız okuma komutları koşuldu; başta ve sonda `git --no-optional-locks status --porcelain` boş, HEAD `d6b4f2c3`. İndirilen belgeler (Electron belgeleri, Microsoft MSIX sayfası, KVKK kararı) depo dışındaki çalışma klasöründe. Yerel `main` referansı uzak depodan güncellenmemiş olabilir (DOĞRULANMALI); bu yüzden `dev`–`main` farkı sayıyla anılmadı.

*— Sentez (son hâl) sonu. —*
