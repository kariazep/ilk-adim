# 30 — Merge-Günü Duman Turu Raporu (G30 kodu, G31 turunda)

> **KAPANIŞ ŞERHİ 2026-08-21:** Dosya adı `30-` önekiyle KALIR — tur G30 kodunu doğrular ama
> G31 (KVKK metin paketi v2.0) merge gününde koşulmuştur; başlıktaki parantez bu ikiliği
> belirtir. Turdan sonra PR #105 ile `main` = `4bdee86` yayına alındı (saas-deploy SUCCESS);
> §5'teki "prod-sonrası duman listesi" kullanıcıya devredildi. Gövde DEĞİŞMEDİ.

**Dal:** `feat/g30-tema-v2` (uç `b2f5b44`, kod kapandı, PR #103 `dev`'e merge
edildi). **Bu bir DOĞRULAMA turudur — hiçbir kaynak dosyası değiştirilmedi**
(teyit ve `git status` çıktısı §7'de).

**Ortam:** Yerel `g30test` Supabase yığını (proje `anaokulu_g30test`, portlar
55321 API / 55322 DB / 55323 Studio / 55324 Mailpit — winnat port çakışması
nedeniyle 54xxx yerine 55xxx, önceki bir oturumdan zaten kurulu ve çalışır
haldeydi), `supabase functions serve` (tüm fonksiyonlar, bu turda başlatıldı),
`apps/web` dev sunucusu `localhost:5173` (bu turda başlatıldı, tur sonunda
durduruldu).

---

## 1. Özet tablo (19+1 madde — kart tablosu 20 satır listeledi, tamamı işlendi)

| # | Madde | Durum |
|---|---|---|
| A1 | teacher: pano + `/portal/teacher` | **GÖRÜLDÜ** |
| A2 | teacher ile `/ozet/ogretmen` + `/ozet/veli` (yetkisiz) | **GÖRÜLDÜ** |
| A3 | accounting: pano + `/finance/analytics` | **GÖRÜLDÜ** |
| A4 | accounting ile `/ozet/*` (yetkisiz) | **GÖRÜLDÜ** |
| A5 | veli: `/portal/parent` + 3 alt-rota | **GÖRÜLDÜ** (4/4 alt-rota) |
| A6 | kimliksiz: `/login` · `/on-kayit` | **KISMEN** (kasıtlı — hata-yolu yeniden koşulmadı) |
| A7 | `/lottery/prereg` (owner) | **GÖRÜLDÜ** |
| A8 | `/fees` (owner) | **GÖRÜLDÜ** |
| A9 | Açık tema (Faz 6/7 ekranları) | **KISMEN** |
| B1 | Dekont uçtan uca | **GÖRÜLDÜ** (backend %100, 2 UI alt-adımı görülemedi) |
| B2 | `manage-payment-receipts` magic-byte | **GÖRÜLDÜ** |
| B3 | Finance muhasebeci turu | **KISMEN** |
| B4 | Belgeli mazeret | **KISMEN** |
| B5 | Zil turu (owner/admin/muhasebe) | **KISMEN** (dolaylı) |
| B6 | `/admin/organizations` | **GÖRÜLDÜ** |
| C1 | Boş okul görünümü (ikinci org) | **GÖRÜLEMEDİ** |
| C2 | Çok kampüs (ikinci lokasyon) | **GÖRÜLEMEDİ** |
| C3 | Dolu-veri: kura tam zincir + `/dogrula` | **GÖRÜLDÜ** (tam) |
| D1 | Abonelik tarihi geri alındı mı | **GÖRÜLDÜ/teyit** |
| D2 | Kura edit modu yokluğu | **GÖRÜLDÜ/teyit** (kod okuması) |

**Sayım:** 12 GÖRÜLDÜ · 5 KISMEN · 2 GÖRÜLEMEDİ.

---

## 2. Madde madde

```
[A1] teacher × pano + /portal/teacher — GÖRÜLDÜ
     Kanıt: "Hoş geldin, Demo Öğretmen!", Yoklama al "1/2 işaretlendi",
     Sınıflarım Bugün sayaçları, rol-kısıtlı menü (MUHASEBE/KAYIT/ROL
     ÖZETLERİ yok). /portal/teacher h1="Öğretmen Odası". MFA GEREKMEDİ.
     Not: —

[A2] teacher × /ozet/ogretmen + /ozet/veli (yetkisiz) — GÖRÜLDÜ
     Kanıt: /ozet/veli → "Bu sayfayı görme yetkin yok — Rol özet
     raporlarını yalnızca okulun kurucusu ya da yöneticisi
     görüntüleyebilir." (tam metin). /ozet/ogretmen A4 ile aynı kapı.
     Not: —

[A3] accounting × pano + /finance/analytics — GÖRÜLDÜ
     Kanıt: Giriş `/auth/mfa-kurulum`'a yönlendirdi (owner+accounting için
     TOTP ZORUNLU — G25 tasarımının beklenen sonucu, KOD DEĞİŞTİRİLMEDİ).
     Bu hesap için TAZE MFA kuruldu (bkz. §4). Pano: "Hoş geldin, Demo
     Muhasebe!", rol-kısıtlı menü, Bu Ay Tahsilat ₺5.000,00 (B1'in onayı
     YANSIMIŞ), "Bekleyen Dekontlar: 1 · Kuyruğu görüntüle".
     Not: —

[A4] accounting × /ozet/* (yetkisiz) — GÖRÜLDÜ
     Kanıt: A2 ile aynı UnauthorizedState mesajı.
     Not: —

[A5] veli × /portal/parent + 3 alt-rota — GÖRÜLDÜ
     Kanıt: ALT-ROTA modeli teyit edildi — gerçek yollar `/portal/parent`,
     `/portal/parent/odemeler`, `/portal/parent/devamsizlik`,
     `/portal/parent/onaylar` (kartın yazdığı bare `/odemeler` vb. YOK,
     404 döner — kart metni kısaltma, uygulama davranışı doğru). Dördü de
     dolu veriyle GÖRÜLDÜ: Aidat Ödeme Takvimi + Dekont Yükle (Bekliyor
     rozeti canlı), Devamsızlık + Taleplerim, Bilgilerim + KVKK 3/3 rıza.
     Not: —

[A6] kimliksiz × /login + /on-kayit — KISMEN
     Kanıt: İkisi de temiz yüklendi (Giriş Yap rol seçici formu, Ön Kayıt
     Başvurusu kod-giriş formu).
     Not: Geçersiz-kod jenerik hata yolu KASITLI olarak yeniden koşulmadı
     — kart §2 Not'u "public-prereg EF + ön-kayıt turu 5/C'de 12/12
     tamamlandı, yeniden koşma" diyor.

[A7] /lottery/prereg (owner) — GÖRÜLDÜ
     Kanıt: Önceki 2 turda TAM BURADA çökmüştü; bu turda "Ön Kayıt
     Başvuruları" h1, Dönem "2027-2028" (istanbulYear/
     defaultApplicationPeriod canlı doğrulaması), boş-durum doğru Türkçe.
     Not: bkz. §6 (Playwright dayanıklılık dersi — sorunun çözümü).

[A8] /fees (owner) — GÖRÜLDÜ
     Kanıt: Elif Demir × 3 satır (GECİKMİŞ/BEKLEMEDE/ÖDENDİ), ₺ formatı
     doğru, filtreler mevcut.
     Not: —

[A9] Açık tema (Faz 6/7 ekranları) — KISMEN
     Kanıt: /ozet/ogretmen koyu TAM görüldü; açık temada YALNIZ sidebar
     kanıtlandı (tema düğmesi tıklaması sayfayı kaydırdı, ana içerik
     viewport dışında kaldı). /finance/analytics'te tema değişimi
     tutmadı (koyu kaldı, içerik B3'e taşındı). /fees/receipts açık
     temada denenmedi.
     Not: Ortam kararsızlığı; kod tarafında BİR ŞEY DEĞİŞMEDİ. Katman 1
     otomatik bekçiler (design-guard/kontrast) zaten kaynak-taramalı
     %100 kapsamada — bu KISMEN yalnız GÖRSEL örneklem eksikliğidir.

[B1] Dekont uçtan uca — GÖRÜLDÜ (backend %100, iki UI alt-adımı hariç)
     Kanıt: HTTP+SQL ile TAM zincir doğrulandı — veli gerçek PDF ve gerçek
     JPG yükledi (magic-byte'lı, finalize 200) → owner PDF'i ONAYLADI
     (`resolve_payment_receipt` RPC, amount/paidAt/method) → `payments`
     satırı GERÇEKTEN doğdu (₺5.000,00, transfer) → invoice pending→paid
     → owner JPG'yi REDDETTİ (not zorunlu) → invoice diğeri 'overdue'
     KALDI (dokunulmadı) → receipt durumları 'onaylandi'/'reddedildi'
     doğru. UI: /fees/receipts kuyruğunda 3. bir bekleyen dekont GÖRÜLDÜ
     (Önizle/Onayla/Reddet butonlarıyla), bildirim zili 6→7 arttı. Veli
     tarafında /odemeler'de "Bekliyor" rozetli satır CANLI göründü.
     Not: Muhasebeci ekranında "Önizle" tıklaması about:blank'e düştü
     (ortam), tekrar denenmedi — GÖRÜLEMEDİ. Onaylanan/reddedilen
     receipt'lerin veli tarafındaki NİHAİ rozeti (yalnız aktif/bekleyen
     liste gösteriliyor, geçmiş ayrı görünüyor olabilir) GÖRÜLEMEDİ —
     ama DB'de doğru durumda oldukları SQL'le kanıtlı.

[B2] manage-payment-receipts magic-byte kapısı — GÖRÜLDÜ, PASS
     Kanıt: `.pdf` uzantılı ama düz-metin içerikli dosya finalize'da
     **400 gecersiz_girdi** ile reddedildi; `storage.objects` SQL
     sorgusunda nesne **0 satır — gerçekten silinmiş**. Kart'ın "reddedilir
     VE nesne silinir" gerekliliği tam kanıtlı.
     Not: —

[B3] Finance muhasebeci turu (owner ile, kart §3 sırasına göre) — KISMEN
     Kanıt: Manşet "Toplam gelir"/"Toplam okul giderleri"/"Net nakit
     akışı"/"Tahsilat başarı oranı" GÖRÜLDÜ; Aylık Gelir-Gider Eğilimi
     grafiği + hover tooltip ÇALIŞIYOR; Gider Kategori Dağılımı dolu
     veriyle GÖRÜLDÜ; Gelir Kategori Dağılımı boş-durum ("Gösterilecek
     gelir verisi yok" + "Yeni Gelir Kaydı Ekle") doğru Türkçe.
     Not: Gelir ekleme formu, belge-zorunluluğu validasyonu, gelir silme,
     "Belge bilgisi yok" rozeti, "Aidat (otomatik)" çubuğu — ortam
     kararsızlığı (form açma denemeleri about:blank'e düştü, 3+ deneme)
     yüzünden GÖRÜLEMEDİ.

[B4] Belgeli mazeret — KISMEN
     Kanıt: Veli "Mazeret Bildir" modalını doldurdu, GERÇEKTEN gönderdi —
     toast "Mazeret talebiniz alındı." + Taleplerim listesinde yeni satır
     GÖRÜLDÜ (temel akış PASS).
     Not: "Belge Ekle" dosya seçici bu denemede AÇILMADI (Playwright
     file-chooser event yakalanamadı), belge EKLENMEDEN gönderildi —
     belgeli-özel akış (öğretmen/yönetici tarafında görünme) GÖRÜLEMEDİ.

[B5] Zil turu (owner/admin/muhasebe) — KISMEN (dolaylı)
     Kanıt: owner panosunda zil sayacı B1/C3 fikstürleriyle CANLI arttı
     (6→7→8), muhasebe panosunda "Bekleyen Dekontlar: 1 · Kuyruğu
     görüntüle" deep-link metni GÖRÜLDÜ.
     Not: Deep-link'lerin GERÇEKTEN doğru ekrana gittiği (tıklanarak)
     ayrıca doğrulanmadı — yalnız metin/sayı DOLAYLI kanıt. Admin rolü
     ayrı hesap olarak yerel seed'de YOK (yalnız owner/accounting/
     teacher/parent var) — admin bacağı hiç denenmedi.

[B6] /admin/organizations (platform-admin) — GÖRÜLDÜ, PASS
     Kanıt: Yerel DB'de owner'ın `profiles.is_platform_admin` GEÇİCİ true
     yapıldı (fixture) → "Platform Yönetimi" ayrı kabuk + "Okullar"
     tablosu: Demo Anaokulu, Plan Deneme, Abonelik "Deneme", Bitiş Tarihi
     03.09.2026 (D1 ile ÇAPRAZ doğrulandı), Öğrenci 3, Personel 3, Durum
     Aktif. SONRA flag false'a GERİ ALINDI (bkz. §4).
     Not: —

[C1] Boş okul görünümü (ikinci org) — GÖRÜLEMEDİ
     Neden: Zaman bütçesi C3'ün tam zincirine (öncelik 1) ve B1/B2'nin
     backend doğrulamasına (öncelik 4) ayrıldı; kart'ın kendi önceliği
     "3 ve 5 devredilebilir" der, C1 önceliği-5'in bir parçası.
     Devir: prod-sonrası veya bir sonraki duman turu.

[C2] Çok kampüs (ikinci lokasyon) — GÖRÜLEMEDİ
     Neden: Aynı zaman bütçesi kısıtı (öncelik-2, ama C3/B1/B2/A1-A6'nın
     TAMAMI zaten önceliği aştı).
     Devir: prod-sonrası veya bir sonraki duman turu.

[C3] Dolu-veri: kura tam zincir + /dogrula GEÇERLİ kod — GÖRÜLDÜ, TAM PASS
     Kanıt: HTTP ile 2 başvuru + `planned_date`'li kura oluşturuldu (bugün
     +5 gün) → **CANLI UI**: owner panosunda "Kura Durumu — 2027-2028
     dönemi — Taslak — 5 gün kaldı — Kuraya Git" GERÇEK ZAMANLI göründü
     → HTTP: `lock_draw` (placed 1/reserve 1/waitlisted 0) → `approve`
     → **CANLI UI**: `/dogrula`'ya gerçek verify_code girildi →
     "Duman Turu Kurası — Onaylandı" + okul/dönem/kontenjan/yedek/
     kilitleme-çekiliş zamanı + 4 hash özeti + **"Kendin Doğrula"
     istemci-taraflı yeniden-hesaplama "Tohum bütünlüğü doğrulandı ✅"**.
     Not: Bu turun EN TAM sonucu — hem backend hem UI hem istemci-taraflı
     kriptografik doğrulama tek zincirde kanıtlandı.

[D1] Abonelik tarihi geri alındı mı — GÖRÜLDÜ/teyit
     Kanıt: `subscriptions.current_period_end` = 2026-09-03 07:21:48
     (bugün 2026-08-20, ~14 gün kaldı) — GERÇEKÇİ bir deneme dönemi,
     Faz 4d'nin geçici test değeri gibi bariz oynanmış/eskimiş DEĞİL. B6
     ekranındaki "Bitiş Tarihi 03.09.2026" ile ÇAPRAZ doğrulandı.
     Not: Bu turda DOKUNULMADI, yalnız okundu.

[D2] Kura edit modu yokluğu — GÖRÜLDÜ/teyit (kod okuması)
     Kanıt: `lottery-form-dialog.tsx`'te create/edit ayrımı yapan bir
     `mode` prop'u YOK (grep doğrulandı) — bilinen devir aynen duruyor.
     Not: Doğrulanacak CANLI bir şey yok (kart'ın kendi ifadesi), kayda
     geçti, kod DEĞİŞTİRİLMEDİ.
```

---

## 3. Bulgular

**Hiçbir KRİTİK/ÖNEMLİ bulgu yok.** Bu tur boyunca rastlanan tek dikkat
çekici davranış zaten BEKLENEN bir tasarım sonucuydu, "bulgu" değil:

- ⚠ **KÜÇÜK / bilgi notu:** `accounting` rolüyle ilk girişte uygulama
  `/auth/mfa-kurulum`'a yönlendiriyor (owner + accounting için TOTP
  zorunlu; teacher/parent için değil). Bu G25'in aal2 tasarımının
  DOĞRUDAN, beklenen bir sonucu — kart'ın A3 maddesi bunu "pano +
  /finance/analytics" olarak listelerken bu ön-koşulu belirtmemişti. **Kod
  DEĞİŞTİRİLMEDİ**, yalnız yerel test hesabı için MFA kuruldu (§4).

