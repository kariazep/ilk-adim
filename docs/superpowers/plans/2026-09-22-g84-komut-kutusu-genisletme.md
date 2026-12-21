# G84 — C5: Komut Kutusu Genişletmeleri (Envanter Rev. 2 C5, T1–T3) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile tek dalga (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz. Her Workflow
> çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`; canlı `aa9b3fed`). Brainstorming
> sınıflandırması: **bounded** (G73 komut kutusuna üç bölüm + bir liste vurgusu; kullanıcı 2026-09-22 "T1–T3" + "Sekme oturumu, kişiler dahil").

**Hedef:** Okul kabuğu komut kutusuna (⌘K/Ctrl+K, `components/layout/komut-kutusu.tsx`) (T1) **hızlı eylemler** bölümü (`QuickActions` ile TEK
katalog; kutu boşken hepsi, yazınca etiketle süzülür), (T2) **Sınıflar** (`/classes/:id`) ve **Duyurular** (`/announcements?duyuru=<id>` + listede
3 s vurgu — personel `?personel=` kalıbı) bölümleri, (T3) **son kullanılanlar** (kutu boşken son 5 açılan satır; `sessionStorage`, kullanıcı+org
anahtarlı, kişiler dahil — kullanıcı kararı). Evrak araması YAPILMAZ (çocuk kartı › Evrak sekmesi hedef); birleşik sunucu RPC'si ERTELENDİ (T4).

**Mimari:** Saf modüller: `hizli-eylemler-katalog.ts` (`HIZLI_EYLEMLER` + `hizliEylemleriSuz`), `son-kullanilanlar.ts` (`sessionStorage` okuma/yazma,
try/catch, ≤ 5, id'ye göre tekilleştirme), `komut-kutusu-mantik.ts` (`KomutSatiri.bolum` genişler: `'eylem' | 'sinif' | 'duyuru'`; `bolumleriBirlestir`
yeni girdiler). Bileşen: iki yeni `useQuery` (`fetchClasses` / `fetchAnnouncements` — liste ekranlarıyla AYNI veri şekli olduğundan aynı anahtar
uzayı MEŞRU: `classKeys.list(orgId, kampus?)`, `announcementKeys.list(orgId, kampus?)`; G73 dersi yalnız farklı şekil için). Migration YOK, RLS YOK.

**Stack:** React 19 + TanStack Query + react-router; `components/ui` (`Dialog`, `Input`, `Button`); vitest/RTL; Playwright.

**Spec:** bu planın §0'ı. Kaynak: envanter Rev. 2 C5, G73 spec §5, rapor 74 §5, teknik-mimari §11.1 G73/G74 notu.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-22)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | **T1 hızlı eylemler** | `quick-actions.tsx` `EYLEMLER` (izin `child.create` / `announcement.publish` / `report.write` / `staff.manage`; `/children/new`, `/announcements/new`, `/reports/new`, `/staff`; lucide ikonlar) dosya-yerel. **Karar:** katalog `hizli-eylemler-katalog.ts`'e çıkar (`HIZLI_EYLEMLER`, `HizliEylem` tipi export), `QuickActions` onu tüketir (davranış aynı); komut kutusunda bölüm `'eylem'`: kutu boşken izinli hepsi (≤ 4), yazınca `hizliEylemleriSuz(eylemler, sorgu)` (`sayfalariSuz` ile aynı `toLocaleLowerCase('tr')` içerme kuralı); satır etiketi = eylem etiketi, alt etiket yok; hedef = `to`. Sıra: Son kullanılanlar → Hızlı eylemler → Sayfalar → Öğrenciler → Veliler → Personel → Sınıflar → Duyurular. |
| K2 | **T2 sınıflar** | `fetchClasses(orgId, locationId?)` → `ClassSummary[]` (`id, name, ageGroup, academicYear, shift…`); `/classes/:classId` rotası var. **Karar:** bölüm `'sinif'` (rol ≠ parent; öğretmen RLS ile kendi sınıfı), sorgu ≥ 2 karakter, istemci süzgeci `turkishSearchVariants` ile `name` üzerinde (`@shared/turkish-search`), `BOLUM_TAVANI` 5; alt etiket `arama.sinifAlt(ageGroup, academicYear)` (yaş grubu yoksa yalnız yıl); hedef `/classes/${id}`; anahtar `classKeys.list(orgId, kampus?)` (`kampusAnahtari`/`kampusFiltresi` mevcut yardımcılar — öğrenci bölümüyle aynı kampüs daralması, G74 K1). |
| K3 | **T2 duyurular** | `fetchAnnouncements(orgId, limit, locationId?)` → `AnnouncementRow[]` (`id, title, body, publishedAt…`), yayınlanmış + silinmemiş; `/announcements` liste, detay rotası YOK. **Karar:** bölüm `'duyuru'` (rol ≠ parent), sorgu ≥ 2, istemci süzgeci `title` üzerinde (varyantlar), limit 50 (`fetchAnnouncements(orgId, 50, kampus)`), anahtar `announcementKeys.list(orgId, kampus?)`; alt etiket `arama.duyuruAlt(publishedAt)` (kısa tarih, mevcut tarih biçimleyici); hedef `/announcements?duyuru=${id}`. `routes/announcements/index.tsx`: `?duyuru=<id>` okunur (`[searchParams]` efekti — remount olmadan; G73 dersi), ilgili duyuru satırına 3 s `aria-current="true"` + halka + `scrollIntoView`, parametre silinir (`PersonelListesi` `vurguluId`/`vurguSayaci` kalıbı; liste sekmesi "İncele"/pano hangi sekmedeyse o sekmeye geçilir — Sonnet dosyayı okuyup belirler). |
| K4 | **T3 son kullanılanlar** | **Kullanıcı kararı:** `sessionStorage` (sekme kapanınca silinir), kişiler dahil. **Karar:** `son-kullanilanlar.ts`: anahtar `ilkadim.komut.son.${userId}.${orgId}` (kullanıcı+org — aynı sekmede başka kullanıcı görmez), değer `KomutSatiri[]` (`id, bolum, etiket, altEtiket?, hedef`), en fazla `SON_KULLANILAN_TAVANI = 5`, en yeni başta, aynı `id` tekilleştirilir; `oku(userId, orgId)` / `ekle(userId, orgId, satir)`; tüm erişimler try/catch (özel pencere/kapalı depolama → boş/no-op). Kutu boşken bölüm `'son'` başlığı "Son kullanılanlar" (satırlar özgün `bolum`u korur ama listede `son` bölümünde render edilir — `id` çakışmasın diye `son:${id}`); satır seçilince (tık/Enter) `ekle` çağrılır, ardından `navigate`. Yazınca bölüm gizlenir. `signOut` değişmez (anahtar kullanıcıya bağlı). |
| K5 | Sözlük | `LAYOUT_METIN.arama`: `bolumSonKullanilanlar`, `bolumHizliEylemler`, `bolumSiniflar`, `bolumDuyurular`, `sinifAlt(yasGrubu, yil)`, `duyuruAlt(tarih)`; `yerTutucu` → "Sayfa, öğrenci, veli, personel, sınıf ya da duyuru ara…". `ANNOUNCEMENTS_METIN` vurgu için metin gerekmiyorsa eklenmez. |
| K6 | Kapsam dışı | birleşik arama RPC'si (T4 ertelendi) · evrak araması · aidat araması · platform paneli ⌘K · kampüs süzgeci dışı arama · son kullanılanların silinme düğmesi. |

## Küresel kısıtlar

- `apps/web`: metin yalnız sözlükten; ham `<button>`/`<input>`/`<a>` yok; token dışı sınıf yok; `dark:` yok; klavye gezintisi (`↑/↓/Enter`, `aria-activedescendant`)
  yeni bölümleri de kapsar; `BOLUM_TAVANI` 5 (sayfalar ve hızlı eylemler tam liste — spec K2 kalıbı). Bundle: `komut-kutusu.tsx` `React.lazy` — yeni modüller
  onun paketinde kalır (giriş paketi artmaz; `check:bundle` Fable'da).
- Sorgu anahtarları: `classKeys.list` / `announcementKeys.list` liste ekranlarıyla aynı VERİ ŞEKLİ olduğu için paylaşılır (yorumla gerekçelenir); öğrenci/veli
  anahtar ayrımı (G73) aynen.
- `sessionStorage` erişimi yalnız `son-kullanilanlar.ts` içinde, try/catch; testlerde `window.sessionStorage` gerçek (jsdom) — `beforeEach` temizler.
- Sonnet'ler `npm run build` KOŞMAZ; hedefli `vitest run` + `tsc --noEmit` + `eslint`; e2e Opus koşar (build sonrası — Playwright `vite preview` bayat dist dersi).
- Grep ölçütleri yorum saymaz; kapsam adları `ls`'ten; Fable taslakları scratchpad'de.

## Arayüzler (Opus bölmeden ÖNCE sabit)

- `components/layout/hizli-eylemler-katalog.ts`: `export interface HizliEylem { izin: PermissionKey; etiket: string; to: string; Ikon: LucideIcon }`;
  `export const HIZLI_EYLEMLER: readonly HizliEylem[]` (mevcut 4 eylem, aynı sıra); `export function hizliEylemleriSuz(eylemler: readonly HizliEylem[], sorgu: string): HizliEylem[]`.
- `components/layout/son-kullanilanlar.ts`: `export const SON_KULLANILAN_TAVANI = 5`; `export function sonKullanilanAnahtari(userId: string, orgId: string): string`;
  `export function sonKullanilanlariOku(userId: string, orgId: string): KomutSatiri[]`; `export function sonKullanilanEkle(userId: string, orgId: string, satir: KomutSatiri): KomutSatiri[]`
  (yeni listeyi döner; `bolum === 'son'` satırı geldiyse özgün satır olarak saklanır — `id` `son:` öneksiz).
- `komut-kutusu-mantik.ts`: `KomutSatiri.bolum: 'son' | 'eylem' | 'sayfa' | 'ogrenci' | 'veli' | 'personel' | 'sinif' | 'duyuru'`;
  `bolumleriBirlestir(p: { sonKullanilanlar: KomutSatiri[]; eylemler: HizliEylem[]; sayfalar; ogrenciler; veliler; personel; siniflar: ClassSummary[]; duyurular: AnnouncementRow[] })`
  → K1 sırası; `siniflariSuz(siniflar, sorgu)` / `duyurulariSuz(duyurular, sorgu)` (varyantlı `includes`).
- `routes/announcements/index.tsx`: `?duyuru=<id>` → vurgu; URL parametresi okunduktan sonra silinir (`setSearchParams` replace).
- Sözlük anahtarları K5'teki gibi.

---

## Dalga A — Tek koşu (`G84-A`) — Sonnet-A ‖ Sonnet-B

### Sonnet-A — Saf modüller + katalog + sözlük + birim testleri (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Create: `apps/web/src/components/layout/hizli-eylemler-katalog.ts`, `apps/web/src/components/layout/son-kullanilanlar.ts`
- Modify: `apps/web/src/components/layout/komut-kutusu-mantik.ts`, `apps/web/src/components/layout/quick-actions.tsx`, `apps/web/src/components/layout/messages.ts`
- Modify (test): `apps/web/tests/components/komut-kutusu-mantik.test.ts` · Create (test): `apps/web/tests/components/hizli-eylemler-katalog.test.ts`,
  `apps/web/tests/components/son-kullanilanlar.test.ts`

**Adımlar:**
1. Katalog modülü (Arayüzler) + `quick-actions.tsx` `EYLEMLER` yerine `HIZLI_EYLEMLER` (davranış/DOM aynı). Test +3 (`hizliEylemleriSuz`: boş sorgu hepsi;
   "öğr" → Öğrenci Ekle; Türkçe küçük/büyük harf duyarsız "DUYURU").
2. `son-kullanilanlar.ts` (K4). Test +6 (boş depo → `[]`; ekle → başta; aynı id tekrar → tek ve başta; 6. ekleme → 5 kalır, en eski düşer; bozuk JSON → `[]`
   ve ekle üzerine yazar; `sessionStorage` erişimi atarsa (mock `getItem` throw) → `[]`/no-op).
3. `komut-kutusu-mantik.ts`: `bolum` genişler, `bolumleriBirlestir` yeni girdiler + K1 sırası; `siniflariSuz`/`duyurulariSuz`. Test +5 (sıra; sınıf satırı hedef/alt
   etiket; duyuru satırı hedef; son kullanılan satır `son:` id; tavan 5).
4. `messages.ts` K5. `npx tsc --noEmit` 0; `eslint` 5 dosya 0; üç test dosyası yeşil. Kırmızı önce: yeni testler eski kodda KIRMIZI (modül yokken derleme
   hatası da kırmızı sayılır; kanıt raporda).

**Kabul (Sonnet-A):** (1) imzalar Arayüzler ile birebir; `quick-actions.tsx` katalogdan tüketir, dosya-yerel `EYLEMLER` yok; (2) `son-kullanilanlar.ts` tüm
`sessionStorage` erişimleri try/catch, tavan 5, tekilleştirme; (3) mantık testleri +5, katalog +3, son kullanılanlar +6; mevcut 14 mantık testi değişmedi;
(4) tsc/eslint 0; diff yalnız kapsam.

### Sonnet-B — Bileşen + duyuru listesi vurgusu + bileşen/rota testleri + e2e (yalnız bu dosyalar)

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/components/layout/komut-kutusu.tsx`, `apps/web/src/routes/announcements/index.tsx`
- Modify (test): `apps/web/tests/components/komut-kutusu.test.tsx`, `apps/web/tests/routes/announcements-index.test.tsx`, `apps/web/e2e/komut-kutusu.spec.ts`

