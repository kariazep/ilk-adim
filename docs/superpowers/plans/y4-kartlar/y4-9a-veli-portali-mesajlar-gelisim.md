# Koşu Y4-9a — Silinenler, arayüz (1 / 2): veli portalı, Mesajlar, Gelişim Raporu: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17; Y4-9 satırı).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — dört Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`). **DURUM: ONAYLI 2026-11-24 —
> kullanıcı "Onaylıyorum" (dört paket, 79 dosyalık silme listesi, kabul ölçütleri, F1–F8 itirazsız).**
> **Ön karar kullanıcıdan alındı (2026-11-24):** Y4-9 **ikiye bölündü** (toplam koşu 12 → 13). **Y4-9a (bu kart):** veli
> hesabının arayüzü — veli portalı, veli menüsü / zili / alt gezinmesi, Mesajlar ve Gelişim Raporu ekranları, yardımın
> veli kataloğu. **Y4-9b (ayrı kart):** öğretmen / muhasebe dalları, Hesaplar & Davetler, davet kabul sayfası, veli
> daveti (Veliler ekranı), giriş rol kartları, rol rozeti, `RequireStaff` / `RequireNotAccounting`, yardımın öbür iki
> kataloğu.
> Taban: HEAD `18be8211` (çalışma ağacı temiz) · vitest 424 dosya / 7 967 test · pgTAP 120 / 5 515 · e2e 34 spec dosyası
> · EF 18 klasör.
> **Bu koşuda migration YOK, sunucu programı (EF) değişikliği YOK, yeni npm paketi YOK.** Tablolar, işlevler ve EF
> aksiyonları (mesaj, okundu, gelişim, veli RPC'leri) Y4-10'da düşer.

**İş:** Veli hesabının gördüğü her ekran ve yöneticinin artık kullanmadığı iki modül (Mesajlar, Gelişim Raporu)
depodan silinir; kabuk onlara giden bağlantıları bırakır; eski adresler yönlendirilir. Yöneticinin gördüğü tek
değişiklik: `/messages` adresi Görüşme Notları'na yönlenir (menüde zaten yoktu).

## Kanıt (lider ölçtü, 2026-11-24; komutlar `apps/web` içinde)

| Bulgu | Kanıt |
|---|---|
| Silinecek çekirdek: 54 kaynak dosya | `routes/portal/parent/` 13 · `features/parent-portal/` 29 · `features/messages/` 4 · `routes/messages/index.tsx` · `features/development/` 2 · `teacher-portal/components/` içinde `mesajlar-sekmesi`, `konusma-listesi`, `sohbet-akisi`, `gelisim-sekmesi` · `components/layout/alt-gezinme.tsx` (ölçüm betiği: 54) |
| Öğretmen mesaj / gelişim bileşenleri zaten ölü | dördünü ithal eden canlı dosya yok (Öğretmen Odası Y4-6'da dağıtıldı); `teacher-portal/components/sekme-cubugu.tsx`i yalnız `routes/dev/showcase/iletisim-section.tsx` ithal ediyor |
| Çekirdeği ithal eden canlı kaynak 8 dosya | `router.tsx` (`VELI_ALT_ROTALAR`, 13 veli sayfası, `MessagesPage`), `nav-items.ts`, `sidebar.tsx` (`veliAltRotaYolu`, `useOkunmamisMesajToplami`, `bulletins/unread`), `app-shell.tsx` (`AltGezinme`), `satir-katalogu.ts`, `help/components/yan-sutun.tsx`, `hooks/use-okunmamis-rozet.ts`, `medication/api.ts` (`fetchProfileNames` — `messages/api`den) |
| Silmeyle tek tüketicisini yitiren dosyalar | `hooks/use-okunmamis-rozet.ts` (tüketici: `sidebar`, `alt-gezinme`), `features/bulletins/unread.ts` (tüketici: `sidebar` veli rozeti), `bulletins/components/gunluk-akis-karti.tsx`, `documents/components/veli-evrak-listesi.tsx`, `help/icerik/konular-veli.ts` (13 konu) |
| Yetim adayı adlar (betik, sözcük eşleşmesi — alt sınır) | `absence/api.ts`: `uploadAbsenceDocumentFile`, `ABSENCE_DOCUMENT_ACCEPT_TYPES`, `AbsenceNotice` · `attendance-alerts/messages.ts`: `formatVeliKartiOzet`, `formatYoklamaKareEtiketi` · `media/api.ts`: `fetchMediaItems` · `transport/api.ts`: `fetchChildRouteInfo`, `VeliServisRota` |
| Çekirdeği ithal eden test 23 dosya | 15'i yalnız silinenleri ölçüyor (aşağıda "silinecek testler"); 8'i kabuk testi (`app-shell`, `nav-items-ozet`, `sidebar`, `layout`, `kabuk-bildirim`, `notifications/satir-katalogu`, `medication-api`, `sayfa-aciklama-uzunlugu`) |
| Veli dalı kabukta | `guards.tsx` `RequireStaff` veliyi `/portal/parent`a yönlendiriyor · `nav-aktiflik.ts` `navAgaciSec` veli dalı · `satir-katalogu.ts` veli dalı (4 satır) · `dashboard.tsx` `isParent` sigortası · `yan-sutun.tsx` iki veli dalı |
| e2e veli bağımlılığı | silinecek: `veli-portal.spec.ts`, `iletisim.spec.ts` · veli hesabıyla / portalla adım taşıyan: `kayit-belgesi-pdf` (veli daveti → portalda indir), `operasyon` (veli servis kartı + org-B portal), `saglik-kayit` (veli mazeret bildirimi, veli ilaç görünümü), `yeni-menusu` (veli testi), `yardim-merkezi` (veli testi) |
| Taban sayımları | `grep -rnE "parent-portal\|portal/parent\|veliAltRotaYolu\|VELI_OGELERI\|features/messages\|features/development\|use-okunmamis-rozet\|alt-gezinme\|AltGezinme\|bulletins/unread\|konular-veli" src` → 318 satır / 96 dosya · sayfalardaki `role === 'parent'` karşılaştırmaları (takvim, öğrenciler, sınıflar …) Y5 işidir (K-Y4-6) |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Kapsam (kullanıcı ön kararı):** yalnız veli portalı, Mesajlar, Gelişim Raporu ve onların kabuk bağlantıları.
  Giriş ekranındaki rol kartları (veli kartı dahil), `RoleBadge`, davet ekranları, öğretmen / muhasebe dalları → Y4-9b.
- **F2 — Veli hesabıyla giriş (ara durum):** `RequireStaff` veliyi artık hiçbir yere YÖNLENDİRMEZ; yerinde tam sayfa
  bir durum çizer: başlık **"Bu hesap türü artık kullanılmıyor"**, açıklama **"Veli hesapları bu uygulamada kapatıldı.
  Bilgi için okul yönetimine başvurun."**, tek eylem **"Çıkış yap"** (çıkış sonrası `/login`). `/no-organization`a
  yönlendirme OLMAZ: o sayfa üyeliği olan kullanıcıyı `/`e geri yollar, sonsuz döngü kurardı (ölçüldü:
  `routes/no-organization.tsx`). Metinler `ROTA_METIN.veliHesabi` altında. Veli giriş kartı Y4-9b'ye dek durur —
  okulda veli hesabı hiç kurulmayacak (K-YW-2: veri göçü yok). `dashboard.tsx`teki `isParent` sigortası `null` döner.
- **F3 — Yönlendirmeler (K-Y4-5):** `/portal/parent` ve altındaki her adres → `/` · `/messages` → `/meeting-notes`
  (Mesajlar'ın karşılığı Görüşme Notları). `docs/route-redirects.md`ye işlenir.
- **F4 — Sıra:** P1 (kabuk bağlantıları kesilir) → P2 ‖ P3 (bağlantısı kalmayan modüller silinir) → P4 (e2e + bekçi
  sayımları + belge). P1 bitip lider `tsc` almadan P2 / P3 açılmaz.
- **F5 — Yetim temizliği:** silinen bir dosyanın kullandığı ad, silme sonrası `src` içinde tüketicisiz kalıyorsa
  (yorum sayılmaz) tanımı ve onu ölçen test iddiası da silinir; işçi her biri için arama çıktısını raporlar. Sözlükte
  yalnız silinen dosyaların tükettiği üst düzey BLOKLAR silinir (ör. `TEACHER_PORTAL_METIN.mesajlar`); tek tek anahtar
  avı yapılmaz — kalanı Y4-11 kalıntı bekçisine.
- **F6 — `fetchProfileNames`:** `messages/api.ts` silindiği için işlev tek tüketicisi olan `medication/api.ts`e taşınır
  (davranış ve test iddiaları aynı).
- **F7 — Dokunulmaz:** veritabanı, `supabase/functions`, `packages/shared` (`messages.center` gibi izin anahtarları
  Y4-10), `audit/etiketler.ts` (geçmiş kayıtların etiketleri), sayfalardaki `role === 'parent'` yetkisiz dalları (Y5),
  `komut-kutusu.tsx` içindeki `rol !== 'parent'` kapıları (Y4-9b), Veliler ekranının davet / portal durumu parçaları
  (Y4-9b), `features/privacy/components/sistemdeki-verilerim.tsx` (Profilim sayfası kullanıyor).
- **F8 — Silme onayı = kart onayı:** aşağıdaki silme listeleri birebirdir; liste dışı dosya silinmez. Bir işçi "silinir"
  yazılan dosyada silinmemesi gereken bir dışa aktarım bulursa DURUR ve sorar.

## Silme listeleri (birebir)

**Kaynak — 60 dosya** (`apps/web/src/` altında):
- `routes/portal/parent/` klasörünün tamamı (13): `layout`, `bugun`, `devamsizlik`, `duyurular`, `evraklar`, `galeri`,
  `gelisim`, `gunluk-akis`, `mesajlar`, `odemeler`, `onaylar`, `saglik`, `servis` (`.tsx`).
- `features/parent-portal/` klasörünün tamamı (29).
- `features/messages/` klasörünün tamamı (4) · `routes/messages/index.tsx` · `features/development/` klasörünün tamamı (2).
- `features/teacher-portal/components/`: `mesajlar-sekmesi.tsx`, `konusma-listesi.tsx`, `sohbet-akisi.tsx`,
  `gelisim-sekmesi.tsx`, `sekme-cubugu.tsx` (5).
- `components/layout/alt-gezinme.tsx` · `hooks/use-okunmamis-rozet.ts` · `features/bulletins/unread.ts` ·
  `features/bulletins/components/gunluk-akis-karti.tsx` · `features/documents/components/veli-evrak-listesi.tsx` ·
  `features/help/icerik/konular-veli.ts` (6).
- `routes/portal/ogretmen-odasi-yonlendirmesi.tsx` KALIR.

**Test — 17 dosya** (`apps/web/tests/` altında): `components/alt-gezinme.test.tsx` · `hooks/use-okunmamis-rozet.test.tsx`
· `features/veli-rota-senkron.test.tsx` · `features/bugun-ozeti.test.tsx` · `features/parent-portal-api.test.ts` ·
`features/veli-kart-basligi.test.ts` · `routes/parent-portal.test.tsx` · `routes/parent-portal-devamsizlik.test.tsx` ·
`routes/parent-portal-kisiler.test.tsx` · `routes/parent-portal-mazeret.test.tsx` ·
`routes/parent-portal-gunluk-akis.test.tsx` · `routes/portal-parent-evraklar.test.tsx` ·
`routes/veli-portal-layout.test.tsx` · `features/messages-api.test.ts` · `features/messages.test.ts` ·
`routes/messages.test.tsx` · `features/development-api.test.ts`.

**e2e — 2 dosya:** `e2e/veli-portal.spec.ts`, `e2e/iletisim.spec.ts`.

## Paketler arası arayüz (önceden sabit)

- **P1 sonrası durum (P2 / P3 buna güvenir):** `src` içinde silinecek 54 çekirdek dosyayı ithal eden CANLI dosya
  kalmaz (`medication/api.ts` hariç — o P3'ün). `router.tsx`te `/portal/parent`, `/portal/parent/*` ve `/messages`
  yalnız yönlendirme olarak yaşar.
- **`features/help/icerik/tipler.ts` (P2):** `YARDIM_ROLLERI = ['owner', 'admin', 'teacher', 'accounting']`;
  `roller` alanı ve `rolKonulari` / `rolSss` / `rolGruplari` Y4-9b'ye dek durur.
- **`features/medication/api.ts` (P3):** `fetchProfileNames(ids: string[]): Promise<Map<string, string>>` — imza
  `messages/api.ts`teki bugünkü imzayla aynı; `export` edilir (testi buradan ithal eder).
- **Dosya paylaşımı yok:** `media/api.ts`, `absence/*`, `attendance-alerts/*`, `transport/api.ts`, `contacts/*`,
  `help/**` P2'nin; `medication/api.ts`, `teacher-portal/messages.ts`, `routes/dev/showcase/*` P3'ün. Biri öbürünün
  dosyasında yetim bulursa dokunmaz, raporlar (lider iletir).

## Paketler (dosyalar çakışmaz; yollar `apps/web/` altında, aksi yazılmadıkça)

### P1 — Kabuk bağlantılarını kes + yönlendirmeler · efor `high` (rota ve koruyucu; hata yolu çok)

**Koşu içi düzeltme (kullanıcı onayı 2026-11-24 — P1 işçisinin dört engeli, dördü de kart kusuru; toplam silme listesi
79 dosya DEĞİŞMEDİ):** (1) `src/features/bulletins/unread.ts` silimi P1'den P2'ye geçti — `bulletins/api.ts` onu yeniden
dışa aktarıyor, P2'nin sildiği `gunluk-akis-karti.tsx` kullanıyor; `bulletins-api.test.ts` `unread` bölümü de P2'nin.
(2) `tests/routes/veli-portal-layout.test.tsx` P2 yerine P1'de silinir (`VELI_OGELERI` ithali `tsc`yi kırıyor).
(3) `tests/components/komut-kutusu.test.tsx` P1 listesine eklendi — yalnız veli menü sayfalarını ölçen tek testin o
yarısı; `yardim-icerik.test.ts` P1 kabul komutundan çıktı (2 kırmızısı P2'nin işi). (4) "Sıfır iz" arama ölçütü P1'in
kendi dosyalarına daraldı; başka dosyalardaki ~25 bayat YORUM atfı (20 dosya) Y4-11'e kaldı; `route-messages.ts`te
dosya başı yorumu da düzeltilebilir.

**Silinir:** `src/components/layout/alt-gezinme.tsx`, `src/hooks/use-okunmamis-rozet.ts`,
`src/features/bulletins/unread.ts`, `tests/components/alt-gezinme.test.tsx`,
`tests/hooks/use-okunmamis-rozet.test.tsx`, `tests/features/veli-rota-senkron.test.tsx`

**Değişir (tam liste):** `src/routes/router.tsx`, `src/routes/guards.tsx`, `src/routes/route-messages.ts` (yalnız
`veliHesabi` bloğu), `tests/routes/guards.test.tsx`, `src/components/layout/nav-items.ts`,
`src/components/layout/nav-aktiflik.ts`, `src/components/layout/sidebar.tsx`, `src/components/layout/app-shell.tsx`,
`src/components/layout/notification-bell.tsx`, `src/components/layout/messages.ts` (yalnız veliye özgü menü / zil
etiketleri), `src/features/notifications/satir-katalogu.ts`, `src/routes/dashboard.tsx` (yalnız `isParent` dalı ve
veli banner girdileri), `src/features/dashboard/components/rol-banner.tsx` (yalnız kullanılmaz kalan aile),
`tests/nav-items-ozet.test.ts`, `tests/components/app-shell.test.tsx`, `tests/ui/sidebar.test.tsx`,
`tests/ui/layout.test.tsx`, `tests/ui/kabuk-bildirim.test.tsx`, `tests/features/notifications/satir-katalogu.test.ts`,
`tests/features/bulletins-api.test.ts` (yalnız `unread` bölümü), `tests/routes/dashboard.test.tsx` (yalnız veli
iddiaları), `tests/routes/eski-yol-yonlendirme.test.tsx`, `tests/appshell-lazy-guard.test.ts` (yalnız sayım / liste)

**İş:** F2, F3. `router.tsx`: veli portalı rota ağacı, 13 veli sayfasının ve `MessagesPage`in tembel ithalleri,
`VELI_ALT_ROTALAR` kullanımı kalkar; üç yönlendirme eklenir. `nav-items.ts`: veli öğe sabitleri, `BUGUN`,
`VELI_OGELERI` ve `parent-portal` ithali kalkar. `nav-aktiflik.ts`: veli dalı kalkar (veli artık yönetici dalının
`can()` süzgecine düşer — menüsü boşa yakın olur; F2 gereği kabuğa zaten giremez). `sidebar.tsx`: veli rozet sorguları
ve `useOkunmamisMesajToplami` kalkar; öğretmen / yönetici rozetleri değişmez. `satir-katalogu.ts`: veli dalı ve
`BildirimRolu`ndan `'parent'` kalkar; `notification-bell.tsx`teki yeniden dışa aktarım tüketicisi kalmadıysa kalkar.
Öğretmen ve muhasebe dalları DEĞİŞMEZ.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/nav-items-ozet.test.ts tests/components/app-shell.test.tsx tests/ui tests/features/notifications tests/features/bulletins-api.test.ts tests/routes/dashboard.test.tsx tests/routes/guards.test.tsx tests/routes/eski-yol-yonlendirme.test.tsx tests/appshell-lazy-guard.test.ts tests/components/komut-kutusu.test.tsx tests/components/komut-kutusu-mantik.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız. Yeni / güncel testler (önce KIRMIZI görülür): `/portal/parent`, `/portal/parent/odemeler` ve
  bilinmeyen bir alt adres (`/portal/parent/yok`) `/`e yönlenir · `/messages` → `/meeting-notes` · veli rolünde
  `RequireStaff` çocuk rotayı ÇİZMEZ, yönlendirme YAPMAZ, F2 başlığını ve "Çıkış yap" düğmesini gösterir; düğme
  `signOut`u çağırır · öğretmen ve yönetici rolünde `RequireStaff` çocuğu çizer · `navAgaciSec('parent', …)` veli öğesi döndürmez (hiçbir `to`
  `/portal/` ile başlamaz) · yönetici 21 / öğretmen 14 / muhasebe 5 öğe DEĞİŞMEDİ · zil kataloğu veli rolünde boş
  döner · kenar çubuğu okunmamış mesaj / bülten sorgusu ATMAZ.
- `grep -rnE "parent-portal|veliAltRotaYolu|VELI_OGELERI|VELI_ALT_ROTALAR|use-okunmamis-rozet|alt-gezinme|AltGezinme|bulletins/unread|routes/messages|MessagesPage" src --include=*.ts --include=*.tsx | grep -vE "^src/(routes/portal/parent|features/parent-portal|features/messages|routes/messages|features/development|features/teacher-portal|features/help|features/medication)/"`
  → 0 satır (yorumlar dahil; kalan yorum atfı varsa yeni duruma göre düzeltilir).
- `npx eslint src/routes src/components/layout src/features/notifications src/hooks` → 0 hata.

### P2 — Veli portalı modülünü sil + yetimler + yardımın veli kataloğu · efor `medium` · P1'den SONRA

**Silinir:** `src/routes/portal/parent/` (13) · `src/features/parent-portal/` (29) ·
`src/features/bulletins/unread.ts` (P1'den geçti; `bulletins/api.ts`teki yeniden dışa aktarımla birlikte) ·
`src/features/bulletins/components/gunluk-akis-karti.tsx` · `src/features/documents/components/veli-evrak-listesi.tsx` ·
`src/features/help/icerik/konular-veli.ts` · testler: `tests/features/bugun-ozeti.test.tsx`,
`tests/features/parent-portal-api.test.ts`, `tests/features/veli-kart-basligi.test.ts`,
`tests/routes/parent-portal.test.tsx`, `tests/routes/parent-portal-devamsizlik.test.tsx`,
`tests/routes/parent-portal-kisiler.test.tsx`, `tests/routes/parent-portal-mazeret.test.tsx`,
`tests/routes/parent-portal-gunluk-akis.test.tsx`, `tests/routes/portal-parent-evraklar.test.tsx`,
`tests/routes/veli-portal-layout.test.tsx`

**Değişebilir (üst sınır; yalnız F5 yetim temizliği ya da veli dalı için):** `src/features/help/icerik/katalog.ts`,
`sss.ts`, `tipler.ts`, `src/features/help/components/yan-sutun.tsx`, `src/features/help/messages.ts`,
`src/features/absence/api.ts`, `src/features/absence/messages.ts`, `src/features/attendance-alerts/api.ts`,
`src/features/attendance-alerts/messages.ts`, `src/features/transport/api.ts`, `src/features/media/api.ts`,
`src/features/contacts/api.ts`, `src/features/contacts/messages.ts`, `src/features/fees/api.ts`,
`src/features/calendar/api.ts`, `src/features/announcements/api.ts`, `src/features/documents/api.ts`,
`src/features/bulletins/api.ts`, `src/features/bulletins/messages.ts` ve bu dosyaların `tests/features/` ile
`tests/routes/` altındaki kendi test dosyaları (yalnız silinen adı ölçen iddialar), `tests/features/yardim-icerik.test.ts`,
`tests/routes/help.test.tsx`, `tests/features/help-api.test.ts`

**İş:** F5 + arayüz bölümü. Yardım: veli kataloğu ve veli sık sorulanları silinir, `YARDIM_ROLLERI`ndan `'parent'`
çıkar, `yan-sutun.tsx`teki iki veli dalı kalkar. Yetim adayları "Kanıt"taki listeyle sınırlı DEĞİLDİR: silinen 45
dosyanın dışarıdan ithal ettiği her ad için tüketici araması yapılır (yorum sayılmaz); tüketicisiz kalan ad silinir,
tüketicisi kalan ada dokunulmaz. Listedeki bir dosyada silinecek bir şey çıkmazsa dosya değişmez (rapor: "dokunulmadı").

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P3'ün yarım işindeyse dokunma, raporla).
- `npx vitest run tests/features tests/routes/help.test.tsx tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → P3'ün silmekte olduğu dosyalar dışında 0 başarısız (kalan kırmızı varsa dosya adı ve nedeniyle raporlanır).
  Yeni / güncel testler (önce KIRMIZI görülür): yardım veli rolü için konu döndürmez; `TUM_KONULAR` içinde `veli-`
  önekli konu yok; sık sorulanlarda veli satırı yok.
- `test -d src/routes/portal/parent || echo yok` → `yok` · `test -d src/features/parent-portal || echo yok` → `yok` ·
  `grep -rnE "(from|import\(|vi\.mock\() ?'[^']*(parent-portal|portal/parent|konular-veli|gunluk-akis-karti|veli-evrak-listesi|bulletins/unread|/unread)'" src tests`
  → 0 satır (ithal düzeyi — P1 düzeltmesi (4) ile aynı gerekçe: başka dosyalardaki yorum atıfları Y4-11'e kalır;
  P2'nin KENDİ değiştirdiği dosyalardaki bayat yorumlar düzeltilir).
- Rapor: yetim çizelgesi — ad · tanım dosyası · arama komutu ve sonucu · "silindi / tüketicisi var, kaldı".
- `npx eslint src/features src/routes/help.tsx` → 0 hata.

### P3 — Mesajlar + Gelişim Raporu modüllerini sil · efor `medium` · P1'den SONRA

**Silinir:** `src/features/messages/` (4) · `src/routes/messages/index.tsx` · `src/features/development/` (2) ·
`src/features/teacher-portal/components/` içinde `mesajlar-sekmesi.tsx`, `konusma-listesi.tsx`, `sohbet-akisi.tsx`,
`gelisim-sekmesi.tsx`, `sekme-cubugu.tsx` · testler: `tests/features/messages-api.test.ts`,
`tests/features/messages.test.ts`, `tests/routes/messages.test.tsx`, `tests/features/development-api.test.ts`

**Değişir (tam liste):** `src/features/medication/api.ts`, `src/features/teacher-portal/messages.ts`,
`src/routes/dev/showcase/iletisim-section.tsx`, `src/routes/dev/showcase/group2-section.tsx` (yalnız silinen
bileşenin örneği varsa), `tests/features/medication-api.test.ts`, `tests/token-showcase-paritesi.test.ts` ve
`tests/h1-parite-guard.test.ts` (yalnız sayım / liste iddiası bozulursa)

> **Koşu içi düzeltme (kullanıcı onayı 2026-11-24, "Evet, P3 silsin"):** `tests/features/sayfa-aciklama-uzunlugu.test.ts`
> P3 listesine eklendi — yalnız `MESSAGES_METIN` ithali ve `messages.merkez.aciklama` tablo nesnesi kalkar. Lider kusuru:
> dosya kanıt tablosunda "kabuk testi" diye sayılmış ama hiçbir pakete yazılmamıştı; `npm run build` `tsc` ile test
> dosyalarını da derlediği için P4'e bırakılamazdı. İkinci kusur: `fetchProfileNames` testleri `messages-api.test.ts`te
> değil `messages.test.ts`teydi (işçi doğru yerden taşıdı).

**İş:** F6 + F5. `fetchProfileNames` gövdesi ve onu ölçen iddialar `medication` tarafına taşınır. `TEACHER_PORTAL_METIN`
içinde yalnız silinen bileşenlerin tükettiği bloklar (`sekmeler`, `mesajlar`, `sohbet`, gerekiyorsa `yetkisiz`) silinir;
`gunlukAkisSayfasi`, `galeriSayfasi`, `galeri` KALIR. Showcase'te silinen bileşenlerin örnekleri kalkar. `galeri-sekmesi.tsx`
ve `medya-yukleme-karti.tsx` KALIR.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P2'nin yarım işindeyse dokunma, raporla).
- `npx vitest run tests/features/medication-api.test.ts tests/features/teacher-portal tests/routes/gallery.test.tsx tests/routes/daily-flow.test.tsx tests/routes/health.test.tsx tests/token-showcase-paritesi.test.ts tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız. Güncel testler (önce KIRMIZI görülür):
  `fetchProfileNames` `medication/api`den ithal edilir ve eski iddiaları aynen geçer.
- `test -d src/features/messages || echo yok` → `yok` · `test -d src/features/development || echo yok` → `yok` ·
  `ls src/features/teacher-portal/components` → yalnız `galeri-sekmesi.tsx`, `medya-yukleme-karti.tsx` ·
  `grep -rnE "(from|import\(|vi\.mock\() ?'[^']*(features/messages/|\.\./messages/(api|unread|use-messages-realtime)|/development/|mesajlar-sekmesi|konusma-listesi|sohbet-akisi|gelisim-sekmesi|teacher-portal/components/sekme-cubugu)[^']*'" src tests`
  → 0 satır (ithal düzeyi; başka dosyalardaki yorum atıfları Y4-11'e kalır, P3'ün KENDİ değiştirdiği dosyalardaki
  bayat yorumlar düzeltilir) · `grep -rn "OgretmenSekmeId" src tests` → 0 satır.
- `npx eslint src/features/medication src/features/teacher-portal src/routes/dev` → 0 hata.

### P4 — e2e + bekçi sayımları + belgeler · efor `medium` · e2e ve tam vitest komutlarının TEK sahibi · P1–P3'ten SONRA

**Silinir:** `e2e/veli-portal.spec.ts`, `e2e/iletisim.spec.ts`
**Değişir:** `e2e/kayit-belgesi-pdf.spec.ts`, `e2e/operasyon.spec.ts`, `e2e/saglik-kayit.spec.ts`,
`e2e/yeni-menusu.spec.ts` (veli testi silinir), `e2e/yardim-merkezi.spec.ts` (veli testi silinir),
`e2e/helpers/kurulum.ts` (yalnız tüketicisi kalmayan yardımcılar), tam vitest'te kırmızı kalan bekçi testleri (yalnız
sayım / liste iddiası; ör. `h1-parite-guard`, `appshell-lazy-guard`, `design-guard`, `e2e-fikstur-deseni`), depo
kökünde `teknik-mimari.md` (§13 ve §19 HARİÇ), `docs/route-redirects.md`
**Yeni:** yok (yönlendirmeler vitest'te ölçülür; e2e'de `tek-kabuk.spec.ts`e DOKUNULMAZ)

> **Koşu içi düzeltme (kullanıcı onayı 2026-11-24, "Evet, P4'ü başlat"):** `tests/routes/gallery.test.tsx` P4 listesine
> eklendi — yalnız "parent rolünde RequireStaff …" testi yeni davranışa (yerinde kapalı hesap durumu, F2) uyarlanır.
> Lider kusuru: P1'in `RequireStaff` değişikliği için testler `guards.test.tsx` ile sınırlı tarandı; `RequireStaff`'ı
> kendi sahte yönlendiricisinde kuran rota testleri (`grep -rn "RequireStaff" tests`) taranmadı. Ayrıca e2e koşusu
> lider "build hazır" yazana dek bekler (brief'e yazıldı): build, P1'in yetim etiket geri gönderiminden sonra alınır.

**İş:** Üç spec'te veli hesabıyla ya da veli portalında yürüyen adımlar çıkar; aynı senaryonun yönetici tarafı kalır ve
yeşil koşar (`kayit-belgesi-pdf`: belge yönetici ekranından indirilir; `saglik-kayit`: mazeret yönetici kaydıyla girilir
— `mazeret-kaydi.spec.ts` kalıbı — ve ilaç kaydı yönetici / öğretmen ekranında doğrulanır; `operasyon`: servis ataması
yönetici ekranında doğrulanır). Org izolasyonu adımları veli yüzeyi yerine yönetici yüzeyinde kalır. Öğretmen ve
muhasebe hesabıyla yürüyen adımlar DEĞİŞMEZ (Y4-9b). Çıkarılan her adım raporda tek satırla yazılır ("ne ölçüyordu →
şimdi nerede ölçülüyor / ölçülmüyor"). `teknik-mimari.md`: veli portalı, Mesaj Merkezi ve gelişim raporu ekran
satırları "kaldırıldı (Y4-9a)" olur; yönlendirmeler; menü / zil veli dalları; tablolar ve işlevlerin Y4-10'a kaldığı
yazılır.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata · `npx vitest run` (tam) → 0 başarısız (rapor: dosya / test sayısı eski
  424 / 7 967 → yeni; güncellenen her bekçi iddiası eski → yeni değer ve gerekçe).
- Lider `db reset` + build yaptıktan sonra:
  `npx playwright test --config=e2e/playwright.config.ts kayit-belgesi-pdf operasyon saglik-kayit yeni-menusu yardim-merkezi tek-kabuk komut-kutusu mazeret-kaydi`
  → 0 failed (rapor: spec başına test sayısı eski → yeni).
- `ls e2e/*.spec.ts | wc -l` → 32 (taban 34) · `grep -rnE "portal/parent|demo-veli" e2e` → 0 satır (taban 32).
- `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0 · `node .claude/araclar/satir-atif-tara.js --belgeler --ozet`
  → `isaretsiz` 0.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read) — `sed` / betik ile değiştirme YOK; yeni dosya Write ile. **Dosya
  silme yalnız kartın silme listesindeki dosyalar için ve yalnız `git rm` ile** (liste dışı dosya silinmez; silmeden
  önce o dosyanın dışa aktarımlarını ve kalan tüketicilerini ölç — tüketici varsa DUR ve sor). Kabul komutunda adı
  geçen (ya da komuttaki dizinde koşan) bir test dosyasında yalnız sayım / liste iddiası güncellenecekse lidere
  bildirip güncelleyebilirsin; başka her dosya için DUR ve sor.
- Commit, dal, push, `npm install`, `npm run build`, veritabanı komutu YOK (`git rm` dışında git yazma komutu yok).
  e2e ve tam vitest yalnız P4. `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama /
  komşu kod "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz bıraktığı import / değişken / metin anahtarı silinir.
  F7'de sayılanlara DOKUNULMAZ; öğretmen ve muhasebe hesaplarının gördüğü hiçbir şey değişmez.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz; `.env` dosyaları okunmaz. Rapor: silinen + değişen
  dosyaların tam listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Fazla silme:** silinen dosyada canlı bir tüketici kalmış olmasın → `tsc` + build + her silinen dosya adı için
   `grep` 0; `git status` silinen dosya sayısı tam 79 (60 kaynak + 17 test + 2 e2e).
2. **Yarım yönlendirme / döngü:** eski yer imi ölü sayfaya düşmesin, veli girişi döngüye girmesin → P1 vitest + lider
   tarayıcıda `/portal/parent/odemeler`, `/messages`, veli hesabıyla giriş (F2 durumu, "Çıkış yap" çalışır).
3. **Öğretmen / muhasebe değişmesin:** menü 14 / 5, eylem 6 / 3, öğretmen rozetleri; e2e `muhasebe`, `saglik-kayit`,
   `operasyon` öğretmen adımları yeşil; lider iki hesapla giriş turu.
4. **Sahte yeşil e2e:** veli adımı çıkarılan senaryonun yönetici tarafı gerçekten ölçülüyor mu → lider üç spec'in
   farkını adım adım okur.
5. **Sunucuya ölü çağrı:** arayüzde kalan bir kod veliye özgü RPC'yi çağırmasın (Y4-10'da düşecekler) →
   `grep -rnE "mark_thread_read|unread_summary|bulletin_unread_summary|mark_bulletin_read|mark_announcements_read|request_child_contact|get_guardian_documents|set_own_consent|send_message|save_development_report|publish_development_report|get_development_stats" src`
   çıktısı kartın koşu kaydına yazılır (Y4-10 girdisi).

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ dört paket listesi (silinen 79; fazla / eksik dosya 0)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `git diff --stat -- supabase packages` → boş · `package.json` / `package-lock.json` değişmedi
- [x] `db reset` + P4 e2e + lider ayrıca: `muhasebe`, `temel-akis`, `gorusme-notlari`, `aidat-belge`, `disa-aktarim`
- [x] Tarayıcı turu: üç yönlendirme, veli girişi, öğretmen ve muhasebe girişi, kurucu menüsü / zili / Galeri /
      Günlük Akış / Sağlık › İlaç Kayıtları (veren kişi adı görünür — F6)
- [x] `ui:tara` yönetici + öğretmen (375 / 1280) temiz
- [x] 5 satırlık özet → kullanıcı onayı ("Commit et", 2026-11-24; veli menüsü ara durumu Y4-9b'ye devredildi) → tek commit:
      `feat(yerel): veli portalı, Mesajlar ve Gelişim Raporu ekranları kalktı; eski adresler yönleniyor (Y4-9a)`

## Koşu kaydı (2026-11-24)

**Düzen:** lider Fable 5.2 (efor `high`), dört işçi Opus 5.5 (P1 `high`, P2–P4 `medium`), her biri `start_session` ile
ayrı oturum, aynı klasör ve `dev` dalı. Sıra: P1 → P2 ‖ P3 → P4. Geri gönderim: P1 ×1 (kartta öngörülen yetim etiket
devri), P2 ×1 (gözden kaçan yetim), P3 ×1 (bayat yorum sayısı), P4 ×0. Hiçbir paket iki geri gönderime ulaşmadı.

**Sonuç (lider ölçümü):**

| Ölçüm | Taban (`18be8211`) | Y4-9a sonrası |
|---|---|---|
| Çalışma ağacı | — | 79 silme (60 kaynak + 17 test + 2 e2e) · 64 değişen dosya · `supabase/`, `packages/`, `package*.json` değişmedi |
| `tsc --noEmit` | 0 hata | 0 hata |
| `npm run lint` | temiz | temiz |
| vitest (tam) | 424 dosya / 7 967 test | 407 dosya / 7 555 test, 0 başarısız |
| build · `check:bundle` · `check:headers` | 254,43 KB | 252,66 KB (bütçe 296) · ikisi de geçti |
| e2e spec sayısı | 34 | 32 |
| e2e (P4 listesi 8 spec + `muhasebe`, `temel-akis`, `gorusme-notlari`, `aidat-belge`, `disa-aktarim`) | — | 31 / 31 |
| `ui:tara` yönetici + öğretmen, 375 / 1280 | 63 rota | 63 rota · yatay taşma 0 · h1≠1 0 · kırpılan eylem 0 · başlık atlaması 7 (tabanla aynı yedi rota) |
| `tablo-tara` · `satir-atif-tara --belgeler` | — | çıkış 0 · `isaretsiz` 0 |
| pgTAP · işlev sayısı · EF | 120 / 5 515 · 211 · 18 | ölçülmedi — veritabanı ve sunucu programı değişmedi |

**Tarayıcı turu (gerçek build, `localhost:4173`, 1280×800):** yönetici `/portal/parent`, `/portal/parent/odemeler`,
`/portal/parent/yok` → `/` ("Genel Durum"); `/messages` → `/meeting-notes` ("Görüşme Notları"); menü 21 öğe, "Mesajlar"
yok; konsol hatası 0. Öğretmen: menü 14, `/messages` → `/meeting-notes`, `/gallery` ve `/daily-flow` açılıyor. Muhasebe:
menü 5, `/messages` → `/` (`RequireNotAccounting`). Sağlık › İlaç Kayıtları (yönetici ve öğretmen): "Veren: Demo Müdür /
Demo Öğretmen" adları çözülüyor, UUID görünmüyor (F6). Veli: `/`, `/gallery`, `/children`, `/portal/parent/mesajlar` →
"Bu hesap türü artık kullanılmıyor" + "Çıkış yap" (çıkış `/login`e varıyor; 375 px'te yatay taşma yok).

**Bekçi eşikleri (P4; iddia aynı, eşik ölçülen değere indi):** `abonelik-kalinti-bekcisi` 600 → 579 ·
`sentry-import-bekcisi` 600 → 579 · `yardim-icerik` ithal sınırı (iki test) 600 → 579 · `design-guard` "Y3 messages.ts
bekçisi" 44 → 42 · `satir-atif-bekcisi` 1133 → 1084 · `e2e-fikstur-deseni` 10 → 4 (dosyadaki "eşiği düşürmek YASAK"
notu gevşetmeyi yasaklar; burada fikstür taşıyan iki spec silindi ve bir veli fikstürü çıktı — ölçülen değer, tarihçesi
yoruma yazıldı).

**e2e'de ölçümü kalkan adımlar (P4 çizelgesi):** `operasyon` — ikinci okulun `/portal/parent`ta "Öğrenci bulunamadı"
görmesi (sayfa yok; `/transport` ve 5 tablolu REST izolasyonu duruyor) · `saglik-kayit` — öğretmenin bekleyen mazereti
onaylaması (yönetici kaydı tek adımda onaylı; `mazeret-kaydi.spec.ts` kalıbı) · `yeni-menusu` veli testi ·
`yardim-merkezi` veli telefon testi. Diğer veli adımlarının yönetici / öğretmen karşılığı yazıldı.

**Review Focus 5 çıktısı (Y4-10 girdisi):** `src` içinde veliye özgü işlevlere `rpc(...)` çağrısı 0. Yalnız yorumlarda
adı geçenler: `mark_bulletin_read`, `save_development_report` (`bulletins/api.ts`), `request_child_contact`
(`contacts/api.ts`, `contacts/messages.ts`, `guardians/api.ts`), `get_guardian_documents` (`documents/api.ts`,
`official-letter/components/resmi-yazi-modal.tsx`). Davet işlevleri (`create_parent_invitation`,
`create_parent_invitations_bulk`, `resend_parent_invitation`) Y4-9b'nin kapsamıdır.

**Koşu içi düzeltmeler ve lider kusurları (hepsi kart / brief yazımından):**

1. F2 ilk taslakta veliyi `/no-organization`a yönlendiriyordu (sonsuz döngü) — onaydan önce yakalandı, yerinde durum oldu.
2. P1 dört engelde durdu (`bulletins/unread.ts` yeniden dışa aktarımı, `veli-portal-layout.test.tsx`in `VELI_OGELERI`
   ithali, `komut-kutusu` veli testi, yorumları sayan "sıfır iz" araması) — kullanıcı onayıyla düzeltildi; P2 / P3
   aramaları da ithal düzeyine daraltıldı.
3. `tests/features/sayfa-aciklama-uzunlugu.test.ts` kanıt tablosunda sayılmış ama hiçbir pakete yazılmamıştı — kullanıcı
   onayıyla P3'e eklendi. `fetchProfileNames` testinin yeri kartta yanlıştı (`messages.test.ts`teydi).
4. `tests/routes/gallery.test.tsx` `RequireStaff`'ı kendi sahte yönlendiricisinde kuruyordu; P1 için yalnız
   `guards.test.tsx` taranmıştı — kullanıcı onayıyla P4'e eklendi.
5. `requestChildContact` alt sınır yetim listesinde yoktu ve P2 çizelgesinden de kaçtı; lider Review Focus 5 aramasında
   buldu, P2 kaldırdı.
6. **Yanlış varsayım — düzeltilMEDİ, devredildi:** P1 metnindeki "veli `can()` süzgecine düşer — menüsü boşa yakın olur;
   kabuğa zaten giremez" cümlesi yanlış. `RequireStaff` `AppShell`in İÇİNDEDİR: veli hesabı kapalı hesap durumunu
   kabuğun içinde görür ve kenar çubuğunda 15 öğeli personel menüsü çizilir (her öğe aynı kapalı duruma düşer;
   `/settings/hesabim` ve `/help` açılır, yardım kataloğu boştur). Veri sızmaz (rota koruyucusu + RLS). Okulda veli
   hesabı hiç kurulmayacağından (K-YW-2) yalnız deneme verisinde görünür; karar kullanıcıya soruldu (aşağıda "Onay").

**Dersler (kart yazımı için):**

- Bir koruyucunun (`RequireStaff`) davranışı değişecekse `grep -rn "<Koruyucu>" tests` ile onu kendi sahte
  yönlendiricisinde kuran rota testleri de taranır; yalnız koruyucunun kendi testi yetmez.
- Kanıt tablosunda sayılan her dosya bir pakete yazılır; "sayıldı ama atanmadı" dosyası koşuyu durdurur.
- "Kabuğa giremez" gibi bir cümle yazılmadan önce koruyucunun rota ağacındaki YERİ ölçülür (kabuğun içinde mi, dışında
  mı); tarayıcıda doğrulanmamış görsel varsayım karta olgu diye yazılmaz.
- Yetim alt sınır listesi, silinecek dosyaların ithal ettiği adlardan üretilir; yalnız bir YORUMDA geçen ad "tüketici"
  sayılmamalı — arama `\bad\b` yerine çağrı / ithal düzeyinde yapılır.
- `npm run build` test dosyalarını da derler (`tsc --noEmit`, `include: tests, e2e`): test dosyasındaki kırık ithal
  build'i durdurur, "bekçi düzeltmesi sonraki pakete kalsın" denemez.
- Uzaktan bağlantıda işçi oturumu yalnız kullanıcının iletisiyle gelen turda açılabilir: sıralı paketlerde her açılış
  için bir kullanıcı iletisi planlanır; sonraki işçi erken açılıp "lider 'build hazır' yazana dek e2e koşma" talimatıyla
  bekletilebilir.
- `scripts/ui-tarama.mjs` ve silinen e2e spec'lerinin farkı demo hesap sabitini taşır: bu dosyalarda `grep` / `git diff`
  çıktısı süzülmeden okunmaz (sabit adına göre süz).

## Sonraki kartlara devirler

- Y4-9b: giriş rol kartları + `use-giris-rol-kontrolu`, `RoleBadge`, Hesaplar & Davetler, `/invite/:token`, onboarding
  davet adımı, `accept-invite` EF, `emails/davet.html`, Veliler ekranı davet / portal durumu, öğretmen / muhasebe menü
  ağaçları + eylem dizileri + zil / pano dalları, `muhasebeci-bloklari`, `GRUP_ROLLERI`, `isAccounting` dalları,
  `RequireStaff` / `RequireNotAccounting`, `komut-kutusu` veli kapıları, yardımın öğretmen / muhasebe katalogları +
  `roller` alanı.
- Y4-10: mesaj / okundu / gelişim tabloları ve işlevleri, veliye özgü RPC'ler, EF'lerdeki gelişim / mesaj aksiyonları,
  `messages.center` izni (Review Focus 5 çıktısı girdidir).
- Y5: sayfalardaki `role === 'parent'` yetkisiz dalları, veli RLS politikaları, üyelikler.

**Koşudan çıkan ek devirler (2026-11-24):**

- Y4-9b: veli hesabı kabuğun içinde kapalı durumu görürken 15 öğeli personel menüsü, üst çubuk (arama, yardım, zil) ve
  boş yardım kataloğu çiziliyor (koşu kaydı madde 6) · `YardimRol` tipi hâlâ `'parent'` kabul ediyor
  (`help/icerik/tipler.ts`; `routes/help.tsx` rolü daraltmadan geçiriyor) · `scripts/ui-tarama.mjs`in `veli` rolü silinen
  `/portal/parent` rotalarını geziyor (`--rol=veli` artık anlamsız) · `e2e/yardim-merkezi.spec.ts` başlık yorumu "dört
  rol ağacı" diyor.
- Y4-10: `PendingCounts` tipindeki veli anahtarları · `bulletinKeys.parentList` anahtarı.
- Y4-11 (bayat yorum / ölü kod süpürmesi): P1'in saydığı ~25 yorum atfı (20 dosya) · `contacts/api.ts`,
  `documents/components/belge-karti.tsx`, `children/components/kisiler-bolumu.tsx` yorumları silinen adlara atıf
  yapıyor · `e2e/helpers/fikstur-deseni.ts`, `e2e/muhasebe.spec.ts`, `e2e/helpers/kurulum.ts` yorumları silinen iki
  spec'i anıyor · bu koşudan ÖNCE de tüketicisi olmayan dışa aktarımlar: `bulletins/api.ts` `fetchBulletins`,
  `fetchBulletinDetail`, `fetchParentBulletinDetail`; `media/api.ts` `MEDIA_MAX_BYTES` (yalnız testleri tüketiyor).

## Onay

- [x] Ön karar (Y4-9 ikiye bölünür) — 2026-11-24
- [x] Paket kartı (dört paket, silme listeleri, kabul ölçütleri, F1–F8) — 2026-11-24 "Onaylıyorum"