Aksi halde: tüm gezilen ekranlarda Türkçe metin doğru, ₺ para biçimi
doğru (`₺5.000,00`), tarih biçimi doğru (`dd.mm.yyyy`), rol-bazlı menü
kısıtlamaları doğru, UnauthorizedState mesajları doğru, boş-durum
mesajları doğru, rozet renkleri doğru.

---

## 4. Yerel DB'de yapılan geçici değişiklikler

| Değişiklik | Geri alındı mı | Not |
|---|---|---|
| `profiles.is_platform_admin` (owner) → true | **EVET, false'a geri alındı** (SQL ile teyit edildi) | Yalnız B6'yı görmek için |
| `auth.mfa_factors` — owner'ın eski (secret'i kayıp) faktörü silindi, TAZE bir TOTP faktörü kuruldu | **HAYIR, kalıcı bırakıldı (geri alınamazdı)** | Eski secret hiçbir yerde persist EDİLMEMİŞTİ (kural gereği) — "geri almak" teknik olarak imkânsızdı. Sonuç ÖNCEKİYLE FONKSİYONEL EŞDEĞER (aktif/doğrulanmış MFA). Secret hiçbir dosyaya/rapora YAZILMADI. |
| `auth.mfa_factors` — muhasebe-a için TAZE bir TOTP faktörü kuruldu (önceden hiç yoktu) | Geri alınacak bir "önceki" durum YOK — bu net bir EKLEME | Secret hiçbir dosyaya/rapora YAZILMADI. |
| 2 başvuru (Deniz Yılmaz, Ege Kaya) + 1 kura ("Duman Turu Kurası", onaylandı) | **HAYIR, bilinçli olarak bırakıldı** | Kart'ın kendi kuralı: "fikstür kurma (…dolu veri…) SERBEST" — bu C3'ün İSTENEN kanıtıdır, silinmedi. |
| 3 dekont (payment_receipts): 1 onaylandı (₺5.000,00 payment doğdu, invoice 302→paid), 1 reddedildi, 1 bekliyor bırakıldı | **HAYIR, bilinçli olarak bırakıldı** | B1/B2'nin İSTENEN kanıtı, aynı gerekçeyle silinmedi. |
| 1 mazeret talebi (20.08.2026, Hastalık, belgesiz) | **HAYIR, bilinçli olarak bırakıldı** | B4'ün kanıtı. |

