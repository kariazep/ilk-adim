# 28 · G28 Adım 5 — Durum ekranları planı (ONAYLI, yeniden çerçeveli)

**Tarih:** 2026-08-18 · **Dal:** `feat/g28-tasarim-uygulama` (Adım 4 üstüne, uç `ad8963c`)
**Kullanıcı kararları (2026-08-18):**
1. Adım 5 klasik "durum ekranları yaz" DEĞİL — **"denetle + auth dalını kapsama al"** çerçevesi
   (Opus önerisi; klasik kapsam Adım 3-4'te büyük ölçüde tükendi).
2. Plan A-F ONAYLI. **C kapsamı DAR**: yalnız metni eylem vaat eden yönetici yüzeylerine düğme +
   hata-dili düzeltmeleri + veli kartlarına yalnız açıklama; kalan boş-durum noktaları G29 adayı.

**Keşif temeli (2026-08-18):** hata metinleri %100 merkezî (41 map*Error, üründe 0 gömülü metin);
"Tekrar dene" kalıbı 143/147 noktada; asıl borçlar auth dalı + eylem-vaat-eden boş durumlar.

## A · Auth başlık sözleşmesi
6 dal sayfa `<h1>`siz: `verify-email` · `no-organization` · `subscription-expired` (G10 §1 bulgusu)
+ `forgot-password` başarı dalı + `reset-password` geçersiz dalı + `invite` 3 geçersiz dalı.
`not-found` sr-only h1 kalıbı ile çelişki var — TEK kural seçilir. Mekanizma (EmptyState'e başlık
seviyesi opsiyonu / AuthLayout başlık yuvası / sr-only standardı) OPUS kararı; Adım 3'ün h1 kapısı
(kabuk) bozulmaz, auth dalına da benzer kapı değerlendirilir.

## B · Auth 4-durum tamamlama
- `verify-email` derin-link/yenileme: action `undefined` kalıyor → fallback eylem ("Girişe dön").
- `invite` 3 geçersiz dalına eylem (Girişe dön / benzeri).
- `login`/`register` "yükleniyor durumu yok" → §10.3'e YAZILI istisna (form ekranı; davranış eklenmez).
- **verify-email test dosyası** (tek testsiz auth rotası).
- Auth'taki 32px `size="sm"` düğmeler 44px (login geri, dogrulama kurtarma/çıkış, mfa-kurulum çıkış;
  form-içi istisna kuralı geçerli).

## C · Boş-durum eylem borcu (DAR)
- Metni "…ekleyerek başla" deyip düğme vermeyenler (~6): fees/index "fatura üret" ·
  settings/members "davet et" · personel-listesi · gider-listesi(+grafikler) · documents/health
  "Öğrenci Ekle" bağlantısı — mevcut eylemlerin görünür hâli, YENİ işlev değil.
- Hata-dili düzeltmesi: `medication` "Öğrenci Bulunamadı" → boş-durum dili (+ benzerleri Opus tarar).
- Veli/öğretmen eylemsiz boş kartları: YALNIZ kısa açıklama eklenebilir; düğme ZORLANMAZ
  (veli aktör değil). Kalan 14+25 nokta G29 adayı olarak rapora.

## D · Hata kalıbı tekilleştirme (4 nokta)
`sablon-kutuphanesi` inline · `yazi-onizleme-dialog` inline+tekrar-yok · `bugun-izinli-karti`
prop'a indirgeme · `vasi-belge-adimi-dialog` SESSİZ hata — EmptyState kalıbına ya da §10.3'e
belgeli ikinci kalıp olarak bağlanır (dialog-içi dar alan gerçeği Opus değerlendirir).

## E · Showcase 4-durum sergisi
- DataTable üçlüsüne eksik "hata" durumu + tek bileşenin 4 durumu YAN YANA vitrini (§9.6:2869
  maddesi gerçekten karşılanır).
- Üç gerçek-yerleşimli iskelet (FaturalarIskeleti/DashboardIskeleti/veli inline) birbirinin
  kopyası — ortak kalıba çıkarma + sergileme kararı OPUS'ta (bundle: hepsi lazy).

## F · Doküman bakımı
`docs/audit/10-tasarim-denetimi.md:34` istisna listesi: ölü `yakinda.tsx` çıkar; kodda yazılı
gerçek istisnalar girer (`dogrula` herkese-açık · `auth/dogrulama` · `mfa-kurulum` rol-boyutsuz).
teknik-mimari §10.3'e B'nin yazılı istisnası.

## Kalite kapıları
- Her tur: build + lint + vitest (taban 194/3546) + check:bundle (taban 218.46; DUR +1.00 —
  auth rotaları entry'de mi kontrol: LoginPage EAGER! login değişiklikleri entry'ye girer, ölçüm şart)
- Yeni görünür metinler messages'tan; design-guard yeşil
- Kapanışta showcase görüntüleri (4-durum vitrini) kullanıcıya

## Yapma
- Davranış/veri/sorgu değişikliği YOK (B'deki fallback eylemler mevcut rotalara Link'tir).
- login.tsx G14 dokunulmazlığı: Opus değerlendirir — sm→md sınıf değişimi dokunulmazlığı ihlal
  ediyorsa login istisna bırakılır, rapora yazılır.
- G29'a devredilenler plana eklenmez; kapanış raporunda listelenir.

## Kapanış
Adım 5 bitince: **G28 seri kapanış raporu** `docs/audit/28-tasarim-uygulama.md` (5 adım + K4-C +
sapmalar + canlı duman tam listesi + G29 aday havuzu) + hafıza + kullanıcı nihai onayı.
