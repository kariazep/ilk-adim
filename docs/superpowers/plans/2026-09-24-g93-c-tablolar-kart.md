# G93-C — Tablolar → mobil kart listesi (`VeriTablosu` + `useKartGorunumu`), filtre şeritleri — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`. İki koşu: **C-1** (altyapı + yüksek trafikli 8 tablo) ve **C-2** (kalan 12 tablo). C-2, C-1 commit'inden sonra. Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run <dosya>`; e2e yalnız Fable kapısında. Commit Fable'ındır.

**Hedef:** 375–767 px'te veri tabloları yatay kaydırma yerine erişilebilir kart listesi olarak görünsün; ≥ 768 px'te tablo değişmeden kalsın; filtre alanları mobilde tam genişlik olsun. Masaüstü görünümü ve mevcut testler/e2e locator'ları **korunur**.

**Spec:** `docs/superpowers/specs/2026-09-24-g93-arayuz-cila-programi-design.md` §1.1 R2, R8, R9; §3 Dalga C.

**Mimari (karar):** `hooks/use-kart-gorunumu.ts` — `useKartGorunumu(esik = 'md'): boolean` (`matchMedia('(max-width: 767.98px)')`, `lg` için `1023.98px`; `matchMedia` yoksa (jsdom/SSR) **false** → tablo). `components/ui/veri-tablosu.tsx` — `VeriTablosu` kanca `true` iken YALNIZ `kartlar` (`role="list"`), `false` iken YALNIZ tabloyu render eder (ikisi aynı anda DOM'da DEĞİL — platform `AdminTablo`'nun CSS ikilisinden farklı, bilinçli: jsdom ve Desktop-Chrome e2e tabloyu görür, locator/tekil-eşleşme testleri kırılmaz). `VeriKarti` = `AdminKart` ile aynı API (`baslik`, `rozet`, `alanlar[{etiket,deger}]`, `islemler`). Filtre kalıbı: `w-full sm:w-56` (Input/SelectTrigger), 3+ filtre `grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4` (label+alan çiftleri).

**Tech:** React 19, Tailwind v4, Radix, Vitest (jsdom — `window.matchMedia` yok; kanca testinde `vi.stubGlobal`), Playwright (Fable kapısı).

## Küresel Kısıtlar

