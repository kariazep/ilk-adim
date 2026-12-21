# 16 · Sistem Ayarları Yeniden Yapılandırma — Uygulama (G16)

**Tarih:** 2026-08-11 · **Dal:** `feat/g16-sistem-ayarlari` · **Tip:** Uygulama
**Görev kartı:** `docs/gorev-kartlari/G16-sistem-ayarlari-uygulama.md`
**Kaynak rapor:** `docs/audit/07-sistem-ayarlari.md` (onaylı gruplama + kaldırma listesi)
**Doğrulama:** `tsc --noEmit` ✓ · `eslint .` ✓ · vitest **2319/2319** ✓ · `vite build` ✓ ·
bundle bütçesi **256.67 / 260 KB** ✓ · 3 ajanlı çapraz inceleme (doğruluk / kabul
kriterleri / tasarım-a11y) + bulgu düzeltmeleri uygulandı.

---

## §1 · Ne değişti (özet)

Beş dağınık ayar sayfası tek **"Ayarlar"** merkezinde toplandı (07 raporu §3):

| Yüzey | Eski | Yeni |
|---|---|---|
| Sidebar | 4 ayrı öğe (Okul Ayarları / Hesaplar & Davetler / Abonelik / KVKK & Onaylar) | Tek **"Ayarlar"** öğesi ("Okul Yönetimi" kategorisi) → `/settings` |
| `/settings` | Rota yok (404) | İzin-duyarlı index: rolün erişebildiği ilk sekmeye yönlendirir (`routes/settings/index.tsx`, `docs/route-redirects.md`) |
| Sekme şeridi | 3 sekme; Abonelik + KVKK "ada" sayfalar | **5 sekme**, izinle süzülür: Hesaplar & Davetler → KVKK & Onaylar → Okul Bilgileri → Profilim → Abonelik |
| H1 | Sayfa başına farklı (5 ad) | Tek **"Ayarlar"** (G15 "H1 = menü adı" kuralı) — `SettingsShell` |
| Arama | Yok | Kabukta ayar-içi arama (ad + açıklama, Türkçe küçük harf duyarsız), sonuç → `#çıpa` + odak taşıma |
| Açıklamalar | Yalnız e-postada | Her ayarın altında tek cümle (07 raporu §4 onaylı metinleri) |
| Kaydedilmemiş uyarı | Yok | `useBlocker` + `beforeunload` (Okul Bilgileri / Profilim / davet formu) — yalnız pathname değişince sorar |
| Tema | Yalnız sidebar footer | + Profilim sekmesinde Açık/Koyu radyosu — AYNI depo (`anaokulu_tema`); `useTheme` artık `useSyncExternalStore` (iki yüzey senkron) |

**Kaldırılanlar (07 raporu §2 onaylı kararlar):**
- **S1 `organizations.slug`:** koddan temizlendi — `use-organization.tsx`,
  `features/settings/api.ts` (SELECT + tipler), `features/onboarding/api.ts`
  (yanıt tipi) + 50+ test fixture'ı. Kolon DB'de durur; EF üretmeye devam eder.
- **S2 profil telefonu:** form alanı + `profileSchema.phone` + `updateProfile`
  gövdesi + `fetchProfile` SELECT'i kaldırıldı. `profiles.phone` kolonu ve
  mevcut veriler durur. `staff_members.phone` (ayrı akış) dokunulmadı.

**Değişmeyenler:** URL'ler (`/settings/*` beşi aynı), izinler/`@shared/permissions`,
`SUBSCRIPTION_EXEMPT_PATHS`, tüm ConfirmDialog onay akışları, DB şeması.

## §2 · Kart adımlarının karşılığı

