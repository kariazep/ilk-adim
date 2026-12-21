# Y4-9b — Rol dalları: tek kapı, öğretmen / muhasebe dalları, yardım katalogları (paket kartı)

> **DURUM: ONAYLI 2026-11-24 — kullanıcı "Onaylıyorum" (dört paket, silme listesi, kabul ölçütleri, F1–F9; F9 önceden
> onaylı istisna dahil).**
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (Y4-9 satırı). Tasarım:
> `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` ("Rol" ve "Kaldırılanlar" paragrafları).

**Hedef:** Uygulamaya yalnız kurucu ve yönetici girer. Öğretmen, muhasebe ve veli hesabı kabuğu hiç görmeden tek bir
"Bu hesap türü artık kullanılmıyor" ekranına düşer; bu rollerin menü, hızlı eylem, zil, pano, aidat ve yardım dalları
silinir.

**Yaklaşım:** Önce tek kapı kurulur (P1): kabuğun ÜSTÜNDE, yönetim dışı her rolü durdurur. Kapı kurulunca öbür rol
dalları ulaşılamaz koda dönüşür ve güvenle silinir (P2 pano + muhasebe veri yolu, P3 yardım). P4 e2e senaryolarını,
sayım eşiklerini ve belgeleri uyarlar. İşlev imzaları DEĞİŞMEZ (F3) — sayfalara dalga yayılmaz.