- design-guard kuralları; metin yalnız `messages.ts`; yeni bağımlılık YOK; `app.css` DEĞİŞMEZ.
- `components/ui` `features/` ithal etmez; `AdminTablo` (platform) DEĞİŞMEZ — yalnız `TABLO_BASLIK_HUCRESI`/`TABLO_HUCRE` sabitlerini `ui/veri-tablosu`'ndan ithal eder (dize aynı; `tests/features/admin-tablo.test.tsx` aynen yeşil).
- Tablo sütunları, satır eylemleri, `MaskeliDeger`/KVKK maske davranışı, `data-testid`'ler DEĞİŞMEZ; kart aynı verileri aynı bileşenlerle gösterir (Badge/ClassBadge/MaskeliDeger/Button aynen).
- Her kartın erişilebilir adı: `VeriKarti` `role="listitem"` + `aria-label={baslikMetni}` (baslik string değilse `ariaLabel` prop'u ZORUNLU).
- Kart içi satır eylemleri `flex flex-wrap gap-2`; birden çok düğme varsa ilkine primary, diğerleri mevcut varyant (B-2 kuralı korunur).
- Mevcut testler silinmez/gevşetilmez; yeni "kart görünümü" testleri ayrı dosyada (`*-kart.test.tsx`, `vi.mock` ile kanca `true`).

## İnceleme Odağı

1. **767/768 sınırında geçiş:** `matchMedia` change olayında tablo↔kart anlık geçer, state kaybolmaz (filtreler/seçimler üst bileşende). → C-1 A1 kanca testi (listener + change).
2. **`matchMedia` yokken tablo:** jsdom ve eski WebView'de kart değil tablo. → A1 testi `matchMedia` undefined → false.
3. **Kartta maskeli telefon "Göster" logu:** `MaskeliDeger` kartta da `onGoster` → `logPiiView` çağırır. → C-1 B2 (veli-listesi) kart testi `onGoster` mock çağrısı.
4. **Boş ve yükleniyor durumları kartta da:** liste boşken `EmptyState` aynı, iskelet aynı (kart yolu ayrı iskelet üretmez). → tüketici kart testlerinde boş dizi → `EmptyState`.
5. **Kampüs sütunu koşullu (kampusGorunur):** kartta da yalnız 2+ kampüste. → children/fees/applications kart testlerinde `kampusGorunur=false` → alan yok.

---

# KOŞU C-1 — Altyapı + yüksek trafikli tablolar

> **Durum 2026-09-24:** KAPANDI (koşu `wf_f93c60bd-61a`, kabul tur 0). Fikstür test adları koşu sırasında düzeltildi (children-list / fees-index / settings-members). Düşük bulgu devri → C-2: `lottery/applications.tsx` `ApplicationKart` boş Fragment `islemler` (eylem yoksa `undefined`).

## Bölümleme (Opus için öneri)

| Sahip | Başlık | Dosyalar |
|---|---|---|
| **Sonnet-A** | Altyapı + Öğrenciler + Aidat planları + Hesaplar/Davetler + Yoklama geçmişi filtreleri | `apps/web/src/hooks/use-kart-gorunumu.ts` (yeni), `apps/web/tests/hooks/use-kart-gorunumu.test.tsx` (yeni), `apps/web/src/components/ui/veri-tablosu.tsx` (yeni), `apps/web/tests/ui/veri-tablosu.test.tsx` (yeni), `apps/web/src/features/platform-admin/components/admin-tablo.tsx` (yalnız sabit ithali), `apps/web/src/routes/children/index.tsx`, `apps/web/tests/routes/children-kart.test.tsx` (yeni), `apps/web/src/routes/fees/plans.tsx`, `apps/web/tests/routes/fees-plans-kart.test.tsx` (yeni), `apps/web/src/routes/settings/okul/hesaplar.tsx`, `apps/web/tests/routes/hesaplar-kart.test.tsx` (yeni), `apps/web/src/routes/attendance/history.tsx` (yalnız filtre genişliği), `apps/web/src/routes/dev/showcase/group3-section.tsx` (VeriTablosu sergisi), teknik-mimari §9.3 (Grup 3'e `VeriTablosu`/`VeriKarti`) + §10.6 tablo satırı |
| **Sonnet-B** | Aidatlar + Dekont kuyruğu + Veliler/Kişiler + Başvurular | `apps/web/src/routes/fees/index.tsx`, `apps/web/tests/routes/fees-kart.test.tsx` (yeni), `apps/web/src/features/fees/components/dekont-kuyrugu.tsx`, `apps/web/tests/features/fees/dekont-kuyrugu-kart.test.tsx` (yeni), `apps/web/src/features/guardians/components/veli-listesi.tsx`, `apps/web/src/features/guardians/components/kisi-listesi.tsx`, `apps/web/tests/features/guardians/kart.test.tsx` (yeni), `apps/web/src/routes/lottery/applications.tsx`, `apps/web/tests/routes/lottery-applications-kart.test.tsx` (yeni) |

**Arayüz (A üretir, B tüketir — Opus ÖNCEDEN yazar):**
```ts
// apps/web/src/hooks/use-kart-gorunumu.ts
export type KartEsigi = 'md' | 'lg';
export function useKartGorunumu(esik?: KartEsigi): boolean; // md → '(max-width: 767.98px)', lg → '(max-width: 1023.98px)'; matchMedia yoksa false
// apps/web/src/components/ui/veri-tablosu.tsx
export const TABLO_BASLIK_HUCRESI = 'h-11 px-4 text-caption font-semibold text-natural-text-muted';
export const TABLO_HUCRE = 'h-11 px-4 text-body text-natural-text';
export interface VeriTablosuKolon { anahtar: string; icerik: ReactNode; ariaSort?: 'ascending' | 'descending' | 'none'; hizala?: 'sol' | 'sag' }
export interface VeriTablosuProps { kolonlar: ReadonlyArray<string | VeriTablosuKolon>; children: ReactNode /* <tbody> satırları */; kartlar: ReactNode /* VeriKarti listesi */; etiket: string; esik?: KartEsigi; className?: string; 'data-testid'?: string }
export function VeriTablosu(props: VeriTablosuProps): JSX.Element; // kanca true → <div role="list" aria-label={etiket} className="flex flex-col gap-3">{kartlar}</div>; false → <Card className="overflow-x-auto"><table className="w-full border-collapse text-left" aria-label={etiket}><thead className="bg-natural-cream"><tr className="border-b border-natural-border-subtle">…th scope="col"…</tr></thead><tbody>{children}</tbody></table></Card>
export interface VeriKartiProps { baslik: ReactNode; ariaLabel?: string; rozet?: ReactNode; alanlar?: ReadonlyArray<{ etiket: string; deger: ReactNode }>; islemler?: ReactNode; 'data-testid'?: string }
export function VeriKarti(props: VeriKartiProps): JSX.Element; // <Card role="listitem" aria-label={ariaLabel ?? (typeof baslik === 'string' ? baslik : undefined)} className="flex flex-col gap-3 p-4"> başlık satırı (flex-wrap; baslik min-w-0 text-body font-semibold; rozet shrink-0) · <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1"> · islemler <div className="flex flex-wrap justify-end gap-2">
```
Sonnet-B, A'nın dosyası hazır olmadan derleyemez → Opus bölümleme notu: **B işe `veri-tablosu.tsx`/`use-kart-gorunumu.ts` imzasını yukarıdaki sözleşmeden alarak başlar; `tsc` kanıtını A'nın dosyası göründükten sonra üretir** (aynı koşuda paralel; A ilk 10 dakikada altyapıyı yazar — Opus A'ya "önce A1+A2, sonra tüketiciler" sırasını yazar).

## Görev A1: `useKartGorunumu` kancası (Sonnet-A)

- [ ] **Test (kırmızı)** `tests/hooks/use-kart-gorunumu.test.tsx`:
```tsx
import { renderHook, act } from '@testing-library/react';
import { useKartGorunumu } from '../../src/hooks/use-kart-gorunumu';
function mockMatchMedia(eslesir: boolean) {
  const dinleyiciler = new Set<(e: { matches: boolean }) => void>();
  const mql = { matches: eslesir, media: '', addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => dinleyiciler.add(cb), removeEventListener: (_: string, cb: (e: { matches: boolean }) => void) => dinleyiciler.delete(cb) };
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mql));
  return { tetikle: (m: boolean) => act(() => dinleyiciler.forEach((cb) => cb({ matches: m }))) };
}
describe('useKartGorunumu', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('matchMedia yokken false (tablo)', () => { vi.stubGlobal('matchMedia', undefined); expect(renderHook(() => useKartGorunumu()).result.current).toBe(false); });
  it('md eşiği (max-width: 767.98px) eşleşince true', () => { mockMatchMedia(true); expect(renderHook(() => useKartGorunumu()).result.current).toBe(true); expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 767.98px)'); });
  it('lg eşiği 1023.98px sorgusu', () => { mockMatchMedia(false); renderHook(() => useKartGorunumu('lg')); expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 1023.98px)'); });
  it('change olayında güncellenir, unmount\'ta dinleyici kalkar', () => { const m = mockMatchMedia(false); const { result, unmount } = renderHook(() => useKartGorunumu()); m.tetikle(true); expect(result.current).toBe(true); unmount(); });
});
```
- [ ] **Uygula** `src/hooks/use-kart-gorunumu.ts`: `useSyncExternalStore` YERİNE basit `useState` + `useEffect` (`mql.addEventListener('change', …)`); ilk değer `typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(sorgu).matches : false`.
- [ ] `npx vitest run tests/hooks/use-kart-gorunumu.test.tsx` yeşil.

## Görev A2: `VeriTablosu` + `VeriKarti` (Sonnet-A)

- [ ] **Test (kırmızı)** `tests/ui/veri-tablosu.test.tsx`: (a) kanca `false` (matchMedia yok) → `getByRole('table')` var, `queryByRole('list')` yok, her `th` `scope="col"` + `TABLO_BASLIK_HUCRESI` sınıfları; (b) `vi.mock('../../src/hooks/use-kart-gorunumu', () => ({ useKartGorunumu: () => true }))` ayrı dosya `tests/ui/veri-tablosu-kart.test.tsx` → `getByRole('list', { name: etiket })`, `queryByRole('table')` yok, `VeriKarti` `listitem` + `aria-label`; `hizala: 'sag'` kolon `text-right`.
- [ ] **Uygula** `src/components/ui/veri-tablosu.tsx` (sözleşme yukarıda). `admin-tablo.tsx`: yerel sabit tanımlarını sil, `import { TABLO_BASLIK_HUCRESI, TABLO_HUCRE } from '../../../components/ui/veri-tablosu'` + aynı adlarla yeniden dışa aktar (tüketiciler değişmez).
- [ ] `npx vitest run tests/ui/veri-tablosu*.test.tsx tests/features/admin-tablo.test.tsx tests/routes/admin-organizations.test.tsx` yeşil; `tsc` 0.
- [ ] Showcase `group3-section.tsx`: `VeriTablosu` örneği (3 satır, kart görünümü için `esik="lg"` ile dar demoda görülebilir açıklama).

## Görev A3: `/children` (Sonnet-A)

**Dosya:** `src/routes/children/index.tsx:352-398` (tablo) + `ChildTableRow` (`:414-489`), filtre bloğu.
- [ ] Tablo `<Card overflow-x-auto><table>` → `<VeriTablosu kolonlar={[foto, adSoyad, yas, sinif, birincilVeli, durum, fotoRizasi, ...(kampusGorunur ? [kampus] : [])]} etiket={CHILDREN_METIN.liste.baslik} kartlar={rows.map(child => <ChildKart key … />)}>{rows.map(child => <ChildTableRow …/>)}</VeriTablosu>`. Kart: `baslik` = `<span className="flex items-center gap-2"><Avatar size="sm" …/><Link to={`/children/${id}`} …>{fullName}</Link></span>`, `ariaLabel={fullName}`, `rozet` = durum `Badge`; `alanlar`: Yaş, Sınıf (`ClassBadge` ya da `sinifYok`), Birincil veli (`<span className="flex flex-col">ad + MaskeliDeger</span>` — `onGoster` aynı `logPiiView`), Fotoğraf rızası (`ConsentBadge`), Kampüs (koşullu).
- [ ] Filtreler: arama `Input` `w-full sm:w-64`, iki `SelectTrigger` `w-full sm:w-48`; sarmalayıcı `grid grid-cols-1 gap-3 sm:grid-cols-3`.
- [ ] Yazdırma alanı (`AcilDurumListesiYazdirmaAlani`) DOKUNULMAZ.
- [ ] **Test** `tests/routes/children-kart.test.tsx` (kanca `true` mock; mevcut `children-list.test.tsx`'in fikstür/mock kalıbını kopyala): 3 çocuk → `getByRole('list', { name })` 3 `listitem`, `queryByRole('table')` yok, `kampusGorunur=false` → "Kampüs" etiketi yok; `MaskeliDeger` "Göster" tıklanınca `logPiiView` çağrılır.
- [ ] `npx vitest run tests/routes/children-list.test.tsx tests/routes/children-kart.test.tsx` yeşil.

## Görev A4: `/fees/plans` + `/settings/okul/hesaplar` (Sonnet-A)

- [ ] `fees/plans.tsx:150-206`: `VeriTablosu` (kolonlar ad/tutar(sağ)/dönem/eğitimYılı/durum/işlemler); kart: baslik plan adı, rozet durum, alanlar Tutar (`tabular-nums`), Dönem, Eğitim yılı; islemler Düzenle. Test `fees-plans-kart.test.tsx`.
- [ ] `hesaplar.tsx:309-360` üyeler ve `:458-…` davetler: iki `VeriTablosu`; üye kartı: baslik ad, rozet `<RoleBadge/>` + durum Badge, islemler: rol `Select` (`w-full sm:w-44`) + Askıya Al/Aktif Et + MFA sıfırla (`flex-wrap`); davet kartı: baslik e-posta (`break-all`), rozet rol, alanlar Son geçerlilik, islemler mevcut düğmeler. Test `hesaplar-kart.test.tsx` (üye 4 kart; davet 1 kart).
- [ ] `npx vitest run tests/routes/fees-plans*.test.tsx tests/routes/settings-members.test.tsx tests/routes/hesaplar-kart.test.tsx` (var olanlar) yeşil.

## Görev A5: `/attendance/history` filtreleri (Sonnet-A)

- [ ] Sınıf `SelectTrigger` `w-56` → `w-full sm:w-56`; tarih/filtre sarmalayıcısı `grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end`. Liste zaten kart. `npx vitest run tests/routes/attendance-history.test.tsx` yeşil.

## Görev B1: `/fees` (Sonnet-B)

**Dosya:** `src/routes/fees/index.tsx:355-460` + `InvoiceRow` (`:530-613`), filtreler (`:288-340`).
- [ ] `VeriTablosu` (kolonlar cocuk/plan/vade(sağ)/tutar(sağ)/kalan(sağ)/durum/kampüs?/boş-işlem); kart: baslik `<span className="flex flex-col"><span>{ad}</span><ClassBadge/></span>` `ariaLabel={ad}`, rozet `FeeStatusBadge`, alanlar Plan, Vade, Tutar, Kalan (`tabular-nums`), Kampüs (koşullu); islemler: mevcut düğmeler aynen (Tahsilat Gir / İptal / Kalemleri düzenle / Resmî yazı ikonu) `flex-wrap`.
- [ ] Filtreler: `grid grid-cols-1 gap-3 sm:grid-cols-3`; her `SelectTrigger`/`Input` `w-full`. (Ay `type="month"` girdisi Dalga F'de `Select` olacak — burada DOKUNMA.)
- [ ] Test `tests/routes/fees-kart.test.tsx` (kanca mock; `fees-index.test.tsx` fikstürü): 3 fatura → 3 `listitem`, tablo yok, "Tahsilat Gir" düğmesi kartta, `kampusGorunur=false` → Kampüs etiketi yok.
- [ ] `npx vitest run tests/routes/fees-index.test.tsx tests/routes/fees-kart.test.tsx` yeşil.

## Görev B2: Dekont kuyruğu + Veliler/Kişiler (Sonnet-B)

- [ ] `dekont-kuyrugu.tsx:133-…`: `VeriTablosu`; kart baslik çocuk adı, alanlar Fatura (sağ), Tarih, Veli beyanı, Önizleme (mevcut bağlantı/thumb bileşeni); islemler Onayla (primary) / Reddet (B-2'de `dangerSecondary`). `data-testid="dekont-satiri"` kartta da (`VeriKarti data-testid`).
- [ ] `veli-listesi.tsx:191-…` (`min-w-3xl` tablo): `VeriTablosu`; kart baslik = ad düğmesi (mevcut `Button` — detay sheet açar), rozet portal Badge, alanlar Telefon (`MaskeliDeger`), E-posta (`MaskeliDeger`), Çocuklar (mevcut ad listesi + `+N`); islemler "Aç". `kisi-listesi.tsx:164-…` (`min-w-4xl`): kart baslik ad, rozet durum, alanlar Çocuk, İlişki, Telefon, Teslim, Talep eden; islemler mevcut eylem düğmeleri.
- [ ] Test `tests/features/guardians/kart.test.tsx` (iki bileşen, kanca mock): kart sayısı, tablo yok, `MaskeliDeger` "Göster" → `onGoster` çağrısı (veli), boş dizi → `EmptyState`.
- [ ] `npx vitest run tests/features/fees tests/features/guardians tests/routes/guardians.test.tsx` yeşil.

## Görev B3: `/lottery/applications` (Sonnet-B)

- [ ] `applications.tsx:439-…` + satır bileşeni (`:611-687`): `VeriTablosu`; kart baslik aday adı (+ mevcut alt bilgi), rozet durum Badge, alanlar Doğum tarihi, Veli, Öncelik, Kura konumu (Badge), Kampüs (koşullu); islemler Düzenle (Link) / Geri çek / Aile grubu / Sınıf talepleri — `flex-wrap`. Filtreler `grid grid-cols-1 gap-3 sm:grid-cols-3`.
- [ ] Test `tests/routes/lottery-applications-kart.test.tsx`; `npx vitest run tests/routes/lottery-applications*.test.tsx` yeşil.

## Kabul Ölçütleri — C-1

1. `useKartGorunumu` 4 test yeşil; `VeriTablosu` tablo/kart testleri yeşil; `admin-tablo.test.tsx` DEĞİŞMEDEN yeşil.
2. 8 tüketicide `VeriTablosu` kullanımı (grep `VeriTablosu` ≥ 8 dosya); bu dosyalarda `<table` yalnız yazdırma alanlarında (children acil liste) kalır — `grep -n "<table" <dosya>` çıktısı raporda gerekçeli.
3. Her tüketici için `*-kart.test.tsx` yeşil (kanca `true`): `role="list"` + `listitem` sayısı = satır sayısı, `table` yok; mevcut testler DEĞİŞMEDEN yeşil (jsdom = tablo).
4. Filtre alanlarında sabit `w-64/w-56/w-48/w-44/w-36` yalnız `sm:` önekiyle (grep: `className="w-` sabit genişlik 0).
5. `tsc` 0; design-guard, h1-parite yeşil; `app.css` diff yok.
6. **Fable kapısı:** `npm run build`, `npm run lint`, tam `vitest`, e2e tam kapı (`db reset → test db → e2e`), `npm run ui:tara -- --w=375`: `/children`, `/fees`, `/fees/plans`, `/settings/okul/hesaplar`, `/guardians`, `/lottery/applications` 375'te `scrollWidth == 375`, görünür `table` yok (ölçüm `headings`/`overflowEls` + görüntü).

---

# KOŞU C-2 — Kalan tablolar (C-1 commit'inden sonra)

> **Durum 2026-09-24:** KAPANDI (koşu `wf_d7794b6f-73e`, kabul tur 0). Kapsam genişledi: `children/components/muhasebe-liste.tsx`, `routes/finance/analytics.tsx`, `routes/settings/kayit/kvkk.tsx` (3 tablo) eklendi; `evrak-matrisi` `VeriTablosu` yerine kanca ile kendi kart yolunu kurdu (documents.test.tsx sticky sözleşmesi). Bilinçli kalanlara eklendi: `health/components/saglik-istatistik.tsx` (yazdırma) ve `documents/components/evrak-ozet.tsx` `TopluRapor` (yazdırma). **Devir → Dalga F:** `routes/children/detail.tsx` aidat sekmesi fatura tablosu. **Devir → Dalga E (düşük bulgular):** `saglik-tablosu` 'Kart' sütun başlığı sağa/hücre ortaya hizalı; `kvkk.tsx` saklama kartında 'Kapalı' rozet+alan tekrarı; `on-kayit-kuyrugu` gövde girintisi; `plan-comparison-kart`/`finance-analytics-kart` boş liste testi.

Aynı `VeriTablosu` kalıbı; her dosya için kart içeriği = tablo sütunları (aynı bileşenler). Test kalıbı aynı (`*-kart.test.tsx`).

| Sahip | Dosyalar | Kart notu |
|---|---|---|
| **Sonnet-A** | `features/health/components/saglik-tablosu.tsx` (kart: ad + rıza rozeti, Grup, Sınıf, Gıda alerjileri, Kronik, Diyet, Ek ilaç; islemler düzenle/yazdır/resmî yazı; alerjili satır vurgusu `bg-semantic-danger-bg` kartta da) · `features/documents/components/evrak-matrisi.tsx` (**mobil:** öğrenci kartı + belge çipleri `flex-wrap` — her çip mevcut hücre kontrolü (döngü düğmesi) + belge etiketi; **masaüstü:** `min-w-0` sütun daraltma: belge başlıkları `text-caption` + `whitespace-normal`, "Eylemler" sütunu `sticky right-0 bg-natural-surface-raised`; 1280'de yatay taşma 0) · `features/documents/components/evrak-ozet.tsx` (küçük tablo → tanım listesi) · `features/summaries/components/ogretmen-ozet-tablosu.tsx` · `routes/reports/view.tsx` (öğün tablosu → `<dl>` 3 satır, tablo tamamen kalkar) · `features/dashboard/components/kampus-kirilimi.tsx` · `features/subscription/components/plan-comparison.tsx` (kart: paket adı + 3 alan) | `evrak-matrisi` en riskli; `tests/features/documents/*` + `tests/routes/documents.test.tsx` mevcut testler tablo yolu; kart testi ayrı |
| **Sonnet-B** | `features/lottery/components/on-kayit-kuyrugu.tsx` · `routes/settings/okul/kampusler.tsx` · `features/drivers/components/sofor-listesi.tsx` · `features/reminders/components/gecmis-tablosu.tsx` · `features/privacy/components/erisim-kayitlari.tsx` · `features/kura-public/components/aday-listesi.tsx` + `sonuc-listesi.tsx` (kamu sayfası; kart baslik aday no + ad maskesi, rozet sonuç) · `features/analytics/components/{ogrenci-blogu,yoklama-blogu}.tsx` + `features/announcements/components/analitik-sekmesi.tsx` (küçük tablolar: `VeriTablosu` esik `md`, kart 2–3 alan) | `kura-public` testleri `tests/features/kura-public/*` |

**Bilinçli kalanlar (kaydırma meşru, DOKUNULMAZ):** `children/import/components/{onizleme-tablosu,sonuc-adimi,veli-davet-baglantilari}.tsx`, `staff-members/import/components/onizleme-tablosu.tsx`, `academic-year/components/plan-adimi.tsx`, `distribution/components/taslak-karsilastir-dialog.tsx`, `fees/components/generate-invoices-dialog.tsx`, `lottery/components/lottery-validate-dialog.tsx`, `registration-forms/components/veli-sozlesmesi.tsx` (yazdırma), `official-letter/components/belge-govde.tsx` (yazdırma), `routes/dev/showcase/tokens-section.tsx`, `routes/children/detail.tsx` (aidat sekmesi fatura tablosu — kalem düzenleme diyaloğu ile; C-2'ye sığmazsa Dalga F'e devir, raporda yaz).

## Kabul Ölçütleri — C-2

1. Listelenen 13 dosyada `VeriTablosu` (ya da `reports/view` için `<dl>`); kart testleri yeşil; mevcut testler değişmeden yeşil.
2. `/documents` 1280'de `scrollWidth == 1280` (tarama), 375'te tablo yok.
3. `grep -rl "<table" apps/web/src --include=*.tsx` → yalnız "bilinçli kalanlar" listesi + `veri-tablosu.tsx` + `admin-tablo.tsx` + yazdırma alanları (rapor gerekçeli).
4. `tsc` 0; design-guard yeşil; `app.css` diff yok.
5. **Fable kapısı:** build/lint/vitest/e2e tam kapı + `ui:tara --w=375,1280`: 375'te 40 tablo dosyasından türeyen rotalarda görünür `table` 0; `/documents` 1280 taşma 0.