**Adımlar:**
1. `komut-kutusu.tsx`: `useOrganization` (`userId` — mevcut hook'tan; yoksa `supabase.auth` yerine hook'un sağladığı kimlik, Sonnet doğrular) + `orgId`; kutu boşken
   `sonKullanilanlariOku` + izinli `HIZLI_EYLEMLER`; yazınca `hizliEylemleriSuz`; iki yeni `useQuery` (K2/K3; `enabled` rol ≠ parent && sorgu ≥ 2); `bolumleriBirlestir`
   yeni girdilerle; `sec(satir)` → `sonKullanilanEkle` → `onOpenChange(false)` → `navigate`; bölüm başlıkları K1 sırasıyla (`renderVeriBolum` sınıf/duyuru için
   yükleniyor/hata dalları aynen); `bosSonucGoster` yeni sorguları da sayar; `yerTutucu` sözlükten. Klavye: `satirlar` sırası = render sırası (mevcut kalıp).
2. `routes/announcements/index.tsx`: `?duyuru=<id>` (K3) — `useSearchParams`, `[searchParams]` efekti, `vurguluId` + `vurguSayaci` state, ilgili satır `aria-current`
   3 s + `scrollIntoView({ block: 'center' })`, parametre `setSearchParams(…, { replace: true })` ile silinir; satır render'ında `id={`duyuru-${id}`}`.