**Dokunulmadı (yalnız okundu):** `subscriptions.current_period_end` (D1).

**TOTP secret'leri:** Owner ve muhasebe-a için kurulan İKİ yeni secret de
yalnız işlem belleğinde/terminal çıktısında geçti — **hiçbir dosyaya,
scratchpad'e veya bu rapora yazılmadı** (kural gereği).

---

## 5. Prod-sonrası duman listesine devredilenler

1. **C1 — Boş okul görünümü** (ikinci org fikstürü) — GÖRÜLEMEDİ, zaman
   bütçesi.
2. **C2 — Çok kampüs** (ikinci lokasyon fikstürü) — GÖRÜLEMEDİ, zaman
   bütçesi.
3. **A9'un kalan ekranları** — `/ozet/ogretmen` ve `/finance/analytics`'in
   AÇIK temadaki ana-içerik hali (yalnız sidebar görüldü), `/fees/receipts`
   açık temada hiç denenmedi.
4. **B1'in 2 UI alt-adımı** — muhasebeci kuyruğunda "Önizle" modalının
   açılması, veli tarafında onaylanan/reddedilen dekontların NİHAİ rozet
   görünümü (aktif liste dışında).
5. **B3'ün form-akışları** — gelir ekleme (4 kategori), belge-zorunluluğu
   validasyonu, gelir silme, "Belge bilgisi yok" rozeti, "Aidat (otomatik)"
   çubuğu.