**Taban:** HEAD `a21c86d1` (`dev`, origin'in 12 commit önünde). vitest 407 dosya / 7 555 test · e2e 32 spec · build
252,66 KB (bütçe 296) · pgTAP 120 / 5 515 · işlev 211 · EF 18. Migration, sunucu programı, `packages/shared` ve npm
paketi değişikliği YOK.

## Kullanıcı kararları (2026-11-24)

- **Rol kapısı — "Tek kapalı ekran":** öğretmen / muhasebe / veli hesabı menüsüz, kabuğun dışında tek ekran görür.
- **Kapsam — "İkiye böl":** Y4-9b = rol dalları (bu kart). **Y4-9c** = davet ve giriş: Hesaplar ve Davetler sayfası,
  `/invite/:token`, onboarding davet adımı, veli daveti (Veliler / çocuk detayı), giriş rol kartları +
  `use-giris-rol-kontrolu`, `RoleBadge`, `accept-invite` programı, `emails/davet.html`. Y4 toplam koşu 14.

## Kanıt (lider ölçtü, 2026-11-24; komutlar `apps/web` içinde)

| Olgu | Ölçüm |
|---|---|
| Kapıların yeri | `routes/router.tsx`: `RequireOrg` → `AppShell` → [`/settings/hesabim`, `/help`, veli yönlendirmeleri] + `RequireStaff` → […] + `RequireNotAccounting` → […]. `RequireStaff` kabuğun İÇİNDE: Y4-9a'da veli hesabı kapalı ekranın yanında 15 öğeli menü gördü (tarayıcı turu) |
| Kapıları kuran kod | `<RequireStaff>` / `<RequireNotAccounting>` yalnız `router.tsx`te; 24 `src` dosyasında adı yorumda geçiyor |
| Menü ağaçları | `nav-items.ts`: `OGRETMEN_PORTAL_OGELERI`, `OGRETMEN_KATEGORILER`, `MUHASEBE_PORTAL_OGELERI`, `MUHASEBE_KATEGORILER`, `GALERI_OGRETMEN`, `GUNLUK_AKIS_OGRETMEN`, `PERSONEL_OGRETMEN` · `nav-aktiflik.ts` `navAgaciSec` iki rol dalı |
| Hızlı eylem / sekme / zil | `hizli-eylemler-katalog.ts` `OGRETMEN_HIZLI_EYLEMLER`, `MUHASEBE_HIZLI_EYLEMLER`, `rolDizisi` · `sekme-katalogu.ts` `GRUP_ROLLERI` + öğretmen sıra çevirmesi · `notifications/satir-katalogu.ts` öğretmen ve muhasebe dalları · `topbar.tsx` `sayacGorunur` · `komut-kutusu.tsx` üç `rol !== 'parent'` kapısı |
| İmza tüketicileri | `grupSekmeleri` / `ilkErisilebilirSekme` / `tumSekmeHedefleri` / `hizliEylemleriSec` / `navAgaciSec` / `zilSatirlari` 16 sayfa ve 7 kabuk dosyasında çağrılıyor → imza değişirse hepsi değişir (F3) |
| Pano | `routes/dashboard.tsx`: `isParent`, `isTeacher`, `isAccounting` (9 satır), `ROL_BANNER_AILESI` 4 rol, öğretmen "Sınıflarım" başlığı ve "Bugünkü Rapor" sayacı, muhasebe bloğu (`HizliBaglantilar`) · `muhasebeci-bloklari.tsx` (49 satır, tek tüketici pano) · `dikkat-gerektirenler.tsx` `OGRETMEN_SATIRLARI` · `kampus-kirilimi.tsx` `gosterOgrenciIstatistikleri` |
| Muhasebe veri yolu | `rpc('accounting_children_list')` üç yerde: `children/muhasebe-api.ts`, `fees/api.ts`, `reminders/api.ts` · `isAccounting` 8 dosyada (`fees/api.ts` 13 satır, `generate-invoices-dialog.tsx` 12, `routes/fees/index.tsx` 8, `routes/children/index.tsx` 8, `fees/disa-aktarim.ts` 2, pano 9, `kampus-kirilimi.tsx`, `dashboard/messages.ts`) · `children/components/muhasebe-liste.tsx` tek tüketici `routes/children/index.tsx` |
| Sayfa içi rol denetimleri | `role === 'accounting'` tek satırlık yetkisiz denetimi 11 sayfada (`calendar`, `children/detail`, `classes/index`, `classes/detail`, `daily-flow`, `documents`, `gallery`, `health`, `leave`, `staff`, `transport`); `tests/routes` altında rol geçen 51 dosya → F4 (Y5) |
| Yardım | `konular-yonetici.ts` 48 konu · `konular-ogretmen.ts` 16 · `konular-muhasebe.ts` 8 · `sss.ts` 7 yönetim + 4 öğretmen + 5 muhasebe satırı · `roller` alanı her konuda · `YardimRol` hâlâ `'parent'` kabul ediyor (Y4-9a devri) |
| Testler (kabuk) | `guards.test.tsx` (20 anma), `nav-items-ozet.test.ts` (47), `sekme-katalogu.test.ts` (27), `hizli-eylemler-katalog.test.ts` (30), `notifications/satir-katalogu.test.ts` (19), `ui/layout`, `ui/sidebar`, `ui/kabuk-bildirim`, `components/app-shell`, `komut-kutusu`, `komut-kutusu-mantik`, `routes/gallery.test.tsx` (kapıyı kendi sahte yönlendiricisinde kuruyor, 4 anma) |
| e2e | öğretmen / muhasebe hesabıyla yürüyen 10 spec: `davet-giris`, `disa-aktarim`, `gorusme-notlari`, `komut-kutusu`, `mazeret-kaydi`, `muhasebe`, `operasyon`, `saglik-kayit`, `yardim-merkezi`, `yeni-menusu`; `davet-giris` ve `komut-kutusu` öğretmeni Hesaplar sayfası + davet bağlantısıyla kuruyor (Y4-9c'ye dek o akış canlı) |
| Araç | `scripts/ui-tarama.mjs` `ROLLER`: `ogretmen`, `muhasebe`, `veli` (veli rotaları Y4-9a'da silindi) |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Kapsam:** yalnız yukarıdaki kanıt satırları. Y4-9c kümesine (giriş rol kartları, `use-giris-rol-kontrolu`,
  `RoleBadge`, Hesaplar ve Davetler, `/invite/:token`, davet işlevleri, onboarding davet adımı) DOKUNULMAZ.
- **F2 — Tek kapı:** `guards.tsx`e `RequireYonetim` eklenir; `router.tsx`te `RequireOrg` ile `AppShell` ARASINA girer.
  Rol `owner` ya da `admin` ise çocuk rota çizilir; başka her durumda (öğretmen, muhasebe, veli, rol çözülemedi) kabuk
  ÇİZİLMEDEN tam sayfa durum çizilir: başlık **"Bu hesap türü artık kullanılmıyor"**, açıklama **"Öğretmen, muhasebe
  ve veli hesapları bu uygulamada kapatıldı. Bilgi için okul yönetimine başvurun."**, tek eylem **"Çıkış yap"** (çıkış
  sonrası `/login`). Yönlendirme YOK (Y4-9a F2 gerekçesi: `/no-organization` döngü kurar). `/settings/hesabim` ve
  `/help` de bu kapının arkasındadır. `RequireStaff`, `RequireNotAccounting` ve `VeliHesabiKapali` silinir; rota yolları
  ve sırası değişmez (yalnız sarmalayıcı düzeyler düzleşir). Metin anahtarı `ROTA_METIN.veliHesabi` →
  `ROTA_METIN.kapaliHesap`. Yükleniyor durumunda öbür kapılarla aynı kalıp (`useKapiYukleniyor`, `null`).
- **F3 — İmzalar değişmez:** `navAgaciSec(rol, can)`, `hizliEylemleriSec(rol, can)`, `grupSekmeleri(grup, rol, can)`,
  `ilkErisilebilirSekme`, `tumSekmeHedefleri`, `satirTanimlariniOlustur(rol)`, `zilSatirlari(rol, veri)` aynı imzayla
  kalır; `owner` / `admin` dışı rol (tanımsız dahil) için BOŞ sonuç döner (fail-closed). Sayfalar değişmez.
- **F4 — Sayfa içi denetimler Y5'e kalır:** 11 sayfadaki tek satırlık `role === 'accounting'` denetimi, sayfalardaki
  `role === 'parent'` dalları ve `can()` dalları DOKUNULMAZ (K-Y4-6; `tests/routes` altındaki 51 dosya da öyle).
- **F5 — Muhasebe veri yolu kalkar:** `accounting_children_list` çağıran arayüz kodu (dar öğrenci listesi, aidat
  ekranının muhasebe dalı) silinir; işlevin kendisi veritabanında kalır (Y4-10 / Y5). `reminders/api.ts`teki çağrı
  YALNIZ muhasebe rolünde erişilebiliyorsa silinir; yönetici de kullanıyorsa kalır ve raporlanır (P2 ölçer).
- **F6 — Yardım tek katalog:** `konular-ogretmen.ts` ve `konular-muhasebe.ts` silinir; `roller` alanı, `YardimRol`,
  `YARDIM_ROLLERI`, `rolKonulari` / `rolGruplari` / `rolSss` kalkar; katalog parametresiz okunur (`yardimKatalogu()`).
  "Çözülmedi mi?" kartı kalkar (yönetim zaten görmüyordu). Konu sayısı 48, sık sorulan 7 — içerik DEĞİŞMEZ.
  **Koşu içi düzeltme (lider kusuru, 2026-11-24):** sık sorulan sayısı 6'dır, 7 değil — lider sayımı bir YORUM
  satırındaki `roller:` örneğini de saymıştı (P3 ölçtü; HEAD'de `sss-yonetici-1 … -6`). İçerik değişmedi; kartta "7"
  geçen her yer 6 okunur.
- **F7 — e2e:** `muhasebe.spec.ts` silinir. Öğretmen / muhasebe testleri silinir: `komut-kutusu` (öğretmen),
  `gorusme-notlari` (öğretmen yetkisiz), `mazeret-kaydi` (öğretmen yetkisiz), `yardim-merkezi` (iki öğretmen testi),
  `yeni-menusu` (muhasebe). `disa-aktarim`in öğretmen "Personel — CSV" testi kurucuya çevrilir. `operasyon` ve
  `saglik-kayit`te öğretmen adımları kurucu hesabına taşınır. `davet-giris` Y4-9c'ye dek durur; sonu değişir: davet
  kabul → giriş → kapalı hesap ekranı. Yeni `e2e/kapali-hesap.spec.ts`: seed'deki öğretmen, muhasebe ve veli hesabı
  ayrı ayrı girer → kapalı ekran, menü yok, doğrudan `/children` adresi de aynı ekran, "Çıkış yap" → `/login` (salt
  okur). Spec sayısı 32 → 32.
- **F8 — Dokunulmaz:** `supabase/**`, `packages/**`, `emails/**`, seed, `src/features/auth/**`, `components/ui/role-badge.tsx`,
  `routes/settings/**`, `routes/auth/**`, `features/staff/**`, `features/guardians/**`, `features/privacy/**`,
  `features/audit/**`, F4'teki sayfa içi denetimler.
- **F9 — Liste dışı test dosyası (ÖNCEDEN ONAYLI istisna; onay bu kartla alınır):** Y4-9a'da üç kez koşu, listede
  olmayan bir test dosyası yüzünden durdu. Bu kartta: bir paket, KENDİ sildiği / değiştirdiği dışa aktarımı ithal eden
  ya da kaldırdığı rol davranışını sınayan, listede olmayan bir `tests/**` dosyasıyla karşılaşırsa durmaz — yalnız o
  iddiaları uyarlar ya da siler, başka iddiaya dokunmaz ve raporda dosyayı, satırları ve gerekçeyi yazar; lider
  kullanıcıya adım özetinde bildirir. Liste dışı `src/**`, `e2e/**` ya da belge dosyası için kural değişmez: DUR ve sor.

## Silme listesi (birebir — 8 dosya)

- Kaynak (5): `src/features/dashboard/components/muhasebeci-bloklari.tsx`, `src/features/children/muhasebe-api.ts`,
  `src/features/children/components/muhasebe-liste.tsx`, `src/features/help/icerik/konular-ogretmen.ts`,
  `src/features/help/icerik/konular-muhasebe.ts`
- Test (2): `tests/features/muhasebe-api.test.ts`, `tests/features/children/muhasebe-liste-kart.test.tsx`
- e2e (1): `e2e/muhasebe.spec.ts`

Yeni dosya (1): `e2e/kapali-hesap.spec.ts`.

## Paketler arası arayüz (önceden sabit)

- **Sıra:** P1 → (P2 ‖ P3 ‖ P4 hazırlık) → P4 koşuları. P1 bitip lider `tsc` almadan öbürleri açılmaz. P4, P2 / P3
  ile birlikte açılır ama tam vitest ve e2e'yi lider "build hazır" yazana dek koşmaz.
- **F3 imzaları** P2 / P3 / P4'ün dayandığı tek sözleşmedir; P1 onları değiştirmez.
- **Yarım bırakma kuralı (Y4-9a kalıbı):** P1, başka paketin dosyasının (P2: pano, aidat, çocuk listesi, hatırlatma;
  P3: yardım; P4: e2e) hâlâ ithal ettiği bir dışa aktarımı kaldırırsa `tsc` kırılır — o adı BIRAKIR ve raporlar; lider
  P2 / P3 bitince P1'e geri gönderir.
- **Beklenen ara kırmızılar (P1 sonrası, P2 / P3 kapatır):** `tests/features/dikkat-href-senkron.test.tsx`,
  `tests/routes/dashboard.test.tsx` (P2); `tests/features/yardim-icerik.test.ts`, `tests/routes/help.test.tsx` (P3).
- `components/layout/messages.ts` (NAV / LAYOUT sözlükleri) yalnız P1'indir; P2 / P3 yetim etiket görürse bildirir.

## Paketler (dosyalar çakışmaz; yollar `apps/web/` altında)

### P1 — Tek kapı + kabuk rol dalları · efor `high`

**Değişir (tam liste):** `src/routes/guards.tsx`, `src/routes/router.tsx`, `src/routes/route-messages.ts`,
`src/components/layout/nav-items.ts`, `nav-aktiflik.ts`, `hizli-eylemler-katalog.ts`, `sekme-katalogu.ts`,
`topbar.tsx`, `komut-kutusu.tsx`, `komut-kutusu-mantik.ts`, `messages.ts` (yalnız yetim kalan etiketler),
`src/features/notifications/satir-katalogu.ts` · testler: `tests/routes/guards.test.tsx`,
`tests/routes/gallery.test.tsx` (yalnız kapıyı kuran testler), `tests/routes/eski-yol-yonlendirme.test.tsx`,
`tests/nav-items-ozet.test.ts`, `tests/ui/layout.test.tsx`, `tests/ui/sidebar.test.tsx`,
`tests/ui/kabuk-bildirim.test.tsx`, `tests/components/app-shell.test.tsx`,
`tests/components/hizli-eylemler-katalog.test.ts`, `tests/components/sekme-katalogu.test.ts`,
`tests/components/komut-kutusu.test.tsx`, `tests/components/komut-kutusu-mantik.test.ts`,
`tests/features/notifications/satir-katalogu.test.ts`, `tests/appshell-lazy-guard.test.ts`,
`tests/h1-parite-guard.test.ts` (yalnız sayım / liste iddiası)

**İş:** F2, F3. Önce testler yazılır ve KIRMIZI görülür. Menü ağaçlarında, eylem dizilerinde, sekme kataloğunda, zil
kataloğunda ve üst çubukta öğretmen / muhasebe / veli dalları silinir; yönetim dalının çıktısı (menü 21 öğe, "Yeni" 15
eylem, zil satırları, sekme sıraları) BİREBİR aynı kalır. `sidebar.tsx`e dokunulmaz (rol rozeti Y4-9c).

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/routes/guards.test.tsx tests/routes/gallery.test.tsx tests/routes/eski-yol-yonlendirme.test.tsx tests/nav-items-ozet.test.ts tests/ui tests/components tests/features/notifications tests/appshell-lazy-guard.test.ts tests/h1-parite-guard.test.ts`
  → 0 başarısız. Yeni iddialar (önce KIRMIZI): `RequireYonetim` öğretmen / muhasebe / veli rolünde F2 başlığını ve
  "Çıkış yap"ı çizer, çocuk rotayı ÇİZMEZ, yönlendirme YAPMAZ, düğme `signOut` çağırır · kurucu ve yönetici rolünde
  çocuğu çizer · yükleniyorken `null` · uygulama yönlendiricisinde öğretmen rolüyle `/settings/hesabim` ve `/help` de
  F2 başlığını verir ve `nav` çizilmez · `navAgaciSec`, `hizliEylemleriSec`, `grupSekmeleri`, `zilSatirlari` üç rol ve
  `undefined` için boş döner · yönetim menüsü 21 öğe, "Yeni" 15 eylem (mevcut sayım iddiaları DEĞİŞMEDEN geçer).
- `grep -rnE "<Require(Staff|NotAccounting)\b|function Require(Staff|NotAccounting)\b|VeliHesabiKapali|veliHesabi" src tests`
  → 0 satır.
- `grep -rnE "OGRETMEN_(PORTAL_OGELERI|KATEGORILER|HIZLI_EYLEMLER)|MUHASEBE_(PORTAL_OGELERI|KATEGORILER|HIZLI_EYLEMLER)|GRUP_ROLLERI" src tests`
  → P1'in KENDİ dosyalarında 0 satır. Ölçülen paket dışı eşleşmeler (dokunulmaz, raporlanır): P3'ün sileceği
  `konular-ogretmen.ts` ve `konular-muhasebe.ts` yorumları, P2'nin `dikkat-gerektirenler.tsx` yorumu. Yarım bırakma
  kuralıyla bırakılan ad varsa raporda tek tek, tüketen dosyasıyla.
- `npx eslint src/routes src/components/layout src/features/notifications` → 0 hata.

### P2 — Pano + muhasebe veri yolu · efor `high` · P1'den SONRA

**Silinir:** `src/features/dashboard/components/muhasebeci-bloklari.tsx`, `src/features/children/muhasebe-api.ts`,
`src/features/children/components/muhasebe-liste.tsx`, `tests/features/muhasebe-api.test.ts`,
`tests/features/children/muhasebe-liste-kart.test.tsx`

**Değişir (tam liste):** `src/routes/dashboard.tsx`, `src/features/dashboard/components/dikkat-gerektirenler.tsx`,
`kampus-kirilimi.tsx`, `rol-banner.tsx` (yalnız `RolBannerAile` tipi daralırsa; dosyada rol mantığı yok),
`src/features/dashboard/messages.ts`, `src/features/fees/api.ts`,
`src/features/fees/components/generate-invoices-dialog.tsx`, `src/features/fees/disa-aktarim.ts`,
`src/features/fees/messages.ts`, `src/routes/fees/index.tsx`, `src/routes/children/index.tsx`,
`src/features/children/messages.ts` (yalnız dar listenin sözlük bloğu), `src/features/reminders/api.ts` ve
`src/features/reminders/messages.ts` (F5 koşuluyla) · testler: `tests/routes/dashboard.test.tsx`,
`tests/features/dikkat-href-senkron.test.tsx`, `tests/features/dashboard/kampus-kirilimi.test.tsx`,
`tests/features/dashboard/kampus-kirilimi-kart.test.tsx`, `tests/features/fees-api.test.ts`,
`tests/features/fees-disa-aktarim.test.ts`, `tests/routes/fees-index.test.tsx`, `tests/routes/fees-kart.test.tsx`,
`tests/routes/children-list.test.tsx`, `tests/features/reminders-api.test.ts`

**İş:** F5. Panoda `isParent` / `isTeacher` / `isAccounting` dalları kalkar; kurucu ve yöneticinin gördüğü 12 blok,
sıraları ve `data-pano-blok` kimlikleri BİREBİR aynı kalır (koşulsuz çizilen blok koşulsuz yazılır). Selamlama bandı
tek ailedir. Aidat ekranında, fatura üretme penceresinde ve dışa aktarmada `isAccounting` parametresi / prop'u kalkar;
yönetim yolunun sorguları, filtreleri ve çıktıları değişmez. Çocuk listesinde dar muhasebe listesi kalkar.

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata (P3 / P4'ün yarım işinden gelen hata raporlanır, dokunulmaz).
- `npx vitest run tests/routes/dashboard.test.tsx tests/features/dashboard tests/features/dikkat-href-senkron.test.tsx tests/features/fees-api.test.ts tests/features/fees-disa-aktarim.test.ts tests/routes/fees-index.test.tsx tests/routes/fees-kart.test.tsx tests/routes/children-list.test.tsx tests/features/reminders-api.test.ts`
  → 0 başarısız. Kurucu panosunun 12 blok sırası iddiası DEĞİŞMEDEN geçer; öğretmen / muhasebe pano iddiaları silinir.
- `grep -rnE "isAccounting|isTeacher|isParent|useMuhasebeOgrencileri|MuhasebeCocukListesi|HizliBaglantilar|OGRETMEN_SATIRLARI|muhasebeSinifSecenekleri" src tests`
  → P2'nin KENDİ dosyalarında 0 satır (yorumlar dahil — kendi dosyandaki bayat yorum düzeltilir;
  `dikkat-gerektirenler.tsx`teki `OGRETMEN_KATEGORILER` yorumu da). Ölçülen tek paket dışı eşleşme P1'in
  `tests/routes/guards.test.tsx` yorumudur (P1 düzeltir; kalırsa raporla).
- `grep -rnE "rpc\('accounting_children_list'" src` → 0 satır; F5 koşuluyla `reminders/api.ts` kaldıysa 1 satır ve
  raporda yöneticinin o yola hangi ekrandan ulaştığı yazılır.
- `npx eslint src/routes/dashboard.tsx src/features/dashboard src/features/fees src/routes/fees src/routes/children src/features/children src/features/reminders`
  → 0 hata.

### P3 — Yardım tek katalog · efor `medium` · P1'den SONRA

**Silinir:** `src/features/help/icerik/konular-ogretmen.ts`, `src/features/help/icerik/konular-muhasebe.ts`

**Değişir (tam liste):** `src/features/help/icerik/katalog.ts`, `tipler.ts`, `sss.ts`, `konular-yonetici.ts` (yalnız
`roller` alanı), `src/features/help/api.ts`, `src/features/help/messages.ts`,
`src/features/help/components/yan-sutun.tsx`, `konu-listesi.tsx` (yalnız rol parametresi taşıyorsa),
`src/routes/help.tsx` · testler: `tests/features/yardim-icerik.test.ts`, `tests/features/help-api.test.ts`,
`tests/routes/help.test.tsx`, `tests/design-guard.test.ts` (yalnız kendi silinen dosyalarının liste satırı)

**İş:** F6. Konu ve sık sorulan METİNLERİ değişmez (48 / 7). Kapsam bekçisi (`yardim-icerik.test.ts`) tek menü ağacına
karşı ölçer: yönetim menüsündeki her yol ve erişilebilen her ayar sayfası bir konuda geçer.

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata (P2 / P4'ün yarım işi raporlanır).
- `npx vitest run tests/features/yardim-icerik.test.ts tests/features/help-api.test.ts tests/routes/help.test.tsx tests/design-guard.test.ts`
  → 0 başarısız (sayım eşikleri P4'ündür: yalnız dosya sayısı eşiğinden gelen kırmızı raporlanır, dokunulmaz). Yeni
  iddialar (önce KIRMIZI): katalog 48 konu ve 7 sık sorulan döndürür · `ogretmen-` / `muhasebe-` önekli konu ve
  `sss-ogretmen-` / `sss-muhasebe-` satırı yok · yan sütunda "Çözülmedi mi?" kartı çizilmez.
- `grep -rnE "YardimRol|YARDIM_ROLLERI|rolKonulari|rolGruplari|rolSss|roller:" src/features/help src/routes/help.tsx tests/features/yardim-icerik.test.ts tests/features/help-api.test.ts tests/routes/help.test.tsx`
  → 0 satır.
- `npx eslint src/features/help src/routes/help.tsx` → 0 hata.

### P4 — e2e + bekçi sayımları + araç + belgeler · efor `medium` · P2 / P3 ile birlikte açılır, koşuları sonda

**Silinir:** `e2e/muhasebe.spec.ts` · **Yeni:** `e2e/kapali-hesap.spec.ts`

**Değişir (tam liste):** `e2e/davet-giris.spec.ts`, `e2e/disa-aktarim.spec.ts`, `e2e/gorusme-notlari.spec.ts`,
`e2e/komut-kutusu.spec.ts`, `e2e/mazeret-kaydi.spec.ts`, `e2e/operasyon.spec.ts`, `e2e/saglik-kayit.spec.ts`,
`e2e/yardim-merkezi.spec.ts`, `e2e/yeni-menusu.spec.ts`, `e2e/helpers/kurulum.ts` (yalnız tüketicisi kalmayan
yardımcılar), `scripts/ui-tarama.mjs` (`ROLLER`den `ogretmen`, `muhasebe`, `veli` çıkar; kullanım yorumu güncellenir),
`scripts/buton-tarama.mjs` (yalnız aynı rol tanımını taşıyorsa), tam vitest'te kırmızı kalan bekçi testleri (yalnız
sayım / liste iddiası), depo kökünde `teknik-mimari.md` (§13 ve §19 HARİÇ), `docs/route-redirects.md` (yalnız kapı
adlarını anan cümleler)

**İş:** F7. `operasyon` izin talebi adımı kurucu hesabıyla aynı ekrandan yürür; ekran yöneticiye bu yolu sunmuyorsa
DUR ve lidere sor. Çıkarılan her test ve adım raporda tek satır: "ne ölçüyordu → şimdi nerede ölçülüyor /
ölçülmüyor". Çıplak `page.getByText` yok (kapsamlı locator). `teknik-mimari.md`: tek kapı (`RequireYonetim`), kalkan
iki kapı, tek menü / eylem / zil / pano / yardım kataloğu, muhasebe dar listesi; veritabanı ve Y4-9c devirleri yazılır.

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata · `npx vitest run` (tam, arka planda, çıktı dosyaya) → 0 başarısız (rapor: dosya / test
  sayısı eski 407 / 7 555 → yeni; güncellenen her eşik eski → yeni ve gerekçe).
- Lider "build hazır" yazdıktan sonra:
  `npx playwright test --config=e2e/playwright.config.ts kapali-hesap davet-giris komut-kutusu disa-aktarim gorusme-notlari mazeret-kaydi operasyon saglik-kayit yardim-merkezi yeni-menusu tek-kabuk`
  → 0 failed (rapor: spec başına test sayısı eski → yeni).
- `ls e2e/*.spec.ts | wc -l` → 32.
- `grep -rlE "demo-ogretmen|muhasebe-a@|demo-veli" e2e` → yalnız `e2e/kapali-hesap.spec.ts` (yardımcı dosyada sabit
  kalıyorsa raporda gerekçesiyle).
- Depo kökünde `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0 ·
  `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` → `isaretsiz` 0.
- `npx eslint e2e scripts` + dokunulan bekçi dosyaları → 0 hata.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  F9 dışında başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read) — `sed` / betik YOK; yeni dosya Write ile. Silme yalnız kartın silme
  listesindeki dosyalar için ve yalnız `git rm` ile; silmeden önce dosyanın dışa aktarımlarını ve kalan tüketicilerini
  ölç — tüketici varsa DUR ve sor.
- Commit, dal, push, `git stash`, `git checkout --`, `git restore`, `npm install`, `npm run build`, veritabanı komutu
  YOK. e2e ve tam vitest yalnız P4. `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n sözlüğünden; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama /
  komşu kod "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz bıraktığı ithal / değişken / metin anahtarı silinir;
  kendi değiştirdiğin dosyadaki bayatlayan yorum düzeltilir. F8'de sayılanlara DOKUNULMAZ.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz — seed ve e2e'deki demo hesap sabitleri dahil
  (`scripts/ui-tarama.mjs` ve e2e farklarını rapora ham yapıştırma); `.env` dosyaları okunmaz.
- Rapor: silinen + değişen dosyalar (tam liste) · her kabul ölçütü için komut + çıktı özeti · F9 ile dokunulan liste
  dışı test dosyaları · kararlar ve varsayımlar · "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Kapı deliği:** yönetim dışı bir rol kabuğun herhangi bir parçasını (menü, üst çubuk, zil, komut kutusu, Hesabım,
   Yardım) görmesin → P1 yönlendirici testi + lider tarayıcıda üç demo hesapla `/`, `/children`, `/settings/hesabim`,
   `/help` (ekran görüntüsü 1280 ve 375).
2. **Yönetim görünümü değişmesin:** menü 21, "Yeni" 15, pano 12 blok, zil satırları, sekme sıraları, aidat ekranı
   sorguları → mevcut sayım iddiaları değişmeden geçer; e2e `tek-kabuk`, `aidat-belge`, `aidat-kalemler`; `ui:tara`.
3. **Aidat ekranında sessiz bozulma:** `isAccounting` sökülürken yönetim yolunun sınıf filtresi, fatura üretme
   penceresinin çocuk listesi ya da dışa aktarma satırları değişmesin → P2 testleri + lider `/fees` turu (sınıf
   filtresi, "Fatura Üret" penceresi, Excel dışa aktarma).
4. **Sahte yeşil e2e:** öğretmen adımı kurucuya taşınan senaryo gerçekten aynı şeyi ölçüyor mu → lider `operasyon`,
   `saglik-kayit`, `disa-aktarim` farkını adım adım okur.
5. **Yarım bırakılan ad:** P1'in "yarım bırakma kuralı"yla bıraktığı dışa aktarım koşu sonunda yetim kalmasın → lider
   P1 raporundaki her adı P2 / P3 sonrası yeniden arar ve P1'e geri gönderir.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ dört paket listesi (silinen 8, yeni 1; F9 dosyaları raporla birebir)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `git diff --stat -- supabase packages emails` → boş · `package.json` / `package-lock.json` değişmedi
- [x] `db reset` + P4 e2e + lider ayrıca: `temel-akis`, `aidat-belge`, `aidat-kalemler`, `kayit-belgesi-pdf`,
      `ayarlar-yonlendirme`
- [x] Tarayıcı turu: Review Focus 1 ve 3; kurucu menüsü / panosu / Yardım Merkezi (zil açılıp bakılmadı — satır
      kataloğu vitest'te ölçülüyor)
- [x] `ui:tara -- --rol=yonetici --w=375,1280` temiz
- [x] 5 satırlık özet → kullanıcı onayı ("Commit et", 2026-11-24) → tek commit:
      `feat(yerel): uygulamaya yalnız yönetim girer — tek rol kapısı; öğretmen ve muhasebe dalları kalktı (Y4-9b)`

## Koşu kaydı (2026-11-24)

**Düzen:** lider Fable 5.2 (efor `high`), dört işçi Opus 5.5 (P1, P2 `high`; P3, P4 `medium`), her biri `start_session`
ile ayrı oturum, aynı klasör ve `dev` dalı. Sıra: P1 → (P2 ‖ P3 ‖ P4 evre A) → P4 evre B. Geri gönderim: P1 ×1 (iki
bayat yorum), P2 / P3 / P4 ×0. **F9 istisnası hiç kullanılmadı**; koşu hiçbir yerde liste dışı dosya yüzünden durmadı.
Kullanıcıdan iki ileti gerekti (kart onayı, "Devam et").

**Sonuç (lider ölçümü):**

| Ölçüm | Taban (`a21c86d1`) | Y4-9b sonrası |
|---|---|---|
| Çalışma ağacı | — | 8 silme (5 kaynak + 2 test + 1 e2e) · 1 yeni e2e · 77 değişen dosya · `supabase/`, `packages/`, `emails/`, `package*.json` değişmedi |
| `tsc --noEmit` · `npm run lint` | 0 hata · temiz | 0 hata · temiz |
| vitest (tam) | 407 dosya / 7 555 test | 405 dosya / 7 491 test, 0 başarısız |
| build · `check:bundle` · `check:headers` | 252,66 KB | 252,63 KB (bütçe 296) · ikisi de geçti |
| e2e spec sayısı | 32 | 32 (`muhasebe` silindi, `kapali-hesap` eklendi) |
| e2e (P4 listesi 11 spec + `temel-akis`, `aidat-belge`, `aidat-kalemler`, `kayit-belgesi-pdf`, `ayarlar-yonlendirme`) | — | 30 / 30 |
| `ui:tara` yönetici, 375 / 1280 | — | 52 rota · yatay taşma 0 · h1≠1 0 · kırpılan eylem 0 · başlık atlaması 4 (Y4-8'den beri aynı dört rota) |
| `tablo-tara` · `satir-atif-tara --belgeler` | — | çıkış 0 · `isaretsiz` 0 |
| pgTAP · işlev sayısı · EF | 120 / 5 515 · 211 · 18 | ölçülmedi — veritabanı ve sunucu programı değişmedi |

**Tarayıcı turu (gerçek build, `localhost:4173`):** öğretmen, muhasebe ve veli demo hesabı ayrı ayrı girdi; `/`,
`/children`, `/fees`, `/settings/hesabim`, `/help` adreslerinin HEPSİNDE yalnız "Bu hesap türü artık kullanılmıyor"
başlığı ve "Çıkış yap" var — `navigation` 0, `banner` 0, menü bağlantısı 0, adres değişmiyor, konsol hatası 0; 1280 ve
375 px'te yatay taşma yok; "Çıkış yap" `/login`e varıyor (Y4-9a'daki veli menüsü kusuru kapandı). Kurucu: menü 21
öğe; pano blokları `selamlama, dikkat, yoklama-karti, gorevler, raporsuz-sinif, aidat, sayaclar, kura, finans, servis,
duyurular` (12. blok `kampus-kirilimi` tek kampüste koşul gereği çizilmez); Yardım Merkezi açılıyor, "Çözülmedi mi?"
kartı yok; `/messages` → `/meeting-notes`. Aidat ekranı (Review Focus 3): sınıf süzgeci "Lale" → 0 satır, "Papatya" →
3 satır (seed'deki üç fatura Papatya'da; istek `children!inner` + sınıf eşitliğiyle 200 dönüyor — yönetim yolu
değişmemiş); "Fatura Üret" penceresi plan, vade, sınıf ve öğrenci alanlarıyla açılıyor.

**Bekçi eşikleri (P4; iddia aynı, eşik ölçülen değere indi):** `abonelik-kalinti-bekcisi` 579 → 574 ·
`sentry-import-bekcisi` 579 → 574 · `yardim-icerik` ithal sınırı (iki test) 579 → 574 · `satir-atif-bekcisi`
1084 → 1077 · `e2e-fikstur-deseni` 4 → 3. P3 ayrıca kendi bekçisinde "en az 60 konu" iddiasını "tam 48 konu"ya,
kategori sigortasını 58 → 47'ye çekti (öğretmen ve muhasebe konuları kalktı).

**e2e'de ölçümü kalkan adımlar (P4 çizelgesi):** muhasebe menüsü ve dar listesi (özellik kalktı) · öğretmenin komut
kutusunda yetkisiz bölümleri görmemesi, Görüşme Notları ve Mazeret Kayıtları yetkisiz ekranı (yerine `kapali-hesap`) ·
öğretmenin kendi izin listesinde "Onaylandı" görmesi · muhasebe "Yeni" menüsünden "Gider Ekle" formunun açılması
(kurucunun 15 eylemli menüsü ölçülüyor, bu bağlantının formu açtığı artık e2e'de ölçülmüyor) · davetli öğretmenin
yalnız kendi sınıfını görmesi (RLS sınırını pgTAP ölçüyor). Öğretmenin Personel CSV'si, Devam sekmesi ve ilaç kaydı
adımları kurucu hesabına taşındı.

**İşçi kararları (lider okudu, kabul etti):** `DikkatGerektirenler`in `rol` prop'u tümüyle kalktı (kurucu / yönetici
ayrımı yoktu) · `RolBannerAile` yalnız `'natural'` · `fetchInvoicesPage` dört parametre alıyor (muhasebe seçenek
nesnesi kalktı) · eksik çocuk adını muhasebe listesinden tamamlayan yardımcı kalktı (yönetimde sonuç aynı: görünmeyen
çocuk "arşivli" yer tutucusuyla yazılır) · `reminders/api.ts`teki `accounting_children_list` çağrısı KALDI (F5 koşulu:
Aidatlar › Hatırlatmalar ekranında yönetici de o yoldan geçiyor) · `komut-kutusu-mantik.ts`,
`components/layout/messages.ts` etiketleri, `konu-listesi.tsx`, `design-guard.test.ts` değişmedi (gerek çıkmadı).

**Lider kusurları (kart yazımından):**

1. Sık sorulan sayısı 7 yazıldı, doğrusu 6 — sayım bir yorum satırındaki `roller:` örneğini de saymıştı (P3 buldu).
2. Kanıt tablosu "pano 12 blok" derken `kampus-kirilimi`nin koşullu olduğunu yazmadı (tek kampüste 11 çizilir).

**Dersler (kart yazımı için):**

- "Önce kapıyı kur, sonra ulaşılamayan dalı sil" sırası işledi: P1'den sonra üç paket çakışmadan paralel koştu.
- İmzaları sabit tutma kararı (F3) dalgayı kesti: 16 sayfa ve onların testleri hiç değişmedi.
- Kabul aramalarını "paketin KENDİ dosyalarında 0 satır" diye yazmak ve paket dışı bilinen eşleşmeleri önceden
  listelemek, Y4-9a'daki "yorumları sayan arama" duruşlarını tümüyle önledi.
- e2e işçisini iki evreli açmak (evre A: senaryo + belge; evre B: lider "build hazır" yazınca vitest + e2e) bir
  kullanıcı iletisi kazandırdı ve bekleme süresini doldurdu.
- Sayım yaparken `grep -c` yorum satırlarını da sayar; karta yazılan her sayı kod satırına daraltılmış aramayla
  (`^\s+id:` gibi) ölçülür.
- Koşullu çizilen blok, sayım iddiasına koşuluyla birlikte yazılır.

## Sonraki kartlara devirler

- Y4-9c: giriş rol kartları + `use-giris-rol-kontrolu` (`RequireOrg` içindeki çağrı dahil), `RoleBadge`, Hesaplar ve
  Davetler, `/invite/:token`, onboarding davet adımı, veli daveti (Veliler / çocuk detayı), `accept-invite` programı
  (EF 18 → 17), `emails/davet.html`, `e2e/davet-giris.spec.ts`.
- Y4-10: `accounting_children_list` ve veliye / öğretmene özgü işlevler; `PendingCounts` tipindeki rol anahtarları.
- Y5: sayfa içi rol ve `can()` dalları (F4), üyelikler, seed'deki demo hesaplar (`kapali-hesap.spec.ts` onlarla
  birlikte kalkar).
- Y4-11: bayat yorum süpürmesi (24 dosyada `RequireStaff` anan yorumlar dahil).

**Koşudan çıkan ek devirler (2026-11-24):**

- Y4-9c: yardım konularının metni kalkan şeyleri anlatıyor — `yonetici-veliler` ("Portala davet et", veli portalı
  erişimi), `yonetici-hesaplar` (personel daveti, rol değiştirme), `yonetici-ayarlar` ("personel davetleri").
- Y4-10: `reminders/api.ts`teki `accounting_children_list` çağrısı (işlev düşerse yönetim yolu yeniden yazılır).
- Y4-11: `components/layout/messages.ts`te tüketicisi olmayan `oge.ilacTakibi` ve `oge.gelisim` etiketleri ·
  `tests/features/fees-api.test.ts`te "(owner/admin/teacher davranışı DEĞİŞMEZ)" başlığı · `e2e/aidat-kalemler.spec.ts`
  yorumu silinen `muhasebe.spec.ts`i anıyor · `scripts/ui-tarama.mjs` ve `scripts/buton-tarama.mjs` yönetici rota
  listesinde yönlendirmeye dönen `/messages` (ve `buton-tarama`da `/portal/parent`) duruyor.
- Ayrı iş (bu koşudan değil): aidat ekranında süzgeç sonucu boşken "Henüz fatura yok" boş durumu çıkıyor; süzgeçli
  boş sonuç için ayrı metin yok.

## Onay

- [x] Rol kapısı kararı ("Tek kapalı ekran") ve kapsam kararı ("İkiye böl": Y4-9b / Y4-9c) — 2026-11-24
- [x] Paket kartı (dört paket, silme listesi, kabul ölçütleri, F1–F9 — F9 önceden onaylı istisna dahil) — 2026-11-24
      "Onaylıyorum"