| Kart adımı | Durum |
|---|---|
| 1. Onaylı gruplara göre düzenle | ✓ 5 sekme, sıra dahil rapor §3 ile birebir |
| 2. Onaylı kaldırmalar + başka-yerde-okunmuyor doğrulaması | ✓ S1+S2; grep + 3 ajanlı tarama ile kanıtlandı (07 raporundaki 3 dosyaya ek: `platform-admin/api.ts`'te modül-dışı bir `organizationSlug` tip alanı var — §5'e bakınız) |
| 3. Tek cümlelik sade açıklamalar | ✓ rapor §4 metinleri (sapmalar §4'te) |
| 4. Gelişmiş ayarlar katlanmış | — UYGULANAMAZ: onaylı gruplamada "Gelişmiş" başlığı yok (rapor §3: "Ayrı bir Gelişmiş başlığına gerek kalmadı"); katlanacak ayar yok |
| 5. Arama kutusu | ✓ `SettingsShell` + `ayar-dizini.ts` (22 kayıt). NOT: rapor §4 "arama gerekmiyor" demişti; kartın kabul kriteri açıkça istediği için kart esas alındı |
| 6. Kayıt davranışı | ✓ toggle'lar anında (tema: ekranın kendisi değişir; rol/askı/rıza: onay + toast — mevcut), formlar Kaydet + toast, kaydedilmemiş uyarı 3 formda |
| 7. Riskli işlemlere onay | ✓ mevcut ConfirmDialog'ların tamamı korundu (rapor §4: kod eksiği yoktu) |
| 8. Mobil | ✓ sekme şeridi `overflow-x-auto`, arama `max-w-sm`, tema satırı `flex-wrap`, tablolar mevcut `overflow-x-auto` sarmalayıcılarında; inceleme 360px taşma riski bulamadı |

## §3 · Kabul kriterleri

- [x] Grup sayısı 7'yi geçmiyor — **5**
- [x] Kaldırılan ayarların referansı kalmadı — grep + tsc + inceleme kanıtlı
      (bayat bir yorum satırı dahil temizlendi: `parent-portal/api.ts:219`)
- [x] Her ayarın tek cümlelik açıklaması var — 22 kayıt, `ayar-dizini.ts`
- [x] Arama çalışıyor — ad+açıklama, izin süzgeçli, sonuç→çıpa+odak
- [x] Kaydedilmemiş değişiklik uyarısı çalışıyor — `useBlocker` (yalnız gerçek
      sayfa değişiminde) + `beforeunload`
- [x] Mobilde kullanılabilir — kod düzeyinde kanıtlı; 🔒 gerçek cihaz/duman
      kontrolü kullanıcıda
- [x] `npm run build` hatasız (+ lint + 2319 test + bundle bütçesi)

## §4 · Bilinçli kararlar ve rapor sapmaları

1. **Arama kutusu:** rapor "gerekmiyor" önerdi; kartın kabul kriteri istedi →
   kart kazandı (kullanıcı direktifi: kart uygulanacak).
2. **Şehir/Telefon/Adres açıklamaları:** rapor üçü için TEK ortak cümle önerdi;
   üç alana aynı cümleyi kopyalamak yerine anlamı koruyan üç kısa varyasyon
   yazıldı (`settings/messages.ts`). Birebir metin istenirse tek edit'lik iş.
3. **"Veli talepleri" açıklaması** rapor §4 tablosunda yoktu; §3 grup
   açıklamasından türetildi: "Velilerin silme ve düzeltme taleplerini buradan
   sonuçlandırırsın."
4. **`/settings` index'i `SUBSCRIPTION_EXEMPT_PATHS`'e EKLENMEDİ** (rapor:
   "guard listesi değişmez"). Sonuç: süresi dolmuş abonelikte owner sidebar
   "Ayarlar"a tıklayınca önce `/subscription-expired` ekranına düşer; oradaki
   "Aboneliği Görüntüle" ile `/settings/subscription`'a (muaf) ulaşır. Muaf üç
   rotaya doğrudan URL/Topbar erişimi aynen çalışır. İstenirse index'i muaf
   listeye almak tek satır — ama hedef sekmeler muaf olmadığından pratik fark
   üretmez; asıl karar "muaf listesi büyütülmesin" oldu.
5. **Sekme görünürlüğü fiili izinlere bağlandı:** rapor "admin 1-2-3-4" yazar
   ama `org.privacy` owner-only'dir; işlev değişmez ilkesi gereği admin KVKK
   sekmesini görmez (owner 5, admin 3, öğretmen/muhasebe/veli 1 sekme).
6. **Kategori başlığı "Okul Yönetimi":** tek öğeli kategoride başlık ile öğe
   ikisi de "Ayarlar" olmasın diye raporun üst kavramı kullanıldı.

## §5 · Çapraz inceleme bulguları ve yapılanlar

3 Sonnet ajanı (doğruluk / kabul / tasarım-a11y) değişiklik setini bağımsız
inceledi. Düzeltilenler:

| Önem | Bulgu | Düzeltme |
|---|---|---|
| KRİTİK | Aynı sayfada arama sonucuna atlarken (hash-only navigate) sahte "kaydedilmemiş değişiklik" uyarısı | `useBlocker` fonksiyonlu forma çevrildi: yalnız `pathname` değişince sorar |
| ÖNEMLİ | Davet formunda (e-posta) kaydedilmemiş uyarı yoktu | `members.tsx`'e `KaydedilmemisUyari kirli={inviteForm.isDirty}` eklendi |
| ÖNEMLİ | `useTheme` yeniden yazımı mount-time kendiliğinden-onarımı kaldırmıştı (theme-init.js çalışmazsa DOM/state ayrışması kalıcı olurdu) | Hook'a mount'ta bir kez `uygulaTema(oku())` eklendi |
| ÖNEMLİ | Arka plan refetch'i + eşzamanlı düzenlemede RHF `values` resync'i yazılanı silip `isDirty`'yi sessizce sıfırlayabiliyordu | İki forma `resetOptions: { keepDirtyValues: true }` |
| ÖNEMLİ (a11y) | Arama sonucu tıklanınca odak `body`'ye düşüyordu; hedefe odak taşınmıyordu | Çıpa effect'i hedefe `tabindex=-1` + `focus({preventScroll})` veriyor (skip-link tekniği) |
| KÜÇÜK | Aynı çıpaya ikinci tıklama kaydırmıyordu | Effect bağımlılığına `location.key` eklendi |
| KÜÇÜK | Yavaş ağda çıpa denemesi ~1.5 sn'de sessizce bitiyordu | 20 deneme × 200 ms (~4 sn) |
| KÜÇÜK | `parent-portal/api.ts:219` bayat `{...slug...}` yorumu | Güncellendi |

Düzeltme sonrası tam paket yeniden koşuldu: 2319/2319 ✓, build/lint/bundle ✓.

**Bilinçli bırakılanlar:** `/settings` muafiyeti (§4.4) · `ayar-dizini.ts`'in
staff/privacy/subscription metin kopyaları elle senkron (cross-feature değer
importu bundle/bağımlılık ilkesiyle bilinçli reddedildi; dosya başı yorumla
işaretli) · tema çift-örnek (sidebar+profil aynı ağaçta) senkronu için ayrı
birim test yazılmadı (mekanizma `useSyncExternalStore`, tekil davranış testli).

## §6 · Dokunulan dosyalar (özet)

Yeni: `features/settings/ayar-dizini.ts` · `features/settings/components/settings-shell.tsx`
· `features/settings/components/kaydedilmemis-uyari.tsx` · `routes/settings/index.tsx`.
Değişen (src): 5 `routes/settings/*` sayfası, `settings-tabs.tsx`, `settings/messages.ts`,
`staff/messages.ts`, `privacy/messages.ts`, `subscription/messages.ts`,
`nav-items.ts`, `layout/messages.ts`, `router.tsx`, `hooks/use-theme.ts`,
`hooks/use-organization.tsx`, `auth/hooks/use-profile.ts`, `settings/api.ts`,
`onboarding/api.ts`, `parent-portal/api.ts` (yorum), `packages/shared/src/settings.ts`.
Testler: `settings-*` (5), `sidebar`, `layout`, `shared/settings`, `settings-api`,
`onboarding-api`, `use-organization`, `onboarding` + 48 dosyada slug fixture
temizliği. E2E: `davet-giris.spec.ts`, `iletisim.spec.ts` (H1 assert'i "Ayarlar"
+ h2). Doküman: `docs/route-redirects.md` (`/settings` satırı).

## §7 · Kapsam dışı bulgular

> **Güncelleme (2026-08-11, §8):** Beş bulgunun tamamı kullanıcı talebiyle aynı
> dalda kapatıldı — ayrıntı §8'de.

1. **`tests/routes/teacher-portal.test.tsx` flaky:** "Galeri sekmesi → sınıf
   sorgusu hatasında hata + Tekrar dene" testi HEAD'de de aralıklı düşüyor
   (inceleme ajanı G16 geri alınmış halde de doğruladı). G16 ile ilgisiz.
2. **`docs/route-redirects.md` alt notu bayat:** "YakindaPage ... SİLİNMEDİ"
   diyor; bileşen G15 kapanışında kullanıcı onayıyla silindi (`c239dfa`).
3. **`features/platform-admin/api.ts` → `AdminOrganizationRow.organizationSlug`:**
   EF yanıtından eşlenir ama hiçbir yerde render edilmez/kullanılmaz — ölü alan
   (modül dışı persona; S1 kapsamına alınmadı).
4. **Bayat `MUHASEBE_YOLLARI` atıfları:** 7+ sayfa yorumu artık var olmayan
   merkezi beyaz listeye atıf yapıyor; gerçek kapı elle yazılan
   `role === 'accounting'` kontrolleri (inceleme ajanı bulgusu).
5. **Yetkisiz-ekranı kalıbı** (`EmptyState`+`Lock`+`can()`) ayar sayfalarında
   üç kez kopyalı — ortak `PermissionGate` bileşeni yok (G07'den beri bilinen).

## §8 · Devir kapanışı (2026-08-11 — kullanıcı talebi: "tamamını halledelim")

§7'deki beş bulgu aynı dalda kapatıldı:

| # | Yapılan |
|---|---|
| 1 | Flaky testin kökü: `createQueryClient` retry:1 → hata durumu otomatik yeniden denemeden (~1sn) sonra görünür; `findByText`'in varsayılan 1000 ms eşiği yük altında yetmiyordu. `settings-organization.test.tsx`'teki aynı çözümle 3000 ms'ye çıkarıldı. Tam paket art arda 2 koşuda 2×2319/2319 yeşil. |
| 2 | `docs/route-redirects.md` YakindaPage cümlesi düzeltildi ("SİLİNDİ, `c239dfa`"). |
| 3 | `organizationSlug` tipten ve test fixture'ından çıkarıldı (EF üretmeye devam eder; istemci tüketmiyordu). |
| 4 | 8 dosyadaki yorum "muhasebe menü ağacında yok (nav-items.ts — merkezî MUHASEBE_YOLLARI beyaz listesi G15'te kalktı)" biçiminde güncellendi — davranış tarifi zaten doğruydu, yalnız mekanizma adı bayattı. |
| 5 | Bulgu ayar sayfalarıyla sınırlı sanılıyordu; tarama kalıbın **30 ekranda** kopyalı olduğunu gösterdi. Yeni ui bileşeni `components/ui/unauthorized-state.tsx` (`UnauthorizedState` — Lock ikonu tek kaynak, `EmptyState` üzerine, `icon` bilinçli kapalı) çıkarıldı; 30 çağrı yerinin tamamı dönüştürüldü, kullanılmayan `Lock`/`EmptyState` importları temizlendi, `/dev/showcase` Grup 3'e örnek eklendi. |

Doğrulama: `tsc` ✓ · `eslint` ✓ · tam paket **2×2319/2319** ✓ · `vite build` ✓ ·
bundle **256.70 / 260 KB** ✓.