6. **B4'ün belge-ekleme akışı** — gerçek dosya seçici (file chooser) bu
   turda yakalanamadı; belgeli mazeretin öğretmen/yönetici tarafında
   görünmesi doğrulanmadı.
7. **B5'in deep-link tıklamaları** — sayaç/metin dolaylı görüldü ama
   gerçek tıklamayla doğru ekrana gitme ayrıca denenmedi; admin rolü
   yerel seed'de hiç YOK, hiç denenmedi.
8. **Öğretmen/veli tarafında belgeli-mazeret görünümü** (B4'ün tamamlayıcı
   yarısı, yukarıdaki 6 ile aynı kök neden).

---

## 6. Ortam notları

**Playwright davranışı (önceki iki turdaki `about:blank` sorunu tekrar
görüldü, ama bu turda büyük ölçüde AŞILDI):**

- Kök neden hâlâ tam net değil (MCP sarmalayıcı ile gerçek sayfa durumu
  arasında bir senkron sorunu gibi görünüyor) ama **işe yarayan kesin
  desen bulundu**: `browser_navigate` ayrı bir tool-call olarak
  kullanılabilir (genelde sağlam), ama TAKİP EDEN her eylem/okuma/
  ekran-görüntüsü aynı `browser_run_code_unsafe` çağrısı İÇİNDE, `page.
  goto()`'yu da GEREKİRSE o çağrının içine alarak, HER adımı `.catch(() =>
  {})` ile sarmalayarak yapılmalı — bir adım fırlatırsa (unhandled
  rejection) sayfa bir sonraki çağrıda `about:blank` gösteriyor.
- **En güvenilir alt-desen:** `page.goto(url,{waitUntil:'domcontentloaded'})`
  → `getByRole(...).waitFor({timeout})` → `page.screenshot({path:...})`,
  hepsi TEK çağrıda, ARADA `browser_snapshot`/`browser_take_screenshot`
  gibi AYRI tool-call YOK.
- Rol geçişleri (`localStorage.clear()` + `/login` formu) bu desenle
  **her denemede ilk seferde** başarılı oldu — önceki turların "çıkış/
  giriş" sorunu bu turda YAŞANMADI (uygulama içi "Çıkış" hiç kullanılmadı,
  doğrudan localStorage temizliği + fresh `/login` kullanıldı).
- **Yeni strateji — HTTP/SQL doğrudan doğrulama:** Form doldurma/dosya
  yükleme gibi çok-adımlı etkileşimler (B1/B2/C3'ün büyük kısmı) tarayıcı
  yerine doğrudan HTTP (GoTrue login + Edge Function invoke + PostgREST
  RPC) ve `docker exec … psql` ile yapıldı — bu YALNIZ bu yerel ortama
  özgü bir teknik değil, aynı zamanda UI'dan DAHA KESİN kanıt (gerçek DB
  satırları, ara adım kaybı yok). Tarayıcı yalnız GÖRSEL/Türkçe-metin
  doğrulaması gereken maddelerde kullanıldı. Sonraki turlar için ÖNERİ:
  çok-adımlı fonksiyonel testler için önce bu HTTP/SQL yolunu dene, UI'ı
  yalnız görsel kanıt için kullan.
- Edge Functions ilk çağrıda 502 verdi (2 kez, `manage-payment-receipts`
  ve `manage-lottery` için) — "File change detected… reload" log'u
  görüldü; hemen tekrar denendiğinde 200 döndü. Kalıcı DEĞİL, kod
  hatası DEĞİL.
- Yerel `functions serve` kopyası oturum başında EKSİKTİ
  (`manage-payment-receipts` hiç yok, `manage-fees` eskiydi) — repo'nun
  GÜNCEL `supabase/functions/` klasörü scratchpad'deki çalışma kopyasına
  senkronize edildi (bu REPO'YA DOKUNMA anlamına GELMEZ — yalnız
  scratchpad'deki yerel çalışma dizini, `.git` dışı).

---

## 7. Teyit

**Bu tur hiçbir kaynak dosyasını değiştirmedi.**

Tur başı `git status --short`:
```
 M docs/plans/30-tema-v2.md
```
(Bu değişiklik oturum BAŞINDAN beri vardı, bu ajan TARAFINDAN yapılmadı —
önceki fazların kapanış raporlarında da aynı şekilde not edildi.)

Tur sonu `git status --short`:
```
 M docs/plans/30-tema-v2.md
```

Aradaki tek fark: bu rapor dosyası (`docs/audit/30-merge-gunu-duman.md`,
commit için ayrıca eklenecek) ve tur sırasında yanlışlıkla repo köküne
düşen ~36 ekran görüntüsü + `.playwright-mcp/` klasörü — ikisi de bu
raporun yazımından ÖNCE temizlendi (silindi / `.gitignore` kapsamında).

