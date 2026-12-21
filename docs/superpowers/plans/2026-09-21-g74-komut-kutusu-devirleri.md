# G74 — Komut Kutusu Devirleri + Küçük Borçlar — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.
> Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Bağımsız iş; temiz çalışma ağacıyla başlanır (`git status` boş, `dev` dalı, HEAD `0566801f`).

**Hedef:** rapor 74 §5'in üç kod devrini kapatmak — (1) aynı personelin ikinci seçiminde `/staff` vurgusunun tekrar tetiklenmesi,
(2) komut kutusunun öğrenci/personel aramasını aktif kampüse daraltması, (3) tüm `Dialog` panellerine 375 px'te 16 px kenar boşluğu —
artı iki bayat kaynak yorumu (EF `pii.viewed` notu, `stat.tsx` plan dosya adı) ve yol haritasındaki bayat 4.5 satırı.

**Mimari:** üç değişiklik de mevcut sözleşmelere EKLEME'dir: `PersonelListesi` yeni bir sayaç prop'u alır (mevcut `vurguluId` sözleşmesi
aynen), komut kutusu `useLocations()` + `features/locations/filter.ts` yardımcılarını liste ekranlarıyla aynı biçimde tüketir,
`components/ui/dialog.tsx` cva tabanı `inset-x-4 mx-auto` kalıbına geçer (≥ 480 px'te görünüm birebir aynı). Migration/RPC/RLS/EF
davranışı YOK; yalnız EF içinde yorum düzeltmesi.

**Stack:** React 19 + TanStack Query + react-router 7 + Radix Dialog + Tailwind v4 token'ları; vitest (jsdom) + Playwright e2e.

**Spec:** bu planın §0'ı (karar kaydı). Ayrı spec dosyası açılmadı — kalemler rapor 74 §5'te tanımlı, ürün kararları 2026-09-21'de
kullanıcıdan alındı (aşağıda).

---

## §0 Karar kaydı ve keşif (Fable, 2026-09-21)

| # | Kalem | Karar / bulgu |
|---|---|---|
| K1 | Kampüs süzgeci | **Aktif kampüse daralt** (kullanıcı kararı). Öğrenci + personel araması `/children` ve `/staff` listeleriyle AYNI süzgeci kullanır (`kampusFiltresi(activeLocationId)`; `'all'` → süzgeç yok). Veliler kampüs bağımsız kalır — `guardians` tablosunda `location_id` yok, `GuardianFilters`'ta kampüs alanı yok, `/guardians` da süzmez (`use-veliler.ts`te `useLocations` çağrısı yok). Gerekçe: hedef ekranlar kampüse daraldığından başka kampüsten seçilen personel `/staff`ta görünmüyor, vurgu sessizce kayboluyordu. |
| K2 | 375 px Dialog | **16 px kenar boşluğu** (kullanıcı kararı). Tek dosya: `components/ui/dialog.tsx` cva tabanı. Rastgele ölçü YOK (`inset-x-4` = spacing token). |
| K3 | Aynı personel ikinci seçim | Sayaç prop'u `vurguSayaci?: number` — `routes/staff/index.tsx` her `?personel=` okuyuşunda artırır; `PersonelListesi` efektleri `[vurguluId, vurguSayaci]`'ya bağlanır. Sözleşme değişmez, mevcut testler aynen yeşil kalır. |
| K4 | `is_submitted` düşürme (yol haritası 0.1 satır 33 "36 kullanım") | **BAYAT** — `child_documents.is_submitted` G59'da düşürüldü (`20260911100000_g59_is_submitted_dusurme.sql`). Kalan 4 uygulama referansı `driver_documents.is_submitted` (G21 — migration yorumu bu kolonu bilinçli dışarıda bırakır; `drivers/api.ts:157-170`) ve dışa aktarma etiketi (`data-export/messages.ts:201`). Kod işi YOK; yol haritası satırı Dalga C'de düzeltilir. |
| K5 | `sign-view` `pii.viewed` audit | **KAPANMIŞ** — G45 Faz 2 Görev 4 (E15 kararı): kayıt İSTEMCİDEN yazılır (`features/documents/api.ts:524` `log_pii_view` `child_document`), beyaz liste `20260904110000_g45_pii_evrak_gorunumu.sql`, pgTAP `34_child_documents.sql` (plan 54). EF `manage-child-documents/index.ts:600-601` yorumu ("Faz 2'ye devredildi") bayat — Sonnet-B düzeltir. |
| K6 | Rapor 61 §5 "1 açık" kalem | = Sentry oranı 🔒 token (kullanıcı adımı). Bu pakete GİRMEZ. Rapor 61 §5'in diğer küçük kalemleri: `use-locations` mock fabrikası G62'de kapandı (rapor 63 satır 27); `stat.tsx:38` plan dosya adı niti (`platform-panel-ap5` → gerçek ad `platform-paneli-ap5`) Sonnet-B düzeltir. |
| K7 | Çakışma tuzağı (G73 dersi) | Komut kutusu öğrenci sorgusu kampüs parçası alınca `childrenKeys.list(orgId, filtre, kampus)` `/children`in `useInfiniteQuery` anahtarıyla ÇAKIŞIR (`{pages,pageParams}` vs `{rows,nextCursor}`). Bu yüzden öğrenci anahtarı da veli anahtarı gibi KENDİ ad alanına geçer (`childrenKeys.all` öneki altında). Personel anahtarı `staffKeys.list(orgId, kampusAnahtari(...))` `/staff` ile AYNI anahtar + AYNI `queryFn` semantiği (`StaffMemberRow[]`) — paylaşım güvenli ve istenen. |

## Küresel kısıtlar

- Migration/RPC/RLS/EF davranışı YOK. Yeni npm paketi YOK. Yeni UI metni YOK (`LAYOUT_METIN.arama` değişmez). Ham `<button>`/`<input>`,
  ham hex, `dark:`, rastgele ölçü (`w-[…px]`) YASAK. Bekçiler yeşil: `tests/design-guard.test.ts` (DialogContent `print:hidden` bloğu
  KORUNUR — `print:hidden` cva tabanına TAŞINMAZ), `kontrast`, `appshell-lazy-guard`, `h1-parite-guard`, `react-hooks/exhaustive-deps` 0
  (G62). Bundle bütçesi `check:bundle` Fable kapısında (komut kutusu lazy chunk'ta kalır).
- Emsal/kaynak: `features/locations/filter.ts` (`kampusFiltresi`/`kampusAnahtari` — `=== 'all'` başka yerde YAZILMAZ), `routes/children/
  index.tsx:73-123` ve `routes/staff/index.tsx:87-91` (liste ekranlarının kampüs kalıbı), `features/children/api.ts:36-52,268-296`
  (`childrenKeys.all`, `fetchChildrenPage(orgId, filters, cursor, locationId?)`), `features/staff-members/api.ts:32-42,97-104`
  (`staffKeys.list(orgId, kampus?)`, `fetchStaffMembers(orgId, locationId?)`), `components/ui/dialog.tsx:18-31` (cva tabanı).
- Testler: vitest hedefli (`npx vitest run <dosya>`); `npx tsc --noEmit`; EF için `npx -y deno@2 check <ef>`. Sonnet'ler `npm run build`
  koşmaz, commit atmaz, atanmamış dosyaya dokunmaz (`engeller` alanına yazar). Opus kapısı: `git diff --name-only` sahiplik, `tsc`,
  ilgili vitest dosyaları + bekçiler; e2e'li dalgada Opus kapısına `npm run build` girer (preview rebuild etmez — rapor 74 §6).
- `frontend-design` skill'i Dialog tabanı ve komut kutusu işi için devrede (CLAUDE.md frontend eşgüdümü).

---

## Dalga A — Kod (1 koşu · `G74-A`) — Sonnet-A ‖ Sonnet-B

> **A KAPANDI 2026-09-21** — `wf_e08226e7` (4 ajan ≈ 0,55 M, 18,5 dk, kabul tur 0; ilk deneme `wf_f9ec9318` `args` düz dize → `hata`). Commit'ler `51d4d42d` (Sonnet-A) · `cbb7933f` (Sonnet-B). Opus düşük bulguları: 3 grep ölçütü yorum metnini saydı (ölçüt hatası), `overlay.test.tsx:89` bayat yorum + rota testi yalnız kaydırma efektine duyarlı → Dalga B Sonnet-B. Build 3,25 s, bundle 241,64 KB, lint temiz.

**Arayüz (ÖNCEDEN sabit):**

| Öğe | Sözleşme |
|---|---|
| `features/staff-members/components/personel-listesi.tsx` | `PersonelListesiProps` + `vurguSayaci?: number` (varsayılan `0`). Vurgu efekti `[vurguluId, vurguSayaci]`, kaydırma efekti `[vurgulu, vurguSayaci]`. `vurguluId` sözleşmesi DEĞİŞMEZ. |
| `routes/staff/index.tsx` | `const [vurguSayaci, setVurguSayaci] = useState(0)`; mevcut `searchParams` efektinde `setVurguluId(p)`'nin hemen ardından `setVurguSayaci((n) => n + 1)`; `<PersonelListesi … vurguSayaci={vurguSayaci} />`. |
| `components/layout/komut-kutusu.tsx` | `useLocations().activeLocationId` okur. Öğrenci: `queryKey: [...childrenKeys.all(orgId ?? 'yok'), 'komut-kutusu', gecikmeliSorgu, kampusAnahtari(activeLocationId)]`, `queryFn: () => fetchChildrenPage(orgId ?? 'yok', cocukFiltre, null, kampusFiltresi(activeLocationId))`. Personel: `queryKey: staffKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId))`, `queryFn: () => fetchStaffMembers(orgId ?? 'yok', kampusFiltresi(activeLocationId))`. Veli sorgusu DEĞİŞMEZ. |
| `components/ui/dialog.tsx` | `icerikBicim` tabanı: `'fixed inset-x-4 top-1/2 z-50 mx-auto -translate-y-1/2 ' + 'rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-6 shadow-popover ' + 'focus-visible:outline-none'` — `left-1/2`, `w-full`, `-translate-x-1/2` KALKAR; varyantlar (`max-w-md`/`max-w-2xl`) ve JSX'teki `print:hidden` literali AYNEN. |

### Sonnet-A — vurgu tekrarı + kampüs süzgeci + testler

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/features/staff-members/components/personel-listesi.tsx` (props :48-55, efektler :73-101)
- Modify: `apps/web/src/routes/staff/index.tsx` (:66-80 efekt, :148-154 prop geçişi)
- Modify: `apps/web/src/components/layout/komut-kutusu.tsx` (:8-27 import'lar, :66-104 sorgular)
- Modify: `apps/web/tests/features/personel-listesi-vurgu.test.tsx`
- Create: `apps/web/tests/routes/staff-vurgu-tekrar.test.tsx`
- Modify: `apps/web/tests/components/komut-kutusu.test.tsx`
- Yasak: `komut-kutusu-mantik.ts`, `use-veliler.ts`, `components/layout/messages.ts`, `features/locations/*`, `features/*/api.ts`.

- [ ] **A1 — Başarısız test: aynı `vurguluId`, artan `vurguSayaci` vurguyu yeniden tetikler**

`apps/web/tests/features/personel-listesi-vurgu.test.tsx` — `renderListe` yardımcısı sayaç alır (mevcut 4 test AYNEN geçmeli):

```tsx
function renderListe(vurguluId?: string, vurguSayaci = 0) {
  const client = createQueryClient();
  const agac = (id?: string, sayac?: number) => (
    <QueryClientProvider client={client}>
      <PersonelListesi orgId="org-1" rows={ROWS} canManage={false} vurguluId={id} vurguSayaci={sayac} />
    </QueryClientProvider>
  );
  const sonuc = render(agac(vurguluId, vurguSayaci));
  return {
    ...sonuc,
    // Prop DEĞİŞİMİNİ (bileşen YENİDEN MOUNT OLMADAN) simüle eder — G73-A
    // düzeltme turu 1 senaryosu + G74 sayaç senaryosu.
    vurguluIdDegistir: (yeniVurguluId?: string, yeniSayac = vurguSayaci) => sonuc.rerender(agac(yeniVurguluId, yeniSayac)),
  };
}
```

Yeni iki test (describe bloğunun sonuna):

```tsx
  it('AYNI vurguluId ile vurguSayaci artınca (vurgu söndükten SONRA) satır yeniden vurgulanır ve scrollIntoView yeniden çağrılır (G74)', () => {
    vi.useFakeTimers();
    try {
      const { vurguluIdDegistir } = renderListe('s2', 1);
      expect(document.querySelector('li[data-staff-id="s2"]')).toHaveAttribute('aria-current', 'true');
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');

      act(() => {
        vurguluIdDegistir('s2', 2);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).toHaveAttribute('aria-current', 'true');
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(2);

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');
    } finally {
      vi.useRealTimers();
    }
  });

  it('vurguSayaci DEĞİŞMEDEN aynı vurguluId ile yeniden render vurguyu tetiklemez (mutasyon kanıtı: sayaç olmadan eski davranış)', () => {
    vi.useFakeTimers();
    try {
      const { vurguluIdDegistir } = renderListe('s2', 1);
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');

      act(() => {
        vurguluIdDegistir('s2', 1);
      });
      expect(document.querySelector('li[data-staff-id="s2"]')).not.toHaveAttribute('aria-current');
      expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
```

- [ ] **A2 — Koş, kırmızı gör:** `cd apps/web && npx vitest run tests/features/personel-listesi-vurgu.test.tsx` → ilk yeni test
  `expected … to have attribute aria-current` ile FAIL (prop henüz yok; tsc de `vurguSayaci` bilinmeyen prop der).

- [ ] **A3 — `personel-listesi.tsx` uygulaması**

```tsx
export interface PersonelListesiProps {
  orgId: string;
  rows: StaffMemberRow[];
  leaves?: TodayLeaveEntry[];
  canManage: boolean;
  /** Komut kutusu derin bağlantısı (`/staff?personel=<id>`, G73-A) — dolu
   * geldiğinde ilgili satır 3 sn boyunca vurgulanır ve görünüme kaydırılır. */
  vurguluId?: string;
  /** G74 — aynı personel ikinci kez seçildiğinde vurguyu YENİDEN tetikleyen
   * sayaç. `?personel=` parametresi ilk okuyuşta silindiğinden (routes/staff/
   * index.tsx) ikinci seçim `vurguluId`yi DEĞİŞTİRMEZ; StaffPage her okuyuşta
   * bu sayacı artırır, efektler `[vurguluId, vurguSayaci]`ya bağlıdır. */
  vurguSayaci?: number;
}

export function PersonelListesi({ orgId, rows, leaves = [], canManage, vurguluId, vurguSayaci = 0 }: PersonelListesiProps) {
  // … mevcut gövde …
  useEffect(() => {
    setVurgulu(vurguluId);
    if (!vurguluId) return;
    const zamanlayici = setTimeout(() => setVurgulu(undefined), 3000);
    return () => clearTimeout(zamanlayici);
  }, [vurguluId, vurguSayaci]);

  useEffect(() => {
    if (!vurgulu) return;
    vurguluSatirRef.current?.scrollIntoView?.({ block: 'center' });
  }, [vurgulu, vurguSayaci]);
```

Mevcut yorum blokları korunur; `vurguSayaci` bağımlılığının gerekçesi (yukarıdaki JSDoc) efektin üstüne tek satır not olarak da yazılır.
`react-hooks/exhaustive-deps` prop bağımlılığını "gereksiz" saymaz (yalnız ref/`.current`/dış sabitleri sayar) — lint 0 kalır.

- [ ] **A4 — Koş, yeşil gör:** aynı komut → 6/6 PASS.

- [ ] **A5 — Başarısız rota testi (yeni dosya `apps/web/tests/routes/staff-vurgu-tekrar.test.tsx`)**

Mock ön-sözü `tests/routes/staff.test.tsx:10-60` ile AYNEN (polyfill'ler, `use-organization`, `use-locations` `importOriginal`,
`staff-members/api` kısmi, `leave/api` kısmi, `lib/supabase`, `data-export/api` kısmi; `orgValue`/`locationValue`/`staffRow` fabrikaları
ve `StaffPage` import'u o dosyadan kopyalanır). Fark: `scrollIntoView` polyfill'i `vi.fn()` casusu (personel-listesi-vurgu.test.tsx
kalıbı) ve router `initialEntries` parametreli.

```tsx
const scrollIntoViewSpy = vi.fn();
window.HTMLElement.prototype.scrollIntoView = scrollIntoViewSpy;

function renderSayfa(ilkYol: string) {
  const router = createMemoryRouter([{ path: '/staff', element: <StaffPage /> }], { initialEntries: [ilkYol] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  vi.resetAllMocks();
  scrollIntoViewSpy.mockClear();
  mockedUseOrganization.mockReturnValue(orgValue());
  mockedUseLocations.mockReturnValue(locationValue());
  mockedFetchStaffMembers.mockResolvedValue([staffRow({ id: 's1', name: 'Ayşe Yılmaz' }), staffRow({ id: 's2', name: 'Bora Kaya' })]);
  mockedFetchStaffLeaves.mockResolvedValue([]);
});

describe('StaffPage — ?personel= vurgu tekrarı (G74)', () => {
  it('/staff?personel=s1 → parametre silinir + satır vurgulanır; AYNI hedefe ikinci navigate vurguyu yeniden tetikler', async () => {
    const router = renderSayfa('/staff?personel=s1');

    await screen.findByText('Ayşe Yılmaz');
    await waitFor(() => expect(document.querySelector('li[data-staff-id="s1"]')).toHaveAttribute('aria-current', 'true'));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1);

    // İkinci seçim: URL'de parametre YOK → navigate searchParams'ı değiştirir,
    // `vurguluId` AYNI ('s1') kalır — yalnız sayaç artmalı ve kaydırma yeniden
    // çağrılmalı (sayaç olmadan bu sayı 1'de kalırdı — G73 rapor 74 §5 kusuru).
    await act(async () => {
      await router.navigate('/staff?personel=s1');
    });
    await waitFor(() => expect(router.state.location.search).toBe(''));
    await waitFor(() => expect(scrollIntoViewSpy).toHaveBeenCalledTimes(2));
    expect(document.querySelector('li[data-staff-id="s1"]')).toHaveAttribute('aria-current', 'true');
  });
});
```

- [ ] **A6 — Koş, kırmızı gör:** `npx vitest run tests/routes/staff-vurgu-tekrar.test.tsx` → `toHaveBeenCalledTimes(2)` FAIL (sayaç yok).

- [ ] **A7 — `routes/staff/index.tsx` uygulaması**

```tsx
  const [vurguluId, setVurguluId] = useState<string | undefined>(() => searchParams.get('personel') ?? undefined);
  // G74 — aynı personel ikinci kez seçildiğinde (parametre ilk okuyuşta
  // silindiğinden `vurguluId` değeri DEĞİŞMEZ) PersonelListesi'nin vurgu
  // efektini yeniden tetiklemek için her okuyuşta artan sayaç.
  const [vurguSayaci, setVurguSayaci] = useState(0);

  useEffect(() => {
    const p = searchParams.get('personel');
    if (!p) return;
    setVurguluId(p);
    setVurguSayaci((n) => n + 1);
    setSearchParams(
      (prev) => {
        prev.delete('personel');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);
  // …
        <PersonelListesi
          orgId={orgId as string}
          rows={rows}
          leaves={todayLeaves}
          canManage={canManage}
          vurguluId={vurguluId}
          vurguSayaci={vurguSayaci}
        />
```

`:62-66` yorumundaki "Silme vurguyu KESMEZ … efekti yeniden TETİKLENMEZ" cümlesi sayaçla güncellenir (silme hâlâ vurguyu kesmez; sayaç
yalnız `?personel=` DOLU okunduğunda artar).

- [ ] **A8 — Koş, yeşil gör:** `npx vitest run tests/routes/staff-vurgu-tekrar.test.tsx tests/routes/staff.test.tsx tests/features/personel-listesi-vurgu.test.tsx` → tümü PASS.

- [ ] **A9 — Başarısız test: komut kutusu kampüs süzgeci** (`apps/web/tests/components/komut-kutusu.test.tsx`)

Mock ön-sözüne (mevcut `vi.mock` bloklarının yanına) ve yardımcılara:

```tsx
import type { LocationContextValue } from '../../src/hooks/use-locations';
vi.mock('../../src/hooks/use-locations', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../src/hooks/use-locations')>()),
  useLocations: vi.fn(),
}));
import { useLocations } from '../../src/hooks/use-locations';
const mockedUseLocations = vi.mocked(useLocations);

function locationValue(activeLocationId: string = 'all'): LocationContextValue {
  return { status: 'ready', locations: [], activeLocationId, canSelectAll: false, setActiveLocation: vi.fn(), refetch: vi.fn() };
}
```

`beforeEach`e `mockedUseLocations.mockReturnValue(locationValue());` eklenir (mevcut 8 test 'all' ile AYNEN geçer). Yeni testler:

```tsx
  it("kampüs 'all' iken öğrenci/personel süzgeçsiz çağrılır (G74 K1)", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));
      mockedUsePermission.mockReturnValue({ can: () => true });
      mockedUseLocations.mockReturnValue(locationValue('all'));

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      expect(mockedFetchChildrenPage).toHaveBeenCalledWith('org-1', { search: 'ay', classId: null, status: null }, null, undefined);
      expect(mockedFetchStaffMembers).toHaveBeenCalledWith('org-1', undefined);
    } finally {
      vi.useRealTimers();
    }
  });

  it("belirli kampüs seçiliyken öğrenci/personel o kampüse daralır, veli sorgusu kampüsten BAĞIMSIZ kalır (G74 K1)", async () => {
    vi.useFakeTimers();
    try {
      mockedUseOrganization.mockReturnValue(orgValue('owner'));
      mockedUsePermission.mockReturnValue({ can: () => true });
      mockedUseLocations.mockReturnValue(locationValue('loc-2'));

      renderKomutKutusu();
      fireEvent.change(screen.getByPlaceholderText(M.yerTutucu), { target: { value: 'ay' } });
      await timeGecir();

      expect(mockedFetchChildrenPage).toHaveBeenCalledWith('org-1', { search: 'ay', classId: null, status: null }, null, 'loc-2');
      expect(mockedFetchStaffMembers).toHaveBeenCalledWith('org-1', 'loc-2');
      expect(mockedFetchGuardiansPage).toHaveBeenCalledWith(
        'org-1',
        { search: 'ay', portalDurumu: null, classId: null, cokCocuk: false },
        null,
      );
    } finally {
      vi.useRealTimers();
    }
  });
```

- [ ] **A10 — Koş, kırmızı gör:** `npx vitest run tests/components/komut-kutusu.test.tsx` → önce mevcut testler `useLocations yalnız
  <LocationProvider> içinde` HATASI vermez (bileşen henüz çağırmıyor), yeni iki test `toHaveBeenCalledWith` FAIL (4. argüman yok).

- [ ] **A11 — `komut-kutusu.tsx` uygulaması**

```tsx
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../features/locations/filter';
// …
  const { organization } = useOrganization();
  const { can } = usePermission();
  // G74 K1 — öğrenci/personel araması /children ve /staff listeleriyle AYNI
  // aktif kampüse daralır ('all' → süzgeç yok; features/locations/filter.ts).
  // Veliler kampüs BAĞIMSIZ (guardians'ta location_id yok, /guardians süzmez).
  const { activeLocationId } = useLocations();
// …
  const cocukFiltre = { search: gecikmeliSorgu, classId: null, status: null };
  // G74 — KENDİ ad alanı (veli anahtarıyla AYNI gerekçe, G73 dersi):
  // `childrenKeys.list(orgId, filtre, kampus)` /children'ın useInfiniteQuery
  // anahtarıyla ÇAKIŞIR ({pages,pageParams} ≠ {rows,nextCursor}). `all(orgId)`
  // öneki altında kaldığından G64 kök invalidasyonu bunu da tazeler.
  const cocukAnahtar = [...childrenKeys.all(orgId ?? 'yok'), 'komut-kutusu', gecikmeliSorgu, kampusAnahtari(activeLocationId)] as const;
  const cocukQuery = useQuery({
    queryKey: cocukAnahtar,
    queryFn: () => fetchChildrenPage(orgId ?? 'yok', cocukFiltre, null, kampusFiltresi(activeLocationId)),
    enabled: ogrenciEtkin,
    placeholderData: keepPreviousData,
  });
// … veli sorgusu AYNEN …
  // staffKeys.list(orgId, kampus) — /staff (routes/staff/index.tsx) ile AYNI
  // anahtar VE aynı queryFn semantiği (StaffMemberRow[]): paylaşım güvenli.
  // Sorgu METNİ anahtara girmez; filterStaffRows istemci tarafında süzer.
  const personelQuery = useQuery({
    queryKey: staffKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchStaffMembers(orgId ?? 'yok', kampusFiltresi(activeLocationId)),
    enabled: personelEtkin,
    placeholderData: keepPreviousData,
  });
```

Dosya başı yorumundaki "kampüs süzgeci uygulanmaz" ifadesi varsa G74 notuyla değiştirilir.

- [ ] **A12 — Koş, yeşil gör:** `npx vitest run tests/components/komut-kutusu.test.tsx tests/components/komut-kutusu-mantik.test.ts tests/components/app-shell.test.tsx` → tümü PASS (app-shell testi komut kutusunu mock'lar, etkilenmez).

- [ ] **A13 — `npx tsc --noEmit`** (apps/web) → 0 hata. `npx eslint src/components/layout/komut-kutusu.tsx src/routes/staff/index.tsx src/features/staff-members/components/personel-listesi.tsx` → 0.

**Kabul ölçütleri (Sonnet-A raporu kanıt ister):**
1. `personel-listesi-vurgu.test.tsx` 6/6, `staff-vurgu-tekrar.test.tsx` 1/1, `staff.test.tsx` tamamı, `komut-kutusu.test.tsx` 10/10 PASS (komut + özet çıktı).
2. Mutasyon kanıtı: `personel-listesi.tsx` efekt bağımlılığından `vurguSayaci` geçici olarak çıkarılınca A1'in ilk testi ve A5 KIRMIZI (rapor 61 ders 2 — geri alınır).
3. `grep -n "kampusFiltresi(activeLocationId)" apps/web/src/components/layout/komut-kutusu.tsx` = 2 (öğrenci + personel), `grep -c "childrenKeys.list" …/komut-kutusu.tsx` = 0.
4. `tsc --noEmit` 0; eslint 0 (exhaustive-deps dahil).
5. Dokunulan dosya kümesi yukarıdaki 6 dosyayla BİREBİR (`git diff --name-only`).

### Sonnet-B — Dialog 375 kenar boşluğu + bayat yorumlar

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/components/ui/dialog.tsx` (:18-31 cva tabanı + yorum)
- Modify: `apps/web/tests/ui/overlay.test.tsx` (Dialog describe'ına 1 test)
- Modify: `supabase/functions/manage-child-documents/index.ts` (:600-601 YALNIZ yorum)
- Modify: `apps/web/src/components/ui/stat.tsx` (:38 YALNIZ yorum)
- Yasak: `sheet.tsx`, `confirm-dialog.tsx`, Dialog tüketicileri (`okul-arama-dialog.tsx` `top-24 … translate-y-0` override'ı ve 8 `max-w-2xl`
  tüketicisi yeni tabanla uyumludur — DOKUNULMAZ), `design-guard.test.ts`, showcase.

- [ ] **B1 — Başarısız test** (`apps/web/tests/ui/overlay.test.tsx`, `describe('Dialog')` içine, mevcut `TestDialog` yardımcısıyla):

```tsx
  it('DialogContent 375 px kalıbı: inset-x-4 + mx-auto taşır; left-1/2 / w-full / -translate-x-1/2 taşımaz (G74 K2)', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    await user.click(screen.getByRole('button', { name: 'Aç' }));
    const panel = await screen.findByRole('dialog');

    expect(panel.className).toContain('inset-x-4');
    expect(panel.className).toContain('mx-auto');
    expect(panel.className).toContain('max-w-md');
    expect(panel.className).toContain('print:hidden');
    expect(panel.className).not.toContain('left-1/2');
    expect(panel.className).not.toContain('w-full');
    expect(panel.className).not.toContain('-translate-x-1/2');
  });
```

- [ ] **B2 — Koş, kırmızı gör:** `cd apps/web && npx vitest run tests/ui/overlay.test.tsx` → `expected … to contain 'inset-x-4'` FAIL.

- [ ] **B3 — `dialog.tsx` uygulaması** (yalnız `icerikBicim` tabanı; `size` varyantları, `DialogPrimitive.Content` JSX'i ve `print:hidden`
  literali AYNEN — design-guard `<DialogPrimitive.Content … {...props}` bloğunu tarar):

```tsx
// G74 K2 (2026-09-21, rapor 74 §5) — 375 px kenar boşluğu: eski
// `left-1/2 w-full -translate-x-1/2` + `max-w-*` kalıbı dar ekranda paneli
// ekran kenarına yapıştırıyordu (kenar boşluğu 0). `inset-x-4` (16 px,
// spacing token — rastgele ölçü YOK) + `mx-auto`: sol/sağ sabitken panel
// `max-w-*` sınırına ulaşınca auto kenar boşlukları eşit paylaşılır (CSS 2.1
// §10.3.7, left+right+width belirli). Görünüm ≥ 480 px'te (`md`: 448 + 32)
// eski hâliyle BİREBİR; `lg` için eşik 704 px. Tüketici override'ları
// (`top-24 translate-y-0`, `max-w-*`) etkilenmez — hiçbir tüketici `left-*`
// / `w-full` geçmez (2026-09-21 grep'i).
const icerikBicim = cva(
  'fixed inset-x-4 top-1/2 z-50 mx-auto -translate-y-1/2 ' +
    'rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-6 shadow-popover ' +
    'focus-visible:outline-none',
  {
    variants: { size: { md: 'max-w-md', lg: 'max-w-2xl' } },
    defaultVariants: { size: 'md' },
  },
);
```

- [ ] **B4 — Koş, yeşil gör:** `npx vitest run tests/ui/overlay.test.tsx tests/design-guard.test.ts tests/kontrast.test.ts` → PASS
  (dosya adları `ls apps/web/tests` ile doğrulanır; kontrast bekçisinin gerçek adı farklıysa o ad koşulur).

- [ ] **B5 — EF bayat yorumu** (`supabase/functions/manage-child-documents/index.ts:600-601`, iki satır YERİNE):

```ts
  //    `pii.viewed` audit kaydı (spec §9) BU UÇTAN DEĞİL, İSTEMCİDEN yazılır —
  //    G45 Faz 2 Görev 4 (E15 kararı): features/documents/api.ts
  //    `supabase.rpc('log_pii_view', { p_entity_type: 'child_document', … })`,
  //    beyaz liste 20260904110000_g45_pii_evrak_gorunumu.sql, pgTAP 34.
  //    (G74 yorum düzeltmesi — eski "Faz 2'ye devredildi" notu bayattı.)
```

Doğrulama: `npx -y deno@2 check supabase/functions/manage-child-documents/index.ts` → 0; `grep -c "Faz$" …/index.ts` bayat satırı yok
(`grep -n "2'ye devredildi" supabase/functions/manage-child-documents/index.ts` = 0).

- [ ] **B6 — `stat.tsx:38` yorumu:** `2026-09-14-g60-platform-panel-ap5.md` → `2026-09-14-g60-platform-paneli-ap5.md`
  (`ls docs/superpowers/plans/2026-09-14*` gerçek ad). `grep -c "platform-panel-ap5" apps/web/src/components/ui/stat.tsx` = 0.

- [ ] **B7 — `npx tsc --noEmit`** (apps/web) → 0; `npx eslint src/components/ui/dialog.tsx src/components/ui/stat.tsx` → 0.

**Kabul ölçütleri (Sonnet-B raporu kanıt ister):**
1. `overlay.test.tsx` tamamı + `design-guard.test.ts` + kontrast bekçisi PASS (komut + özet).
2. `grep -n "left-1/2\|w-full\|-translate-x-1/2" apps/web/src/components/ui/dialog.tsx` = 0; `grep -c "inset-x-4" …/dialog.tsx` = 1;
   `grep -c "print:hidden" …/dialog.tsx` = 2 (Overlay + Content literali, DEĞİŞMEDİ).
3. `deno check` 0; iki grep sıfır (B5, B6).
4. `tsc` 0; eslint 0.
5. Dokunulan dosya kümesi yukarıdaki 4 dosyayla BİREBİR.

**Opus kapısı (Dalga A):** `git diff --name-only` = 10 dosya (A 6 + B 4, kesişim yok) · `npx tsc --noEmit` · `npx vitest run tests/features/
personel-listesi-vurgu.test.tsx tests/routes/staff-vurgu-tekrar.test.tsx tests/routes/staff.test.tsx tests/components/komut-kutusu.test.tsx
tests/components/app-shell.test.tsx tests/ui/overlay.test.tsx tests/design-guard.test.ts` + kontrast/appshell-lazy/h1-parite bekçileri ·
`npx eslint src --max-warnings 0` (exhaustive-deps 0) · anti-pattern grep (ham hex · `dark:` · `\[[0-9]+px\]` · ham `<button|<input`) 0 ·
mutasyon kanıtı (Sonnet-A ölçüt 2) raporda komut+çıktı ile.

**Fable (Dalga A sonrası):** `npm run build` + `npm run lint` + `npm run check:bundle` → iki commit:
`fix(g74): komut kutusu aktif kampüse daralır + aynı personel ikinci seçimde vurgu tekrarı (vurguSayaci)` (Sonnet-A dosyaları) ·
`fix(g74): Dialog 375 px kenar boşluğu (inset-x-4 mx-auto) + bayat yorumlar (EF pii.viewed, stat.tsx plan adı)` (Sonnet-B dosyaları).

---

## Dalga B — e2e (1 Sonnet · `G74-B`) + Fable görsel turu

> **B KAPANDI 2026-09-21** — `wf_2728ec3c` (4 ajan ≈ 0,41 M, 10,4 dk, kabul tur 0). Commit `eae9a8f1`. Sonnet-B'nin grep ölçütü için böldüğü dize literalleri Fable tarafından HEAD hâline geri alındı (ölçüt hatası; ders rapor 75 §6). Görsel tur: 375 left 16 / right 359 (iki tema, komut kutusu + ConfirmDialog), 1280 merkez 640, kampüs K1 iki durum, vurgu tekrarı 0 ms — rapor 75 §4.

**Ön koşul (Fable):** Docker Desktop + `npx -y supabase@2.116.0 start` ayakta (edge runtime durmuşsa `stop` + `start`); `cd apps/web &&
npm run build` (preview bayat `dist/` dersi); Workflow öncesi `cd "E:/Proje/Kayıt"`.

**Sonnet-A — `apps/web/e2e/komut-kutusu.spec.ts` (tek dosya).** Test 1'de "personel ara → seç → vurgulu satır" adımının HEMEN ARDINA,
veli adımından ÖNCE yeni adım:

```ts
  await test.step('Vurgu söndükten sonra AYNI personeli yeniden seç → vurgu yeniden tetiklenir (G74 K3)', async () => {
    // PersonelListesi vurgusu 3 s sonra kendiliğinden kalkar; `?personel=`
    // parametresi ilk seçimde silindiğinden ikinci seçim aynı `vurguluId`
    // değeriyle gelir — yalnız `vurguSayaci` artar (routes/staff/index.tsx).
    // Sidebar'ın aktif bağlantısı aria-current="page" taşır; "true" yalnız
    // personel satırınındır.
    await expect(page.locator('[aria-current="true"]')).toHaveCount(0, { timeout: 6000 });

    await page.keyboard.press('Control+k');
    const kutu = page.getByRole('dialog').getByRole('combobox');
    await expect(kutu).toBeVisible();
    await kutu.fill('personel deneme');
    await page.getByRole('dialog').getByRole('option', { name: /Personel Deneme/ }).click();
    await page.waitForURL(/\/staff/);

    const vurgulu = page.locator('[aria-current="true"]');
    await expect(vurgulu).toBeVisible();
    await expect(vurgulu).toContainText('Personel Deneme');
  });
```

Dosya başı "KANITLANAN (test 1)" notuna bu adım eklenir. Koşu: `cd apps/web && npx playwright test e2e/komut-kutusu.spec.ts` ×3 ardışık
(süreler raporda). Kampüs süzgeci e2e'ye GİRMEZ (fikstür tek kampüslü; K1 vitest'te kanıtlı).

**Kabul:** 3/3 ardışık yeşil; test 1 adım sayısı 6 (HEAD'de zaten 5 adım vardı — Opus tur 0 düzeltmesi); ithal zinciri bekçisi (`e2e` klasörü `src` ithal kuralı — mevcut spec'in `LAYOUT_METIN`
ithali emsal) yeşil. **Opus kapısı:** `npm run build` (bayat dist önlemi) → e2e 1 koşu kendi eliyle.

**Sonnet-B — Dalga A düşük bulguları (Opus tur 0, rapor 75'e girer).** Dosyalar (yalnız bunlar):
`apps/web/tests/ui/overlay.test.tsx` (:86-92 yorum) · `apps/web/tests/routes/staff-vurgu-tekrar.test.tsx`.

1. `overlay.test.tsx` "overlay (karartma) tıklanınca kapanır" testinin yorumu bayatladı: "Content ise `left-1/2 top-1/2`" →
   "Content ise `inset-x-4 top-1/2` (G74 K2 tabanı; `inset-0` YALNIZ Overlay'de kalır, seçici hâlâ tek elemana düşer)". Davranış/seçici
   DEĞİŞMEZ; yalnız yorum.
2. `staff-vurgu-tekrar.test.tsx` vurgu tekrarına da duyarlı hâle gelir (Opus bulgusu: bugün yalnız kaydırma efektinin bağımlılığını
   koruyor). Test gövdesine 3 s sönme eklenir: `vi.useFakeTimers({ shouldAdvanceTime: true })` (react-query/`waitFor` gerçek zamanla
   ilerlemeye devam eder, `vi.advanceTimersByTime(3000)` ise `PersonelListesi` zamanlayıcısını söndürür), `try/finally` ile
   `vi.useRealTimers()`. Akış: mount → `aria-current='true'` + `search ''` + scroll 1 → `act(() => vi.advanceTimersByTime(3000))` →
   `li[data-staff-id="s1"]` `aria-current` YOK → `await act(async () => { await router.navigate('/staff?personel=s1'); })` → `waitFor`
   `aria-current='true'` + scroll 2 + `search ''`. Mutasyon kanıtı: `personel-listesi.tsx` vurgu efektinden (YALNIZ o efektten)
   `vurguSayaci` çıkarılınca bu test KIRMIZI (aria-current geri gelmez), geri alınınca YEŞİL — komut + çıktı raporda.

**Kabul (Sonnet-B):** `npx vitest run tests/ui/overlay.test.tsx tests/routes/staff-vurgu-tekrar.test.tsx tests/routes/staff.test.tsx
tests/features/personel-listesi-vurgu.test.tsx` tamamı PASS; `grep -c "left-1/2" apps/web/tests/ui/overlay.test.tsx` = 0; mutasyon
kanıtı (yalnız vurgu efekti) KIRMIZI → YEŞİL; `tsc --noEmit` 0; eslint 0; dokunulan dosya kümesi bu 2 dosyayla birebir; testTimeout
10 s aşılmaz (fake timer sayesinde gerçek 3 s beklenmez).

**Dalga B Opus kapısı (ek):** `git diff --name-only` = 3 dosya (A 1 + B 2, kesişim yok) · `npx tsc --noEmit` · yukarıdaki vitest kümesi ·
`npx eslint tests e2e --max-warnings 0` (lint kapsamı `eslint .` ile aynı) · `npm run build` → `npx playwright test e2e/komut-kutusu.spec.ts`
1 koşu kendi eliyle.

**Fable görsel turu (Playwright MCP, yerel yığın, iki tema):**
1. 375 × 812: `/dev/showcase` overlay bölümünde Dialog aç → panel `getBoundingClientRect().left` = 16, `right` = 359 (viewport 375 − 16).
   Komut kutusu (Ctrl+K) aynı ölçüm. `ConfirmDialog` (ör. `/staff` "Veri paketini indir") aynı ölçüm.
2. 1280 × 800: aynı üç diyalog — panel genişliği 448 (`md`) / 672 (`lg`) ve yatay merkez (`left + width/2` = 640 ± 1) — eski hâlle birebir.
3. `/staff?personel=<id>` → vurgu → 3 s bekle → Ctrl+K aynı personel → vurgu tekrar (SPA içi `evaluate` polling, rapor 74 §6 dersi).
4. Çok kampüslü okulda (yerel fikstür: ikinci kampüs `locations` satırı) kampüs B seçiliyken kampüs A'nın öğrencisi komut kutusunda ÇIKMAZ,
   "Tüm kampüsler"de çıkar (ekran görüntüsü ×2).

**Fable commit:** `test(g74): e2e — aynı personel ikinci seçimde vurgu tekrarı adımı (komut-kutusu.spec.ts)`.

---

## Dalga C — Fable belge kapanışı

> **C KAPANDI 2026-09-21** — rapor `docs/audit/75-komut-kutusu-devirleri.md`.

- `docs/audit/75-komut-kutusu-devirleri.md`: özet, §0 karar tablosu, commit tablosu, koşu istatistikleri, görsel tur ölçümleri, kapanış
  kapısı (TAM vitest, e2e, build, bundle, lint), kapsam dışı (QR kiosk v1.1 · hızlı eylemler · "seçince kampüsü değiştir" seçeneği reddedildi
  · Sentry oranı 🔒), dersler.
- `teknik-mimari.md`: §9 Dialog paragrafı (satır ~5194) "REVİZYON 2026-09-21 G74: taban `inset-x-4 mx-auto`" · §11.1 notu (satır ~6219)
  "Kampüs süzgeci uygulanmaz (kapsam dışı)" → "öğrenci/personel aktif kampüse daralır (G74), veliler kampüs bağımsız" · §19 satırı.
- Yol haritası `2026-09-09-kalan-isler-yol-haritasi.md`: satır 33 → "4.5 TAMAMEN KAPANMIŞ — `is_submitted` G59 (`20260911100000`), `sign-view`
  `pii.viewed` G45 Faz 2 Görev 4 (istemciden), EF yorumu G74" · 8.7 satırına "kampüs süzgeci + vurgu tekrarı G74" notu.
- `docs/audit/74-okul-komut-kutusu.md` §5'te üç kalemin başına "→ G74 KAPANDI" notu.
- Hafıza: `g74-komut-kutusu-devirleri.md` + MEMORY.md satırı.
- Commit: `docs(g74): kapanış — rapor 75, teknik-mimari §9/§11.1/§19, yol haritası 4.5 bayat satırı`.

---

## Öz-inceleme (Fable, 2026-09-21)

1. **Kapsam:** §0 K1-K3 → Dalga A (A9-A12 / A1-A8 / B1-B4); K5-K6 yorumları → B5-B6; K4 + bayat satır → Dalga C. Rapor 74 §5'in
   `LAYOUT_METIN.arama.yukleniyor` notu zaten kapalı; QR kiosk/hızlı eylemler kapsam dışı (rapor 75'e taşınır).
2. **Yer tutucu taraması:** her adımda kod/komut var; "uygun hata işleme ekle" türü ifade yok.
3. **Tip tutarlılığı:** `vurguSayaci?: number` (props) ↔ `vurguSayaci={vurguSayaci}` (rota) ↔ test yardımcısı `renderListe(id, sayac)`;
   `fetchChildrenPage(orgId, filtre, null, locationId?)` 4 argüman (api.ts:268-276) ↔ test `toHaveBeenCalledWith(…, null, 'loc-2')`;
   `fetchStaffMembers(orgId, locationId?)` ↔ `toHaveBeenCalledWith('org-1', 'loc-2')`; `LocationContextValue` alanları
   (`status, locations, activeLocationId, canSelectAll, setActiveLocation, refetch`) mevcut testlerdeki fabrikayla aynı.
4. **Bilinen risk:** rota testi (A5) `createMemoryRouter.navigate` + `useSearchParams` etkileşimi jsdom'da `act` uyarısı verirse
   `await act(async () => …)` sarmalı yeterlidir (staff.test.tsx `userEvent` kalıbı emsal); `waitFor` tavanı 1 s'dir, 3 s'lik sönme
   BEKLENMEZ (kanıt `scrollIntoView` sayacıdır) — vitest `testTimeout` 10 s aşılmaz.