3. Testler: `komut-kutusu.test.tsx` +5 (boş sorguda "Hızlı eylemler" bölümü izinli eylemler + "Son kullanılanlar" `sessionStorage`'dan; 'sın' → `fetchClasses`
   çağrısı + satır hedef `/classes/<id>`; 'duy' → `fetchAnnouncements(orgId, 50, …)` + hedef `/announcements?duyuru=<id>`; satır seçilince `sessionStorage`
   anahtarı 1 kayıt; parent rolünde sınıf/duyuru API'leri çağrılmaz); `announcements-index.test.tsx` +2 (`?duyuru=<id>` → satır `aria-current` + parametre
   silinir; bilinmeyen id → vurgu yok); e2e `komut-kutusu.spec.ts` +1 test (kurucu: Ctrl+K boşken "Öğrenci Ekle" görünür → Enter → `/children/new`; Ctrl+K "sınıf"
   → fikstür sınıfı → `/classes/<id>`; Ctrl+K boşken "Son kullanılanlar" altında o sınıf; "duyuru" → fikstür duyurusu → `/announcements` + `aria-current` satır).
   Kırmızı önce: yeni testler eski kodda KIRMIZI.
4. `npx tsc --noEmit` 0; `eslint` 5 dosya 0; iki vitest dosyası + `tests/design-guard.test.ts` yeşil.

