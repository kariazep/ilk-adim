# G73 — Okul Tarafı Komut Kutusu (⌘K / Ctrl+K) (Faz 8 madde 8.7) — Tasarım

**Tarih:** 2026-09-20 · **Yol haritası:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 8 madde 8.7 ("QR kiosk · okul tarafı
CommandK — talep gelince"; kullanıcı 2026-09-20'de CommandK'yı seçti, QR kiosk v1.1'de kalır) · **Üst belgeler:** `teknik-mimari.md` §11.1
(AdminShell ⌘K notu), §10.1 (AppShell iskeleti), §10.4b (giriş paketi bütçesi), G43 Paket 2 Görev 8 (`okul-arama-dialog.tsx`, Kilit karar 9
"`cmdk` eklenmez"), G65 K9 (lazy import dersi).
**Kullanıcı kararları (brainstorm, 2026-09-20):** K1 kapsam **sayfalar + öğrenci + veli + personel** · tasarım 5 bölüm onaylandı (↑/↓ klavye
gezinmesi DAHİL; arama düğmesi Topbar'da).
Numaralar: G73 · rapor `docs/audit/74` · migration YOK · pgTAP YOK (yeni RPC yok; RLS aynen).

## 0. Keşif (Fable, koda karşı grep — 2026-09-20)

| Kalem | Bugün | Kaynak |
|---|---|---|
| Emsal | `okul-arama-dialog.tsx` (platform paneli): `Dialog` + `Input` + istemci filtre; iki bölüm (Okullar sunucu RPC 300 ms debounce, ilk 8; Sayfalar `NAV_GRUPLARI` düz listesi `toLocaleLowerCase('tr')`); sorgu boşken sayfalar tam liste, okullar gizli; ok-tuşu gezinmesi "bilinçli devir". AdminShell `keydown` (`metaKey||ctrlKey` + `k`, `preventDefault`) `admin-shell.tsx:207-218`. Test `tests/features/okul-arama-dialog.test.tsx` (7 senaryo). | `features/platform-admin/components/okul-arama-dialog.tsx` |
| Nav ağacı | `nav-items.ts`: rol başına `*_PORTAL_OGELERI` + `*_KATEGORILER` (yönetici/öğretmen/muhasebe) + `VELI_OGELERI` düz; `NavItem {label, to, icon, izin?, end?}`. `nav-aktiflik.ts`: `navAgaciSec(rol, can)` (izin süzgeci), `tumOgeleriDuzlestir(agac)`, `hedefParcala`. | `components/layout/nav-items.ts:22-36, 255-340`, `nav-aktiflik.ts:64-100` |
| Topbar | Sağ blok sırası [Sabah/Öğle] · `QuickActions` · `NotificationBell` · Profil menüsü (`topbar.tsx:238-262`); mobil Sheet menü düğmesi solda. Klavye dinleyicisi YOK. | `components/layout/topbar.tsx` |
| Veri API'leri | `fetchChildrenPage(orgId, {search, classId, status}, cursor, locationId?)` — PostgREST, `turkishSearchVariants` `or()` zinciri, `PAGE_SIZE 25`, `deleted_at is null` (`children/api.ts:268-318`); `fetchGuardiansPage(orgId, {search, portalDurumu, classId, cokCocuk}, cursor)` (`guardians/api.ts:313`); `fetchStaffMembers(orgId, locationId?)` tam liste + `filterStaffRows(rows, search)` istemci süzgeci (`staff-members/api.ts:97,150`). Anahtarlar `childrenKeys`, `guardianKeys`, `staffKeys` (staff-members). Öğretmenin gördüğü çocuklar RLS ile kendi sınıfına kısıtlı (`current_teacher_child_ids`). | ilgili `api.ts` dosyaları |
| Hedef ekranlar | `/children/:childId` VAR. `/guardians`: detay `VeliDetaySheet`, `seciliVeliId` `useState` — URL'de YOK (`use-veliler.ts:107`; `?sekme=` var). `/staff`: `PersonelListesi({orgId, rows, leaves, canManage})` — satır URL'si/vurgusu YOK. | `routes/router.tsx:486`, `features/guardians/use-veliler.ts`, `features/staff-members/components/personel-listesi.tsx:54` |
| İzinler | `PermissionKey` (`packages/shared/src/permissions.ts`): `child.create` (owner/admin), `staff.manage` (owner/admin); öğrenci listesi rol kapısı YOK (RLS). `usePermission().can`, `useOrganization().organization.{organization_id, role, organizations.name}`, `useSession`. | `hooks/` |
| Bütçe/bekçiler | `check:bundle` ilk yükleme gzip bütçesi (`scripts/check-bundle-budget.mjs`); `appshell-lazy-guard` (AppShell lazy); `design-guard`, `kontrast`, `h1-parite-guard`; `LAYOUT_METIN` (`components/layout/messages.ts`) `menu/tema/sayac/...` anahtarları. | `apps/web/tests/` |

## 1. Kararlar

- **K0 Mimari:** paketsiz (emsal; `cmdk` EKLENMEZ). Yeni `components/layout/komut-kutusu.tsx` (+ saf yardımcı `komut-kutusu-mantik.ts`:
  sayfa süzgeci, bölüm birleştirme, roving index). AppShell'de `keydown` dinleyicisi + `aramaAcik` state; Topbar'a `onAramaAc` prop'lu düğme
  (`Search` ikonu, `aria-label`, `md:` üstü "⌘K / Ctrl+K" ipucu `kbd`). Diyalog gövdesi `React.lazy(() => import('./komut-kutusu'))` +
  `Suspense` — yalnız ilk açılışta yüklenir (giriş paketi bütçesi). Yeni RPC/migration/RLS YOK.
- **K1 Bölümler ve izinler:** Sayfalar (her rol; `navAgaciSec(rol, can)` → `tumOgeleriDuzlestir`) · Öğrenciler (rol ∈ owner/admin/teacher/
  accounting; RLS öğretmeni kendi sınıfına kısıtlar) · Veliler (`can('child.create')`) · Personel (`can('staff.manage')`). `parent` rolünde
  yalnız Sayfalar; izin yoksa o bölüm için İSTEK ATILMAZ ve bölüm render edilmez.
- **K2 Sorgu davranışı:** boş sorgu → sayfalar tam liste (rolün ağacı, kategori sırasıyla), veri bölümleri gizli; ≥ 2 karakter → 300 ms
  debounce (`ARAMA_GECIKME_MS` emsali) ile üç sorgu paralel (`useQuery`, `keepPreviousData`, `enabled` izin ∧ uzunluk); bölüm başına ilk 5
  sonuç (+ "daha fazla için listeye git" bağlantısı: `/children?arama=`… YOK — yalnız ilgili liste sayfasına düz bağlantı). Mevcut queryKey'ler
  (`childrenKeys.list…`, `guardianKeys…`, `staffKeys.list`) AYNEN → liste ekranlarıyla cache paylaşımı; kampüs süzgeci uygulanmaz (`locationId`
  undefined — tüm kampüsler).
- **K3 Hedefler:** sayfa → `to` · öğrenci → `/children/:childId` · veli → `/guardians?veli=<id>` — `useVeliler` mount'ta `?veli=` okur,
  `setSeciliVeliId`, sonra parametreyi URL'den siler (Sheet kapanınca temiz URL; yalnız EKLEME) · personel → `/staff?personel=<id>` —
  `routes/staff/index.tsx` parametreyi okuyup `PersonelListesi`'ne `vurguluId?: string` prop'u geçer; satır `ring-2 ring-accent` + `scrollIntoView`
  + `aria-current`, 3 s sonra vurgu düşer (mevcut props korunur, yeni prop isteğe bağlı). Seçim → `navigate` + diyalog kapanır.
- **K4 Klavye:** ↑/↓ bölümler arası düz roving index (`aria-activedescendant`, `role="listbox"`/`role="option"`, bölüm başlıkları
  `role="presentation"`), Enter aktif öğeyi seçer, Esc kapatır (Radix). Sorgu değişince index 0'a döner. Tıklama da seçer.
- **K5 Durumlar:** veri bölümü yükleniyor → 2 satır Skeleton; boş → bölüm gizli, hepsi boşsa "Sonuç bulunamadı"; hata → bölüm içi kısa metin
  (sayfalar yine listelenir; toast yok); yetkisiz → bölüm yok (K1).
- **K6 Metinler:** `LAYOUT_METIN.arama.{dugmeAria, kisayol, yerTutucu, bolumSayfalar, bolumOgrenciler, bolumVeliler, bolumPersonel, yukleniyor,
  bosSonuc, bolumHata, listeyeGit}`; öğrenci satırı "Ad Soyad · sınıf/durum", veli satırı "Ad Soyad · N çocuk", personel "Ad · rol etiketi"
  (mevcut label map'ler: `childStatusLabel`, `staffRoleLabel` — yeni etiket açılmaz).

## 2. Bileşen sözleşmeleri

- `komut-kutusu-mantik.ts` (saf): `sayfalariSuz(ogeler: NavItem[], sorgu: string): NavItem[]` (tr küçük harf, boş sorgu → tümü) ·
  `bolumleriBirlestir({sayfalar, ogrenciler, veliler, personel}): KomutSatiri[]` (`{id, bolum, etiket, altEtiket?, hedef}`; her bölüm ≤ 5) ·
  `sonrakiIndex(i, uzunluk, yon)`.
- `KomutKutusu({open, onOpenChange})`: `useOrganization`, `usePermission`, `useNavigate`; `Dialog` (`DialogTitle` görsel gizli, `DialogDescription`
  ipucu); `Input` `autoFocus`, `role="combobox"`, `aria-controls`, `aria-expanded`, `aria-activedescendant`; liste `ul role="listbox"`.
- Topbar: `onAramaAc: () => void` yeni prop (isteğe bağlı; yoksa düğme render edilmez — `AdminShell`'e dokunulmaz).
- AppShell: `const [aramaAcik, setAramaAcik] = useState(false)`; `useEffect` keydown (AdminShell kalıbı; girdi odağı istisnası gerekmez);
  `<Suspense fallback={null}>{aramaAcik ? <KomutKutusuLazy open onOpenChange={setAramaAcik} /> : null}</Suspense>`.

## 3. Testler

- **vitest:** `tests/components/komut-kutusu.test.tsx` — (1) boş sorguda rolün sayfaları listelenir, hiçbir veri API'si çağrılmaz; (2) 'ay' →
  300 ms sonra `fetchChildrenPage`/`fetchGuardiansPage`/`fetchStaffMembers` çağrılır (owner), ilk 5; (3) `teacher` → yalnız çocuk isteği;
  (4) `parent` → yalnız sayfalar, düğme/dialog çalışır; (5) tıklama ve Enter → `navigate` hedefi + kapanış; (6) ↑/↓ `aria-activedescendant`
  bölüm sınırını geçer; (7) bir API hatası → bölüm hata metni, diğerleri listelenir; (8) `?veli=`/`?personel=` hedef biçimi ·
  `tests/components/komut-kutusu-mantik.test.ts` (saf) · `app-shell.test.tsx` +2 (Ctrl+K açar; Topbar düğmesi açar; lazy import `vi.mock`) ·
  `tests/features/use-veliler.test.tsx`(varsa; yoksa yeni) `?veli=` → `seciliVeliId` + URL temizliği · `personel-listesi.test.tsx` `vurguluId`
  satır `aria-current` · otomatik: `appshell-lazy-guard`, `design-guard`, `kontrast`, `h1-parite-guard`; `npm run build` + `check:bundle` yeşil
  (ilk yükleme bütçesi aşılmaz — lazy).
- **e2e `apps/web/e2e/komut-kutusu.spec.ts`:** kurucu girişi → `Control+K` → öğrenci adı → `/children/<id>`; veli adı → `/guardians?veli=` ve
  Sheet açık; personel adı → `/staff` satır `aria-current`; öğretmen girişi (kurulum: `personelEkle` + `davetTokenGetir`) → başka sınıfın
  çocuğu listelenmez. 3 ardışık koşu yeşil.
- **Görsel tur (Fable):** açık/koyu, 1280/375 (mobilde Dialog tam genişlik, klavye üstünde liste kaydırılabilir).

## 4. Güvenlik ve KVKK

Yeni veri yolu yok: aynı PostgREST sorguları, aynı RLS. İzin yoksa istek atılmaz. Sonuçlar cache'te liste ekranlarıyla aynı ömürde; arama
metni URL'ye/log'a yazılmaz. `parent` rolü veri araması göremez.

## 5. Kapsam dışı

QR kiosk (`/kiosk`, v1.1) · hızlı eylemler komut kutusunda (`QuickActions` ayrı kalır) · sınıf/duyuru/evrak/aidat araması · son aramalar ·
sunucu taraflı birleşik arama RPC'si · kampüs süzgeci · platform paneli diyaloğuna dokunuş.

## 6. Uygulama sırası (writing-plans için öneri)

Dalga A (Sonnet-A: `komut-kutusu-mantik.ts` + test, `LAYOUT_METIN.arama`, `komut-kutusu.tsx` + test; Sonnet-B: `use-veliler` `?veli=`,
`routes/staff/index.tsx` + `personel-listesi` `vurguluId`, Topbar düğmesi + AppShell dinleyici/lazy + `app-shell.test`) → Dalga B (e2e +
görsel tur ön düzeltmeleri) → Dalga C (Fable: görsel tur; build + `check:bundle`; docs — teknik-mimari §10.1/§11.1 notu, §19; yol haritası 8.7;
rapor 74; hafıza).
