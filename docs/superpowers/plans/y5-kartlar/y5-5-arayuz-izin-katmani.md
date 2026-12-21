# Y5-5 — Arayüz izin katmanı (1. koşu): kabuk ve üç sayfa kümesi

> **DURUM: ONAYLANDI 2026-12-07 (kullanıcı: "Onaylıyorum" — kart, K-Y5-15 (a), K-Y5-16 (a)) — KOŞU BİTTİ 2026-12-08: dört paket lider kabulünden geçti (124 dosya; vitest 398 / 7 245, pgTAP 115 / 4 918, e2e 57 / 57); commit kullanıcı onayını bekliyor. Sıradaki koşu Y5-5b (118 dosya + çekirdek söküm).**

**Yürütme:** CLAUDE.md "Çalışma düzeni". Lider (Fable 5.2, efor `high`) kod yazmaz; dört paket Opus 5.5 işçi
oturumlarına gider. İki evre: **Evre A** P1 tek başına; lider P1'i kabul edince **Evre B** P2, P3, P4 aynı anda.
Arayüz işi olduğu için dört brief'e de "`frontend-design` becerisi devrede" yazılır. Agent aracı ve iş akışı yok.

**Hedef (K-Y5-10'un ilk yarısı):** uygulamanın kabuğu (menü, sekme kataloğu, hızlı eylemler, komut kutusu, bildirim
zili) ve üç sayfa kümesi (çocuk dosyası · sınıf, sağlık, takvim, galeri · günlük işleyiş ve Genel Durum) rol ve izin
sormayı bırakır: `usePermission` / `can()` çağrıları, sayfa içi "yetkisiz" dalları, o dalların metinleri, rol sabitli
dallar ve `can()` sonucunu taşıyan değişken ve prop'lar kalkar. Kalan kümeler (para · personel, izin, servis ·
ayarlar, özetler, yardım) ile çekirdek söküm (kanca, izin matrisi, `UnauthorizedState`in "yetkisiz" çeşidi,
`RequireYonetim`, kapalı hesap ekranı, bekçi genişletmesi) **Y5-5b**'dedir.

**Görünür fark:** kurucu hesabı için YOK — kurucuda her `can()` zaten `true`, her "yetkisiz" dalı ulaşılmaz.
Veritabanı, sunucu programı, migration ve tohum değişmez. Tek istisna K-Y5-16'dır (aşağıda).

**Yaklaşım:** önce kabuk (Evre A), sonra sayfalar (Evre B). Sayfalar sekme satırını
`grupSekmeleri(grup, organization?.role, can)` ile kuruyor. P1 bu işleve tek parametreli çağrıyı ekler ve eski üç
parametreli çağrıyı ESKİ DAVRANIŞIYLA çalışır bırakır; böylece Evre A sonunda P1 dışındaki hiçbir sayfa ve hiçbir
test davranış değiştirmez. Evre B'de sayfalar tek parametreli çağrıya geçer; eski çağrı biçimi ve sekmelerdeki izin
alanları Y5-5b çekirdek paketinde silinir.

## Taban

HEAD `58cc1664`, dal `dev`, çalışma ağacı temiz. vitest 398 dosya / 7 349 test · pgTAP 115 / 4 918 · e2e 30 spec
57 / 57 · atlanmış test (`skip` / `todo`) 0.

## Kanıt (lider ölçtü, 2026-12-07; `git grep` ve scratchpad sayım betikleri)