**Kabul (Sonnet-B):** (1) sekiz bölüm K1 sırasıyla; hızlı eylemler yalnız izinli; son kullanılanlar yalnız boş sorguda, seçimde yazılır; (2) sınıf/duyuru bölümleri
rol ≠ parent && sorgu ≥ 2; anahtarlar `classKeys.list`/`announcementKeys.list`; (3) `?duyuru=` vurgusu 3 s + parametre silinir, remount olmadan çalışır; (4) metin yalnız
sözlükten; ham elemanlar yok; (5) testler komut-kutusu +5, announcements-index +2, e2e +1; tsc/eslint 0; diff yalnız kapsam.

### Opus kapısı (Dalga A)

- Sahiplik `git diff --name-only` (A 8 dosya, B 5 dosya; ortak yok). `tsc` 0; `eslint apps/web/src apps/web/tests apps/web/e2e` 0; hedefli vitest (5 test dosyası +
  `design-guard` + `h1-parite-guard`) yeşil; `npm run build` (Opus) + `npx playwright test --config=e2e/playwright.config.ts komut-kutusu` yerelde yeşil;
  `check:bundle` giriş paketi artmadı (komut kutusu lazy).
- Mutasyonlar: (a) `sonKullanilanEkle` tavanı kalkınca test KIRMIZI; (b) `hizliEylemleriSuz` `toLocaleLowerCase('tr')` → `toLowerCase()` iken "DUYURU"/"öğr" testi
  KIRMIZI (İ/ı); (c) `komut-kutusu.tsx`'te `enabled` rol kontrolü kalkınca parent testi KIRMIZI; (d) `announcements/index.tsx`'te parametre silme kalkınca test
  KIRMIZI; (e) `quick-actions.tsx` katalog yerine yerel dizi dönünce katalog testi (QuickActions render) — bilgi.
- Karar: kabul / ret (bulgu → sahibi, en fazla 2 tur) / yükseltildi.

> **A KAPANDI 2026-09-22** — `wf_6b5ee2bb` (7 ajan ≈ 1,12 M, 40 dk, kabul tur 1). Commit'ler `c8cc18d4` (A) · `3b9a92c8` (B). **G84 KAPANDI** — rapor `docs/audit/84-komut-kutusu-genisletme.md`.

## Kapanış (Fable)

`npm run build` + `npm run lint` + `check:bundle` + TAM vitest + e2e → iki `feat(g84)` commit'i → rapor `docs/audit/84-komut-kutusu-genisletme.md` →
teknik-mimari §11.1 G73 notuna G84 eki + §19 → envanter C5 (T1–T3 KAPANDI, T4 ertelendi) → hafıza. Migration yok (CLAUDE.md damga aynı). Push YOK.

**Tahmin:** 1 koşu · 4 ajan ≈ 0,8–1,0 M · ≈ 40 dk.