| Olgu | Değer |
|---|---|
| `usePermission` (src) | 59 dosya / 117 satır |
| `can(` (src) | 65 dosya / 115 satır |
| `UnauthorizedState` (src) | 51 dosya / 113 satır |
| `organization?.role` okuması (src) | 37 dosya / 42 satır |
| Rol dışı rol sabiti `'teacher'` / `'parent'` / `'accounting'` | src 16 dosya / 20 satır · tests 69 dosya / 172 satır |
| Sayfa "yetkisiz" durumu (`yetkisiz: {` metin bloğu 36; `const yetkisiz = organization?.role === …` 9 dosya; `enabled: !yetkisiz && …` 24 satır) | src 75 dosya |
| `can()` sonucunu taşıyan prop | `canManage` src 25 dosya / 177 satır, tests 11 dosya / 69 satır · `sozlesmeYetkisi` 5 src + 3 test dosyası · `rolOwnerAdmin` 2 src + 1 test |
| İzin alanı taşıyan kabuk kataloğu | `nav-items.ts` 6 öğe, `sekme-katalogu.ts` 10 sekme, `hizli-eylemler-katalog.ts` 15 eylem |
| Rol / izin parametresi alan kabuk işlevi | `grupSekmeleri`, `ilkErisilebilirSekme`, `tumSekmeHedefleri`, `navAgaciSec`, `hizliEylemleriSec`, `ayarSayfaOgeleri`, `sayfaKaynagi`, `satirTanimlariniOlustur`, `zilSatirlari` |
| Bu işlevleri P1 dışından ÇAĞIRAN kod | yalnız `grupSekmeleri`: 16 sayfa (bu koşuda 6'sı) + `tests/routes/attendance-alerts.test.tsx`; öbürlerinin P1 dışı çağıranı yok (`git grep -lw` ile tek tek ölçüldü) |
| Ayar katalogları (`ayar-rotalari.ts` 7 izinli sayfa, `ayar-gruplari.ts`, `ayar-dizini.ts`, `settings-shell.tsx`) | bu koşuda DOKUNULMAZ — sekiz ayar sayfası ve testleri Y5-5b'de; kabukla tek bağı `komut-kutusu-mantik.ts` içindeki `listelenirMi` çağrısı |
| Sunucu hata kodu çevirisi (`includes('yetkisiz')`, `hatalar.yetkisiz`) | src 26 satır / 25 dosya — KALIR (F2) |
| Yalnız kurucuya açık arayüz dalı (`can('org.audit')`) | bu koşuda 2: `routes/guardians.tsx` (veli listesi dışa aktarma), `routes/classes/detail.tsx` (telefon listesi) + yardım metninde 2 cümle; Y5-5b'de 3 (ayar dizini, KVKK sayfası, erişim kayıtları) |
| İzin katmanı taşıyan dosya toplamı | 237 (sayım betiği 231 + liderin okuyarak eklediği 6); bu koşu 119, Y5-5b 118 |
| Paketler arası prop bağı | `children/detail` → `fee-adjustments-karti` ve `cocuk-evrak-karti`; `kayit-formu-modal` iki sayfaya hizmet ediyor — üçü de P2'de. Prop'u değişen her bileşenin bütün çağıranları kendi paketinde (ithal taramasıyla ölçüldü) |
| Başka koşuda kullanıcısı olan "yetkisiz" metni | `BULTEN_METIN.yetkisiz` (`settings/isleyis/gunluk-akis`), `ATTENDANCE_ALERT_METIN.ayarlar.yetkisiz` (`settings/isleyis/devamsizlik`) — bu koşuda SİLİNMEZ |
| Kullanılmayan mesaj anahtarı bekçisi | yok (anahtar bırakmak testi kırmaz) |

## Kullanıcı kararları (onayda seçilir)

- **K-Y5-15 — Koşunun bölünmesi ve sökümün derinliği.** Aşama planı Y5-5'i tek koşu (4 paket) olarak yazmıştı;
  ölçülen iş 237 dosyadır, tek koşuya sığmıyor.
  - **(a) Önerilen — iki koşu, tam söküm.** Y5-5 (bu kart, 119 dosya) ve Y5-5b (118 dosya). `can()` sonucunu
    taşıyan prop'lar (`canManage`, `sozlesmeYetkisi`, `rolOwnerAdmin` ve benzerleri) alt bileşenlerden de kalkar.
    Koşu sayısı 9 → 10.
  - **(b) İki koşu, sığ söküm.** Yalnız kanca, `can()` ve "yetkisiz" dalları kalkar; alt bileşenlerdeki `canManage`
    türü prop'lar durur, sayfalar onlara sabit `true` geçer. ≈ 40 dosya az; karşılığında hiçbir zaman `false`
    olmayan prop'lar ve "salt-okunur" dalları kodda kalır.

  Kart (a)'ya göre yazıldı. (b) seçilirse F4 ve ilgili kabul ölçütleri düşer, kart yeniden onaya gelir.

- **K-Y5-16 — Kurucu / yönetici ayrımı arayüzde kalksın mı?** İki düğme bugün yalnız kurucuya görünüyor: Veliler'de
  "Dışa aktar" ve sınıf detayında "Telefon listesi" (`can('org.audit')`). Yönetici (`admin`) hesabı yaratan yol
  kalmadı (K-Y5-7), yeni kurulumda tek hesap kurucudur.
  - **(a) Önerilen — ayrım kalkar.** İki düğme koşulsuz görünür; yardım metnindeki "kurucu hesabıyla" ve "yalnız
    kurucu hesabında görünür" ifadeleri sadeleşir. Veritabanında eski bir yönetici satırı varsa o hesap da düğmeyi
    görür; sunucudaki denetim bu koşuda değişmez.
  - **(b) Ayrım korunur.** İki sayfada `organization.role === 'owner'` okuması kalır; K-Y5-10'un "rol okumaları
    kalkar" hedefi bu iki satır için Y5-5b'ye ertelenir.

## Aşama planında düzeltme (bu kartla onaya gelir)

1. Y5-5 ikiye bölünür: **Y5-5** (bu kart) ve **Y5-5b**. Y5-6 ve Y5-7 numaraları değişmez; koşu sayısı 9 → 10.
2. Y5-5b'nin paketleri (kartı o koşu başında yazılır): para (aidat, gelir-gider, hatırlatma, kura) · personel, izin,
   servis · ayarlar (ayar katalogları ve kabuğu dahil), özetler, yardım → ardından çekirdek söküm
   (`hooks/use-permission.ts`, `packages/shared/src/permissions.ts` ve testleri, `UnauthorizedState`in "yetkisiz"
   çeşidi, `RequireYonetim` + kapalı hesap ekranı, `grupSekmeleri`in eski çağrı biçimi ve sekme izin alanları,
   vitrin, `rol-kalinti-bekcisi` genişletmesi, e2e, `teknik-mimari.md`).
3. Plandaki "`rg "usePermission\|UnauthorizedState"` yalnız izinli listede", "`rol-kalinti-bekcisi` kapsamı genişler"
   ve "kapalı hesap ekranı" ölçütleri Y5-5b'nin kapanış ölçütleridir. Bu koşunun ölçütü paket dosyalarında 0'dır.
4. Plandaki dosya sayıları (59 / 51 / 17 / 26) doğrudur ama iş büyüklüğü değildir: türev prop'lar, katalog
   işlevleri ve rol dallı testlerle birlikte 237 dosya.
5. `kapali-hesap.spec.ts` Y5-4'te silindi; plandaki Y5-5 satırından düşer.
6. Bu koşuda e2e dosyası değişmez; tam e2e yine koşulur (uygulama kodu değişiyor).

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Kabuk kataloglarının hedef arayüzü (P1).** `nav-items.ts` ve `hizli-eylemler-katalog.ts` içindeki izin
  alanları kalkar; kabuk işlevlerinden rol ve izin parametreleri çıkar (imzalar "Paketler arası arayüz"de);
  `ilkErisilebilirSekme` silinir. `sekme-katalogu.ts` GEÇİŞ dosyasıdır: izin alanları ve eski çağrı biçimi Y5-5b'ye
  dek durur. Ayar kataloglarına dokunulmaz; `komut-kutusu-mantik.ts` onlara tek satırla bağlanır:
  `listelenirMi(rota, () => true, kampusSayisi)` (geçiş; Y5-5b'de parametre kalkınca sadeleşir). Kampüs sayısı
  süzgeci korunur.
- **F2 — Sunucu hata kodu çevirisi KALIR.** `error.message.includes('yetkisiz')` satırları ve `hatalar.yetkisiz`
  metinleri izin katmanı değil, sunucunun hâlâ fırlattığı bir hata kodunun çevirisidir. Dokunulmaz.
- **F3 — Sayfa "yetkisiz" durumu kalkar.** `if (!can(…)) return <UnauthorizedState …/>`, `const yetkisiz = …` ve
  ona bağlı erken dönüş silinir; `enabled: !yetkisiz && X` → `enabled: X`. Kancaların sırası değişmez; yükleniyor /
  boş / hata durumları ve `if (!organization) return null` satırları yerinde kalır.
- **F4 — `can()` sonucu taşıyan değişken ve prop sonuna kadar izlenir.** Değişken silinir, `true` kolu kalır,
  `false` kolu silinir. Değer bir bileşene prop olarak iniyorsa prop bileşenden de kalkar (bileşenin testi ve vitrin
  örneği aynı pakette). `const x = true` bırakmak ya da prop'a sabit `true` geçmek söküm sayılmaz. Prop'un
  tanımlandığı bileşen paket listesinde değilse işçi durur ve sorar.
- **F5 — Metinler.** `yetkisiz: { baslik, aciklama }` bloğu, `git grep` ile src ve tests içinde hiçbir kullanıcısı
  kalmadıysa silinir; kullanıcısı kalan blok (Kanıt tablosundaki iki anahtar) durur ve raporda adıyla yazılır.
- **F6 — Testler.** Rol dışı kimlikle (`'teacher'`, `'parent'`, `'accounting'`) koşan test ve "yetkisiz durumu
  görünür" testi SİLİNİR; `usePermission` sahteleri kaldırılır. Kurucu kimliğiyle koşan her test KALIR;
  "`canManage=false` iken düğme görünmez" testi silinir, "`canManage=true` iken görünür" testi prop'suz hâliyle
  kalır. Rol tablosu (`it.each`) yalnız yaşayan role iner. `skip` / `todo` YOK. Her test dosyasında önce / sonra
  test sayısı raporlanır; hiçbir test dosyası 0 teste inmez.
- **F7 — Dokunulmayanlar.** `useOrganization` ve `organization.role` alanı, `@shared/roles`, `guards.tsx`,
  `router.tsx`, `hooks/use-permission.ts`, `components/ui/unauthorized-state.tsx`, `packages/shared`,
  `features/settings/**`, `routes/settings/**`, e2e, personel GÖREV türü olarak geçen `'teacher'` (personel
  kaydının alanı; rol değildir), giriş ekranı, hukuki metinler.
- **F8 — Yorumlar.** Dokunulan dosyada söküm yüzünden YANLIŞ kalan yorum (izin kapısını, rol dalını, eski imzayı
  anlatan) düzeltilir ya da silinir; yoruma satır numarası yazılmaz (G107). Listedeki "yalnız yorum" dosyalarında
  başka değişiklik yapılmaz.
- **F9 — Sayım / liste iddiası (CLAUDE.md 2026-11-18 istisnası).** Paketin kabul komutunda adı geçen bir test
  dosyasında yalnız sayım ya da liste iddiası değişecekse yeniden onay gerekmez; lider izni verir, karta not düşer.
- **F10 — Yeni npm paketi, yeni dosya, yeni soyutlama YOK.** Bu koşu yalnız siler ve sadeleştirir.

## Paketler arası arayüz (önceden sabit)

- **P1 → P2 / P3 / P4 — `grupSekmeleri`.** `grupSekmeleri(grup)` grubun bütün sekmelerini katalog sırasıyla, her
  çağrıda yeni dizi olarak döner (`yoklama` 4, `aidatlar` 3, `personel` 2, `kayitKura` 4, `raporlar` 3). İkinci ve
  üçüncü parametre isteğe bağlı olur; üçüncü parametre VERİLDİYSE bugünkü davranış aynen sürer (yönetim dışı rol
  boş dizi, sonra izin süzgeci). `SEKME_GRUPLARI` biçimi ve `SekmeTanimi.izin` alanı değişmez. Evre B sayfaları tek
  parametreyle çağırır.
- **P1 içi yeni imzalar** (P1 dışında çağıranı yok): `navAgaciSec()`, `hizliEylemleriSec()`, `tumSekmeHedefleri()`,
  `ayarSayfaOgeleri(kampusSayisi)`, `sayfaKaynagi(agac, kampusSayisi)`, `satirTanimlariniOlustur()`,
  `zilSatirlari(veri)`; `BildirimRolu` tipi kalkar.
- **P1 → Y5-5b:** `features/settings/**` ve `routes/settings/**` değişmez; `ayar-rotalari.ts` içindeki
  `listelenirMi` / `erisebilirMi` imzaları aynı kalır (`tests/features/yardim-icerik.test.ts` içindeki tek
  `erisebilirMi` çağrısı da yerinde kalır).
- **P4:** `features/announcements/api.ts` içindeki `filterAnnouncementsForRole` silinir; iki çağıranı da
  (`announcements/index`, `dashboard`) P4'tedir. `SablonKutuphanesi`in `role` prop'u kalkar; tek çağıranı
  `announcements/index`tir.
- **P2 / P3 / P4 birbirine:** ortak dosya yok. Başka paketin `messages.ts` dosyasından metin OKUMAK serbesttir;
  başka paketin dosyası değiştirilmez.

## Paketler

### P1 — Kabuk · Evre A · efor `high` · 25 dosya (src 13, test 12; 255 test satırı)

**İş:** F1. Menü ağacı, hızlı eylemler, komut kutusu "Sayfalar" kaynağı ve bildirim zili satırları rol sormadan
kurulur; `usePermission` ve `organization?.role` okumaları bu dosyalardan kalkar (üst çubuk sayacı ve komut
kutusundaki veli / personel araması her zaman etkin). Testlerde rol ve izin tabloları yaşayan duruma iner (F6).
K-Y5-16 (a) seçilirse `konular-yonetici.ts` içindeki iki "kurucu" cümlesi sadeleşir; (b) seçilirse o dosya
listeden düşer.

**Dosyalar:**
`src/components/layout/`: `hizli-eylemler-katalog.ts`, `komut-kutusu-mantik.ts`, `komut-kutusu.tsx`, `messages.ts`
(yalnız yorum), `nav-aktiflik.ts`, `nav-items.ts`, `notification-bell.tsx`, `quick-actions.tsx`,
`sekme-katalogu.ts`, `sidebar.tsx`, `topbar.tsx` · `src/features/notifications/satir-katalogu.ts` ·
`src/features/help/icerik/konular-yonetici.ts` · `tests/components/`: `app-shell.test.tsx`,
`hizli-eylemler-katalog.test.ts`, `komut-kutusu-mantik.test.ts`, `komut-kutusu.test.tsx`, `sekme-katalogu.test.ts`
· `tests/features/`: `notifications/satir-katalogu.test.ts`, `yardim-icerik.test.ts`,
`dikkat-href-senkron.test.tsx` · `tests/nav-items-ozet.test.ts` · `tests/ui/`: `kabuk-bildirim.test.tsx`,
`layout.test.tsx`, `sidebar.test.tsx`

**Kabul (hepsi `apps/web` içinde; "P1 src" = yukarıdaki 13 kaynak dosya):**
1. `git grep -nE "usePermission|UnauthorizedState|organization\??\.role" -- <P1 src>` → 0 satır.
2. `git grep -nE "PermissionKey|IzinKontrol|\bRole\b|BildirimRolu|\bcan\b|'(owner|admin|teacher|parent|accounting)'|\bizin\??: (PermissionKey|'[a-z]+\.)" -- <P1 src, sekme-katalogu.ts hariç>`
   → 0 satır (yorum dahil). `sekme-katalogu.ts` içinde bu desenler yalnız sekme izin alanlarında ve eski çağrı
   biçiminin dalında kalır; raporda satır satır yazılır.
3. `git grep -nw "ilkErisilebilirSekme" -- src tests` → 0 satır (bugün 3 dosya, üçü de P1).
4. `git grep -nE "(navAgaciSec|hizliEylemleriSec|tumSekmeHedefleri|satirTanimlariniOlustur)\([^)]" -- src tests`
   → 0 satır (hepsi parametresiz; yorumlar dahil; bugün 16 dosya, hepsi P1).
5. `git grep -c "listelenirMi(" -- src/components/layout/komut-kutusu-mantik.ts` → 1.
6. `tests/components/sekme-katalogu.test.ts` içinde iddia olarak: tek parametreli çağrı beş grupta 4 / 3 / 2 / 4 / 3
   sekme döner · `grupSekmeleri('yoklama', 'owner', () => false)` yalnız izinsiz sekmeyi (1) döner ·
   `grupSekmeleri('yoklama', undefined, () => true)` boş döner (eski çağrı biçiminin kanıtı).
7. `npx tsc --noEmit` çıkış 0 — hiçbir sayfa dosyasına dokunulmadan.
8. `npx vitest run <P1 test dosyaları>` yeşil; test dosyası başına önce / sonra sayı raporda.
9. P1 tek başına koştuğu için işçi TAM `npx vitest run` koşar (arka planda, çıkış kodu dosyaya): 398 dosya yeşil;
   P1 dışında kırılan test varsa işçi dokunmaz, adıyla raporlar. `npm run lint` çıkış 0.
10. `git grep -nE "\b(it|test|describe)\.(skip|todo)\(" -- tests` → 0 satır.
11. `git status --short` yalnız P1 listesindeki dosyaları gösterir.

### P2 — Çocuk dosyası, veliler, evrak · Evre B · efor `high` · 28 dosya (src 18, test 10; 275 test satırı)

**İş:** F3 … F6. Çocuk listesi / detayı / formu / içe aktarma, Veliler ve Evrak Takibi sayfalarından izin katmanı
kalkar. Çocuk detayındaki türevler (`sozlesmeYetkisi`, `canPrivacy`, `canManage`, `feeYetkili`,
`canApproveContacts`, `canSeeAlerts`, `canManageDocuments`), listedeki `canCreate`, Evrak Takibi'ndeki `canManage`
ve `canCreateChild`, Veliler'deki `disaAktarabilir` (K-Y5-16) alt bileşenlerle birlikte silinir.

**Dosyalar:**
`src/routes/children/`: `detail.tsx`, `form.tsx`, `import.tsx`, `index.tsx` · `src/routes/guardians.tsx` ·
`src/routes/documents/index.tsx` · `src/features/children/`: `components/kisiler-bolumu.tsx`, `messages.ts` ·
`src/features/documents/`: `components/cocuk-evrak-karti.tsx`, `components/evrak-matrisi.tsx`,
`components/evrak-satir-detay.tsx`, `messages.ts` · `src/features/guardians/`: `disa-aktarim.ts` (yalnız yorum),
`messages.ts` · `src/features/registration-forms/components/kayit-formu-modal.tsx` ·
`src/features/fees/components/fee-adjustments-karti.tsx` ·
`src/features/data-export/components/cocuk-veri-paketi-eylemi.tsx` (yalnız yorum) ·
`src/routes/dev/showcase/aidat-kalemler-section.tsx` (salt-okunur örnek kartı kalkar) ·
`tests/routes/`: `children-detail-kart.test.tsx`, `children-detail.test.tsx`, `children-form.test.tsx`,
`children-import.test.tsx`, `children-kisiler.test.tsx`, `children-list.test.tsx`, `documents.test.tsx`,
`guardians.test.tsx` · `tests/features/`: `fees-adjustments-karti.test.tsx`, `kayit-formu-modal.test.tsx`

### P3 — Sınıf, sağlık, görüşme, şube, takvim, galeri · Evre B · efor `medium` · 30 dosya (src 20, test 10; 175 test satırı)

**İş:** F3 … F6. Sınıflar (liste, detay), Sağlık, Görüşme Notları, Şube Dağıtımı, Eğitim Takvimi ve Galeri
sayfaları; `canManage` (sağlık paneli ve tablosu, etkinlik kartı, MEB paneli), `rolOwnerAdmin` (galeri sekmesi) ve
sınıf detayındaki `canTelefonListesi` (K-Y5-16). `tests/routes/gallery.test.tsx` içindeki `RequireYonetim`
üzerinden koşan rol testleri silinir (kapının kendi testi `tests/routes/guards.test.tsx`tedir, dokunulmaz); dosya
`guards.tsx` ithalini bırakır.

**Dosyalar:**
`src/routes/classes/`: `detail.tsx`, `index.tsx` (`KampusRozeti` dışa aktarımı DEĞİŞMEZ) ·
`src/routes/health/index.tsx` · `src/routes/meeting-notes/index.tsx` · `src/routes/branches.tsx` ·
`src/routes/calendar/index.tsx` · `src/routes/gallery/index.tsx` · `src/features/classes/`: `api.ts` (yalnız yorum),
`components/telefon-listesi-modal.tsx` (yalnız yorum), `messages.ts` · `src/features/health/`:
`components/saglik-paneli.tsx`, `components/saglik-tablosu.tsx`, `messages.ts` ·
`src/features/distribution/messages.ts` · `src/features/meeting-notes/messages.ts` · `src/features/calendar/`:
`components/etkinlik-karti.tsx`, `components/meb-paneli.tsx`, `messages.ts` · `src/features/media/`:
`components/galeri-sekmesi.tsx`, `messages.ts` · `tests/routes/`: `branches.test.tsx`, `calendar.test.tsx`,
`classes-detail.test.tsx`, `classes-list.test.tsx`, `gallery.test.tsx`, `health.test.tsx`, `meeting-notes.test.tsx` ·
`tests/features/health/saglik-tablosu-kart.test.tsx` · `tests/features/media/galeri-klasore-kaydet.test.tsx` ·
`tests/print-alanlari.test.tsx`

### P4 — Günlük işleyiş ve Genel Durum · Evre B · efor `high` · 36 dosya (src 23, test 13; 294 test satırı)

**İş:** F3 … F6. Yoklama (bugün, geçmiş, devamsızlık uyarıları, mazeret kayıtları), Günlük Akış, Günlük Rapor (yeni,
görüntüle), Raporlar · Analitik, Duyurular ve Genel Durum. `filterAnnouncementsForRole` ve iki çağrısı silinir
(veli süzgeci; veli hesabı yok); duyuru listesindeki ve şablon kütüphanesindeki `silGorunur` koşulu kalkar (sil
düğmesi her satırda görünür — kurucu için bugün de öyle); Genel Durum'daki `isOwnerOrAdmin`, `canFees` ve
`can('org.settings')` dalları `true` koluna iner; `use-analitik.ts` içindeki `can('analytics.view')` koşulu kalkar.
`BULTEN_METIN.yetkisiz` ve `ATTENDANCE_ALERT_METIN.ayarlar.yetkisiz` SİLİNMEZ (F5).

**Dosyalar:**
`src/routes/attendance/`: `alerts.tsx`, `excuses.tsx`, `history.tsx`, `index.tsx` · `src/routes/daily-flow/index.tsx`
· `src/routes/reports/`: `analytics.tsx`, `new.tsx`, `view.tsx` · `src/routes/announcements/index.tsx` ·
`src/routes/dashboard.tsx` · `src/features/absence/messages.ts` · `src/features/analytics/`: `messages.ts`,
`use-analitik.ts` · `src/features/announcements/`: `api.ts`, `components/sablon-kutuphanesi.tsx`, `messages.ts` ·
`src/features/attendance-alerts/messages.ts` · `src/features/attendance/messages.ts` · `src/features/bulletins/`:
`api.ts` (yalnız yorum), `components/gunluk-akis-sekmesi.tsx`, `messages.ts` · `src/features/dashboard/messages.ts`
(yalnız yorum) · `src/features/reports/messages.ts` · `tests/routes/`: `announcements-index.test.tsx`,
`announcements-new.test.tsx`, `attendance-alerts.test.tsx`, `attendance-excuses.test.tsx`,
`attendance-history.test.tsx`, `attendance-index.test.tsx`, `daily-flow.test.tsx`, `dashboard.test.tsx`,
`reports-analytics.test.tsx`, `reports-new.test.tsx` · `tests/features/`: `analytics/use-analitik.test.tsx`,
`announcements-api.test.ts`, `bulletins-api.test.ts`

### P2 / P3 / P4 ortak kabul (her paket kendi dosya listesiyle; hepsi `apps/web` içinde)

Bugünkü değerler (temiz ağaçta ölçüldü) ayraç içindedir; hedef her birinde 0'dır.

1. `git grep -nE "usePermission|use-permission|UnauthorizedState|unauthorized-state|\bcan\(" -- <paket dosyaları>`
   → 0 satır, yorum dahil (bugün P2 70 · P3 43 · P4 80).
2. `git grep -nE "\bcanManage\b|sozlesmeYetkisi|rolOwnerAdmin|isOwnerOrAdmin" -- <paket dosyaları>` → 0 satır
   (bugün 135 · 60 · 7).
3. `git grep -nE "\.yetkisiz\.(baslik|aciklama)|yetkisiz(Baslik|Aciklama)|const yetkisiz\b|!yetkisiz\b|\(yetkisiz\)" -- <paket dosyaları>`
   → 0 satır (bugün 31 · 31 · 49).
4. `git grep -nE "^\s*yetkisiz: \{" -- <paketin messages.ts dosyaları>` → 0 satır (bugün 4 · 6 · 9); P4'te tam 2
   satır kalır (`features/bulletins/messages.ts`, `features/attendance-alerts/messages.ts` — F5).
5. `git grep -nE "organization\??\.role|'(parent|accounting)'" -- <paket dosyaları>` → 0 satır (bugün 11 · 17 · 19).
   `git grep -nE "'teacher'" -- <paket dosyaları>` → kalan her satır raporda gerekçeli (yalnız personel görev
   türü; bugün 14 · 12 · 15).
6. `git grep -nE "grupSekmeleri\([^)]*," -- <paket dosyaları>` → 0 satır (bugün src 0 · 1 · 5; P4'te ayrıca
   `tests/routes/attendance-alerts.test.tsx` içinde 1).
7. `git grep -nE "includes\('yetkisiz'\)|hatalar?\.yetkisiz" -- src | wc -l` → 26 (koşu öncesiyle aynı; F2).
8. `git diff -U0 -- <paket dosyaları> | grep -cE "^\+.*\b(const|let) \w+ = true\b|^\+.*=\{true\}"` → 0 (F4: sabit
   `true` ile sökülmüş gibi bırakma yok; gerçek bir `={true}` eklemesi varsa raporda gerekçeli).
9. `npx tsc --noEmit` çıkış 0 · `npx vitest run <paket test dosyaları>` yeşil · `npx vitest run
   tests/design-guard.test.ts tests/rol-kalinti-bekcisi.test.ts tests/satir-atif-bekcisi.test.ts
   tests/h1-parite-guard.test.ts` yeşil.
10. Rapor: test dosyası başına önce / sonra test sayısı ve silinen her test için tek satır gerekçe ("rol dışı
    kimlik", "yetkisiz durumu", "`canManage=false` kolu"); 0 teste inen dosya yok; `skip` / `todo` 0.
11. `git status --short` içinde işçinin beyan ettiği dosyalar kendi listesinin alt kümesidir (öbür paketlerin
    dosyaları aynı anda değişiyor olabilir; işçi yalnız kendi listesini beyan eder).

## Review Focus (bu koşuya özgü)

1. **Kanca sırası bozulur.** Erken dönüş silinirken altındaki kancalar koşullu kalır ya da `enabled` koşulu yanlış
   sadeleşir → her sayfada `enabled` satırları önce / sonra karşılaştırılır; `react-hooks/rules-of-hooks` lint'i
   yeşil; sayfanın yükleniyor / boş / hata testleri kalır.
2. **Sahte yeşil.** Rol testleri silinirken kurucu testi de gider → F6 sayımı; hiçbir test dosyası 0'a inmez; lider
   silinen test başlıklarını `git diff`ten okur.
3. **Sunucu hata çevirisi yanlışlıkla silinir** ("yetkisiz" sözcüğü iki anlamda geçiyor) → ortak kabul 7.
4. **Yarım sökülen prop.** Bileşen prop'u bırakır ama çağıran hâlâ geçer, ya da değişken sabit `true` olarak kalır
   → `tsc --noEmit`, ortak kabul 2 ve 8; vitrin dosyası aynı pakette.
5. **Evre A başka paketin testini kırar.** Kabuk değişince P1 dışındaki bir sayfa testi sekme sayısı ya da menü
   içeriği yüzünden kırılır → `grupSekmeleri`in eski çağrı biçimi eski davranışla durur (P1 kabul 6) ve P1 tam
   vitest koşar (P1 kabul 9).

## Lider kabulü

**Evre A sonu (P1):** `git diff --name-only` ↔ P1 listesi · P1 kabul 1 … 11 yeniden koşulur · tam `npx vitest run` ·
`npm run lint`. Yeşilse Evre B açılır.

**Koşu sonu:** `git diff --name-only` ↔ dört liste · her paketin ölçütleri tek tek · `npx tsc --noEmit` · tam
`npx vitest run` (beklenen: dosya sayısı 398 değişmez, test sayısı raporlardaki düşüşlerin toplamı kadar azalır) ·
`npm run lint` · `npm run build` + `check:bundle` + `check:headers` · `npm run ui:tara` ·
`npx -y supabase@2.122.0 db reset` → `test db` (`Files=115, Tests=4918` değişmez) → tam e2e (30 spec, 57 / 57) ·
tarayıcıda duman turu: kabuk (menü, komut kutusu, bildirim zili, hızlı eylemler) ve her paketten bir sayfa, konsol
hatası 0 · `git status --short` içinde `supabase/`, `packages/`, `apps/web/e2e/`, `features/settings/`,
`routes/settings/` satırı yok · `graphify update .` · Y5-4b kartına commit kimliği `58cc1664` · aşama planına altı
düzeltme, K-Y5-15 ve K-Y5-16 · hafıza · 5 satırlık özet · commit yalnız kullanıcı onayıyla (push Y5 aşama
kapanışında).

## Kapsam dışı bulgular

1. `packages/shared/src/permissions.ts` içindeki açıklamalar öğretmen ve muhasebe dönemini anlatıyor (Y5-5b'de dosya
   ile birlikte ele alınır).
2. `features/notifications/api.ts` başındaki yorum bildirim sayaçlarının "role göre değişen" anahtar kümesini
   anlatıyor; bu koşuda kimsenin dosyası değildir, Y5-5b'ye kalır.

Koşu içinde eklenenler (işçi raporlarından; lider okudu, hepsi Y5-5b kartına girdi olarak taşınır):

3. P1: `features/dashboard/components/dikkat-gerektirenler.tsx` yorumu ve `tests/ui/layout.test.tsx` başlık
   yorumundaki tarihçe rol dönemini anlatıyor; `tests/rol-kalinti-bekcisi.test.ts` içindeki `IZIN_LISTESI` söküm
   ilerledikçe gerçek eşleşmesini yitiren dosyalar taşıyacak (bekçi genişletmesiyle birlikte ele alınır).
4. P2 / P3 / P4 ortak: test yardımcıları `membership(role)` / `orgValue(role)` hâlâ rol parametresi alıyor (yalnız
   kurucu ile çağrılıyor).
5. P3: `features/classes/api.ts` başlık yorumu öğretmen dönemindeki RLS'i anlatıyor (dosya P3'teydi ama yorum sökümle
   yanlışlanmadı, tarihçe olarak duruyor); `tests/routes/gallery.test.tsx` ve
   `tests/features/media/galeri-klasore-kaydet.test.tsx` içindeki `use-session` sahtelerinin tüketicisi kalmamış
   olabilir.
6. P4: `features/announcements/api.ts` içinde "veli portalı / `useVeliDuyurular`" yorumu ve kullanılmıyor olabilecek
   `before` parametresi; `features/bulletins/messages.ts` içinde `veli:` metin bloğu; `routes/dashboard.tsx`
   yorumlarında öğretmen kartı ve "tüm roller" ifadeleri; `sablon-kutuphanesi.tsx` yorumunda "staff SELECT / INSERT /
   DELETE".
7. Bilinçli bırakılan iki metin bloğu (F5; kullanıcısı Y5-5b dosyalarında): `BULTEN_METIN.yetkisiz` ve
   `ATTENDANCE_ALERT_METIN.ayarlar.yetkisiz` — ortak kabul 4'ün P4'teki 2 satırı bunlardır.

## Koşu kaydı (lider)

- **2026-12-07 — kart yazıldı.** Ölçümler Kanıt tablosunda. Paket listeleri scratchpad betikleriyle sınandı: 119
  dosyanın hepsi var, hiçbiri iki pakette değil; kabul desenleri temiz ağaçta koşuldu (bugünkü değerler ölçütlerin
  yanında). İlk taslakta P1 ayar kataloglarını da içeriyordu (35 dosya); ithal taraması üç sorun gösterdi ve taslak
  düzeltildi: (1) ayar kataloglarının davranışı Y5-5b'deki ayar sayfası testlerine bağlı — ayar katalogları
  Y5-5b'ye taşındı; (2) `tests/features/dikkat-href-senkron.test.tsx` `satirTanimlariniOlustur(rol)` çağırıyor —
  P1'e eklendi; (3) `tests/routes/attendance-alerts.test.tsx` `grupSekmeleri`i kısıtlı izinle çağırıp üç sekme
  bekliyor — `grupSekmeleri`in eski çağrı biçimi eski davranışla bırakıldı. İşçi oturumu açılmadı.
- **2026-12-07 — onay ve Evre A.** Kullanıcı kartı önerilen seçeneklerle onayladı (K-Y5-15 (a), K-Y5-16 (a)).
  Y5-4'ten açık `fetchMembers\b` kutusu bu onayın sorusunda yoktu; açık kalır. Lider kimliği `claude-fable-5-2`,
  efor `high` (`get_session`). Taban doğrulandı: HEAD `58cc1664`, dal `dev`, ağaçta yalnız bu kart. P1 oturumu açıldı.
- **2026-12-08 — Evre A kabul edildi (P1, kabuk).** İşçi oturumu `local_f729dcb2-8be1-4567-a626-588c8a7eeb11`
  (Opus 5.5). Lider ölçümü: `git status --short` yalnız P1'in 25 dosyasını ve bu kartı gösteriyor (sahiplik 25 / 25);
  P1 ölçütleri yeniden koşuldu ve karşılandı; `sekme-katalogu.ts` geçiş biçimi beklendiği gibi (`grupSekmeleri(grup)`
  bütün sekmeleri döner, üç parametreli çağrı eski davranışı korur); `npx tsc --noEmit` 0 hata; `npm run lint` 0;
  liderin tam `npx vitest run` koşusu 398 dosya / 7 306 test, çıkış kodu 0 (taban 7 349; fark −43, hepsi silinen
  rol dışı kimlik / kısıtlı izin / eski imza testleri — başlıklar diff'ten okundu, kurucu kimliğiyle koşan test
  silinmedi). Dosya başına test sayısı (önce → sonra): app-shell 9 → 8, hizli-eylemler-katalog 17 → 11,
  komut-kutusu-mantik 27 → 27, komut-kutusu 24 → 20, sekme-katalogu 17 → 13, satir-katalogu 22 → 11,
  yardim-icerik 26 → 26, dikkat-href-senkron 7 → 7, nav-items-ozet 20 → 16, kabuk-bildirim 25 → 20,
  layout 72 → 67, sidebar 22 → 19. İki sapma, lider kabul etti: (1) işçi `tests/features/yardim-icerik.test.ts`
  dosyasını "yalnız Edit" kuralına aykırı olarak `sed` ile değiştirdi — lider diff'i okudu, içerik doğru, CR
  sayısı 0; (2) `tests/rol-kalinti-bekcisi.test.ts` içindeki `IZIN_LISTESI`, `tests/ui/sidebar.test.tsx` için
  gerçek bir eşleşme istiyor ve eşleşme silinen veli testindeydi — işçi testi kurucu kimliğiyle yeniden yazdı
  ("/portal/ bağlantısı yok, okunmamış mesaj ve bülten sorgusu atılmaz"); bekçi dosyasına dokunulmadı, Y5-5b'de ele
  alınır. Evre B ön koşulları ölçüldü: ortak kabul 7 tabanı 26 satır; `IZIN_LISTESI`nde P2 – P4 dosyası yok; prop'u
  değişen bileşenlerin çağıranları kendi paketlerinde. İşçinin kapsam dışı bulguları: `features/dashboard/components/
  dikkat-gerektirenler.tsx` yorumu ve `tests/ui/layout.test.tsx` başlık yorumundaki tarihçe rol dönemini anlatıyor
  (Y5-5b). Commit yok.
- **2026-12-08 — Evre B açılamadı (bekliyor).** P2, P3, P4 için `start_session` çağrıları uygulama tarafından
  reddedildi: kullanıcı uzaktan kumanda (Remote Control) ile bağlıydı ve tur kullanıcı mesajıyla başlamamıştı.
  Brief'ler hazır; kullanıcının yeni bir mesajıyla (ya da masaüstü uygulamasından) açılır.
- **2026-12-08 — Evre B açıldı.** Kullanıcının yeni mesajıyla ("Evet": Y5-4'ten açık `fetchMembers\b` düzeltmesi —
  Y5-4 kartının Kabul 6 satırına işlendi) başlayan turda üç oturum açıldı; `get_session` ile doğrulandı: P2
  `local_ea6ef376-19e7-4bb3-acce-0a64c56963d9` (`claude-opus-5-5`, efor `high`), P3
  `local_b742f936-b7b7-4763-b0be-eac49f48aef1` (`claude-opus-5-5`, efor `medium`), P4
  `local_d188352b-d585-4db6-889d-30adb79db7d8` (`claude-opus-5-5`, efor `high`). Brief'lere karta ek üç şey
  yazıldı: paralel çalışma kuralı (başka paketin yarım işinden gelen `tsc` hatasına dokunma, tam vitest koşma),
  "yalnız Edit, `sed` yok" vurgusu (Evre A sapması), P4'e `KampusKirilimi` `gosterAidat` prop'u için "listede
  değil, lidere sor" uyarısı.
- **2026-12-08 — P4 dosya listesi 36 → 39 (kullanıcı onayı).** P4 işçisi durdu ve sordu: `routes/dashboard.tsx`
  `KampusKirilimi`e `gosterAidat={canFees}` geçiyor; prop'un tanımı ve iki testi hiçbir pakette değildi (kart
  yazımında kaçtı: türev prop taraması `canManage` gibi adları saydı, `gosterAidat` adını saymadı). Lider ölçtü:
  `git grep -n "gosterAidat"` — tek çağıran `dashboard.tsx`, başka paket bu dosyalara dokunmuyor. Kullanıcıya
  soruldu, yanıt: "Ekle". P4'e eklenen dosyalar: `src/features/dashboard/components/kampus-kirilimi.tsx`,
  `tests/features/dashboard/kampus-kirilimi-kart.test.tsx`, `tests/features/dashboard/kampus-kirilimi.test.tsx`.
  Ek ölçüt: `git grep -n "gosterAidat" -- src tests` → 0 satır. Koşu toplamı 119 → 122 dosya; Y5-5b'ye kalan 118 →
  115 (üç dosya envanterde belirteç taşımıyorsa 118 kalır — koşu sonunda `y55-dogrula.js` ile ölçülür).
- **2026-12-08 — P2 dosya listesi 28 → 30 (kullanıcı onayı).** P2 işçisi durdu ve sordu: `canManage` iki liste
  dışı bileşene `disabled` prop'u olarak iniyor (`EvrakHucreMenu`, `EvrakYuklemeWidget`). Lider ölçtü: ikisinin de
  tek çağıranı var (`evrak-matrisi.tsx`, `evrak-satir-detay.tsx`), `disabled` yalnız `!canManage`den besleniyor,
  doğrudan testleri yok. Kullanıcıya soruldu, yanıt: "Ekle" (benzerlerini sormadan ekleme seçeneği SEÇİLMEDİ —
  her ek yine sorulur). P2'ye eklenen dosyalar: `src/features/documents/components/evrak-hucre-menu.tsx`,
  `src/features/documents/components/evrak-yukleme-widget.tsx`. Koşu toplamı 122 → 124 dosya.
- **2026-12-08 — Evre B kabul edildi (P2, P3, P4); koşu sonu lider kabulü tamam.** Üç işçi raporu okundu; lider
  hiçbirine güvenmeden yeniden ölçtü. Geri gönderim yok.
  - **Sahiplik.** `git status --short` 128 satır: 124 paket dosyası (P1 25 / 25, P2 30 / 30, P3 30 / 30, P4 39 / 39;
    hepsi `M`, silinen ya da eklenen dosya yok) + dört lider belgesi (bu kart, Y5-4 ve Y5-4b kartları, aşama planı).
    `supabase/`, `packages/`, `apps/web/e2e/`, `features/settings/`, `routes/settings/` satırı 0.
  - **Ortak kabul (çalışma ağacı, `y55-olcut.js` ve `y55-kabul.js`).** P2 ve P3: ölçüt 1, 2, 3, 4, 5a, 5b, 6 hepsi 0.
    P4: hepsi 0, ölçüt 4 = 2 (beklenen; F5 ile bilinçli bırakılan `BULTEN_METIN.yetkisiz` ve
    `ATTENDANCE_ALERT_METIN.ayarlar.yetkisiz`). Ölçüt 7 (sunucu hata çevirisi) 26 satır / 25 dosya — taban ile aynı.
    Ölçüt 8 (eklenen sabit `true` / `false`) üç pakette 0. `git grep -n "gosterAidat" -- src tests` 0 satır.
    `y55-dogrula.js`: 124 dosya, çakışma yok; Y5-5b'ye kalan 118 (eklenen beş dosya envanter belirteci taşımıyordu).
  - **Test sayıları (bildirim satırı, önce → sonra; `it.each` tek sayılır).** P2: children-detail-kart 3 → 3,
    children-detail 65 → 56, children-form 17 → 16, children-import 23 → 21, children-kisiler 15 → 14,
    children-list 30 → 27, documents 72 → 69, guardians 17 → 17, fees-adjustments-karti 11 → 9,
    kayit-formu-modal 20 → 19. P3: branches 9 → 8, calendar 33 → 30, classes-detail 26 → 23, classes-list 28 → 27,
    gallery 15 → 13, health 19 → 18, meeting-notes 13 → 12, saglik-tablosu-kart 3 → 3, galeri-klasore-kaydet 4 → 4,
    print-alanlari 24 → 24. P4: kampus-kirilimi-kart 3 → 2, kampus-kirilimi 1 → 1, announcements-index 30 → 27,
    announcements-new 20 → 17, attendance-alerts 18 → 16, attendance-excuses 12 → 10, attendance-history 22 → 20,
    attendance-index 19 → 17, daily-flow 29 → 27, dashboard 59 → 59, reports-analytics 6 → 5, reports-new 7 → 6,
    use-analitik 6 → 5, announcements-api 21 → 19, bulletins-api 45 → 45. Toplam 745 → 689; hiçbir dosya 0'a inmedi.
    Silinen başlıkların hepsi diff'ten okundu: rol dışı kimlik, "yetkisiz" durumu, `false` kolu, veli süzgeci. Kurucu
    kimliğiyle koşan test silinmedi; rol adı taşıyan kurucu testleri yeniden adlandırıldı (örnek: Veliler'de
    "yönetici (org.audit yok): … tetik YOKTUR" → "yönetici: veli listesi gelir ve tetik görünür", K-Y5-16 (a)).
  - **Diff okuması (üç paketin `src` değişikliklerinin tamamı).** Kart ve F kararlarıyla uyumlu. Kabul edilen
    davranış değişiklikleri: Galeri'de "Sil" düğmesi her öğede görünür (`GaleriKarti`in `silinebilir` prop'u kalktı);
    sınıf detayında "Telefon listesi" ve Veliler'de "Dışa aktar" koşulsuz (K-Y5-16 (a)); kayıt formu penceresinde üç
    sekme her zaman (`useMemo` yerine modül düzeyinde `SEKMELER`); `filterAnnouncementsForRole` iki çağıranıyla
    birlikte silindi; `GunlukAkisSekmesi`in `yazabilir`, `SablonKutuphanesi`in `role` ve `currentUserId` prop'ları,
    sınıf detayı ve Sağlık'taki `canCreateChild`, yoklamadaki `canResolveAbsence` kalktı (F4). "Yalnız yorum"
    dosyalarında yalnız yorum değişti.
  - **İşçi sapmaları (lider diff'i okudu, içerik doğru; karta düşülür, geri gönderilmedi).** (1) P3
    `src/routes/gallery/index.tsx`, P4 `src/routes/daily-flow/index.tsx` dosyalarını Edit yerine Write ile yazdı.
    (2) P4'ün bir Edit'i `features/dashboard/messages.ts` içinde bir satır sonunu yuttu; işçi düzeltti. (3) P2, iki ek
    dosyayı kuyruğa alınmış onay iletisi ulaşmadan, karttaki notu okuyarak uyguladı (kullanıcı onayı o sırada
    verilmişti).
  - **Koşu sonu komutları (hepsi lider, `apps/web`).** `npx tsc --noEmit` 0 hata · `npm run lint` 0 ·
    tam `npx vitest run` **398 dosya / 7 245 test**, çıkış 0 (Evre A sonu 7 306, fark −61; koşu tabanı 7 349,
    toplam −104) · `npm run build` 0 · `check:bundle` ilk yükleme JS 249,41 KB (bütçe 296 KB) · `check:headers`
    başarılı · `npx -y supabase@2.122.0 db reset` → `test db` `Files=115, Tests=4918`, `Result: PASS` (değişmedi) ·
    tam e2e **57 passed** (30 spec, 3,3 dk), çıkış 0 · `npm run ui:tara -- --base=http://localhost:4173` 156 ölçüm
    (yönetici 52 rota × 375 / 768 / 1280): yatay taşma 0, h1≠1 0, kırpılan eylem 0, başlık atlaması 4 (Y4-8'den beri
    aynı dört rota) · `graphify update .` koşuldu.
  - **Tarayıcı duman turu (önizleme sunucusu, demo kurucu hesabı).** Kabuk: 21 menü bağlantısı, bildirim zili paneli
    (2 bekleyen), "Yeni" menüsü (8 eylem + "Daha fazla"), komut kutusu ("veli" araması iki sonuç). Sayfalar: Genel
    Durum, Öğrenciler, öğrenci detayı (7 sekme; "Veri paketi (KVKK)", "Düzenle", "Nakil et"), Veliler ("Dışa aktar"
    görünür), Evrak (hücre menüleri etkin), Sınıflar, sınıf detayı ("Telefon listesi" görünür), Galeri, Görüşme
    Notları, Yoklama, Devamsızlık uyarıları, Duyurular, Günlük Akış, Raporlar · Analitik — hiçbirinde "yetkisiz"
    metni yok. Konsol: girişten SONRA hata 0; girişten önce tek `auth/v1/token` 400 satırı (önizleme sekmesinde
    `db reset` öncesinden kalan oturumun yenileme denemesi; bu koşu kimlik doğrulama koduna dokunmadı).
  - **Arka plan güvenlik taramasının iki notu** (`routes/announcements/index.tsx` rol süzgeci kalktı,
    `routes/meeting-notes/index.tsx` sayfa kapısı kalktı): ikisi de kartla onaylanmış sökümdür; sunucu korumasının
    kanıtı katalogdan okundu — `guardian_meeting_notes` üzerinde RLS açık ve `guardian_meeting_notes_admin_select`
    (`role_can(…, 'org.admin')` + kampüs süzgeci) yerinde; `announcements_select` yönetici kapısında (Y5-3
    migration'ı); `public` politika sayısı 103; rota kapısı `RequireYonetim` `router.tsx` içinde duruyor.
  - **Belgeler.** Y5-4b kartına commit kimliği `58cc1664` yazıldı; aşama planına altı düzeltme, K-Y5-15, K-Y5-16,
    Y5-5b satırı ve "10 koşu" işlendi. Commit yok (kullanıcı onayı bekleniyor); push Y5 aşama kapanışında.

## Onay

- [x] Kart (dört paket, iki evre, F1 … F10) — kullanıcı 2026-12-07: "Onaylıyorum"
- [x] K-Y5-15 — koşunun bölünmesi ve sökümün derinliği: **(a) iki koşu, tam söküm**
- [x] K-Y5-16 — kurucu / yönetici ayrımı: **(a) kalkar**
- [x] Aşama planında düzeltme 1 … 6 (kartla birlikte onaylandı; plana koşu sonunda işlenir)
- [x] (Y5-4'ten açık) P3 Kabul 6 desen düzeltmesi (`fetchMembers` → `fetchMembers\b`) — kullanıcı 2026-12-08: "Evet"; Y5-4 kartına işlendi
- [x] Commit — kullanıcı 2026-12-08: "Commit et" (tek yerel commit; push Y5 aşama kapanışında). Commit kimliği:
  `419625bc` (Y5-5b koşu sonunda yazıldı, 2026-12-08).
