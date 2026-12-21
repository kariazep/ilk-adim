# G48 — Onboarding × MFA yarışı (mükerrer okul) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 2FA (TOTP) kullanan bir kurucunun her girişte "okulun yok" sanılıp yeniden
okul kurdurulması hatasını kök nedeninde kapatmak; aynı hesabın ikinci bir okul
kurmasını sunucu tarafında engellemek; hatalı durumları (üyelik okunamadı) "okul
yok" ile karıştırmamak.

**Architecture:** Kök neden: `OrganizationProvider` üyelik sorgusunu oturum
`authenticated` olur olmaz atar; 2FA'lı kullanıcının o andaki JWT'si **aal1**'dir
ve `mfa_aal2_kapisi` restrictive RLS politikası (20260817110000) tüm public
tabloları boşaltır → sorgu **hata değil 0 satır** döner → React Query önbelleği
`[]` ile "başarılı" olarak zehirlenir → kod doğrulaması (`/auth/dogrulama` →
`mfaDogrula` → EF `manage-mfa` → `supabase.auth.setSession`) sonrası kimse bu
girdiyi yenilemez (staleTime 30 sn, refetchOnWindowFocus kapalı, provider hiç
unmount olmaz) → `RequireOrg` boş listeyi "üyelik yok" sayar → `/no-organization`
→ "Okulunu Kur" → **her girişte yeni okul**. Canlıda aynı kullanıcı 4 okul kurdu;
6 sınıf 2. okulda, kullanıcının gördüğü okul 1. okul (0 sınıf).

Dört katman: (1) aal1→aal2 yükseltmesinin TEK noktasında (`dogrulama.tsx`,
`mfaDogrula` sonrası, `navigate` öncesi) `['user']` köklü sorguları
`resetQueries` ile ilk duruma çek (data undefined + status pending → guard
"yükleniyor" görür, asla "boş" görmez); (2) `RequireOrg` `status==='error'`i
fail-closed hata ekranına al (bugün hata da "okul yok" sayılıyor); (3)
`/onboarding` ilk mount'ta üyeliği varsa `/`'e yönlendirir; (4)
`create_organization_with_setup` RPC'si çağıranın iptal edilmemiş bir okulda aktif
üyeliği varsa `zaten_uye` fırlatır (sunucu tarafı, yarış-bağışık tek kilit).

**Tech Stack:** React 19 + react-router 8 + TanStack Query 5.101 + supabase-js
2.110.9; Postgres/plpgsql + pgTAP; Deno Edge Function; vitest.

**Spec:** Bu dosyanın "Kanıt" bölümü + `docs/audit/48-onboarding-mfa-yarisi.md`
(Task 7'de yazılır). Ayrı spec dosyası YOK — hata düzeltmesi.

## Global Constraints

- CLAUDE.md: yalnız yerel commit; Türkçe gövde, tip `fix|test|docs|chore`; trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`; dal `dev`; feature dalı YOK.
- Ekranda ham metin YOK — tüm metinler `messages.ts` / `route-messages.ts` üzerinden.
- Ham hex / rastgele ölçü / `dark:` YOK; yalnız `components/ui/*`.
- Yeni migration damgası `20260905110000`'den BÜYÜK: bu plan `20260905120000` kullanır.
- G40 grant modeli: `create or replace function` sonrası ACL çifti AYNEN tekrar
  basılır — `revoke all … from public, anon, authenticated;` +
  `grant execute … to authenticated, service_role;` (**anon grant listesinde YOK**).
- Yerel Supabase komutları pinli: `npx -y supabase@2.116.0 …`.
- Yeni npm paketi YOK. `guards.tsx` eager zincirdedir (bundle bütçesi 260 KB,
  bugün ~241) — küçük ekleme dışında import genişletilmez.
- Prod'a migration/veri yazımı AJAN TARAFINDAN YAPILMAZ; deploy Actions ile,
  veri temizliği 🔒 kullanıcı onayıyla (bkz. "Sevkiyat sonrası" bölümü).

## Kanıt (Phase 1 — kök neden, ölçülmüş)

- Canlı DB simülasyonu (postgres → `set local role authenticated` + claims):
  aynı kullanıcı **aal1 → organization_members 0 satır**, **aal2 → 4 satır**.
- Canlı edge_logs 2026-09-03 07:32–07:33: `POST /auth/v1/token` (giriş) →
  `GET /rest/v1/organization_members?…` (aal1, boş) → `manage-mfa` (kod) →
  `profiles?select=is_platform_admin` + `rpc/get_my_suspended_orgs` (RequireOrg'un
  **yalnız üyelik boşken** attığı iki sorgu) → `functions/v1/create-organization`
  → yeni org. 2026-08-27 17:20'de birebir aynı dizi.
- `organizations`: aynı kullanıcı 4 okul (08-18, 08-20 [6 sınıf], 08-27, 09-03).
- Doğrulama merceği: `mfaDogrula` `supabase.auth.mfa.verify` ÇAĞIRMAZ; EF + `setSession`
  → auth-js `SIGNED_IN` yayar (GoTrueClient.js:3018). `MFA_CHALLENGE_VERIFIED`
  yalnız `challengeAndVerify`'da (2FA kurma/kapatma) yayılır — olay adına bağlanmak
  YANLIŞ olurdu. `SIGNED_IN` her sekme-görünür geçişinde de yayılır
  (`_recoverAndRefresh`) — ona bağlanmak da yanlış. Bu yüzden reset, yükseltmenin
  tek noktası olan `dogrulama.tsx`'e konur.
- `resetQueries` (query-core) `query.reset()` ile `status:'pending', data:undefined`
  yapar ve aktif olanları yeniden çeker; `invalidateQueries` `data:[]`'i KORUR ve
  hatayı çözmezdi (`isPending` false kalır).

---

### Task 1: aal1→aal2 yükseltmesinde `['user']` sorgularını sıfırla (kök neden)

**Files:**
- Modify: `apps/web/src/routes/auth/dogrulama.tsx` (import + `kodGonder`)
- Test: `apps/web/tests/routes/dogrulama.test.tsx`

**Interfaces:**
- Consumes: `useQueryClient` (@tanstack/react-query), mevcut `mfaDogrula(factorId, code)`.
- Produces: davranış — `mfaDogrula` başarılı olunca `queryClient.resetQueries({ queryKey: ['user'] })`
  **navigate'ten ÖNCE ve `await` ile**. Anahtar kökü `['user']` (kapsananlar:
  `['user', uid, 'memberships']`, `['user', uid, 'suspended-orgs']`, `['user', uid, 'profile']`).

- [ ] **Step 1: Test harness'ına QueryClientProvider ekle ve başarısız testi yaz**

`apps/web/tests/routes/dogrulama.test.tsx` — import satırlarına ekle:

```ts
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../../src/lib/query';
```

`renderPage` imzasını ve dönüşünü değiştir (mevcut çağrılar bozulmaz — üçüncü parametre opsiyonel):

```tsx
function renderPage(
  initialPath = '/auth/dogrulama',
  state?: { from?: string },
  queryClient = createQueryClient(),
) {
  const router = createMemoryRouter(
    [
      {
        element: <AuthLayout />,
        children: [{ path: '/auth/dogrulama', element: <DogrulamaPage /> }],
      },
      { path: '/', element: <p>panel</p> },
      { path: '/login', element: <p>login sayfası</p> },
      { path: '/admin/login', element: <p>platform giriş sayfası</p> },
    ],
    { initialEntries: [state ? { pathname: initialPath, state } : initialPath] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}
```

`describe('DogrulamaPage — kod girişi', …)` bloğuna (135. satırdaki testin hemen ardına) yeni test:

```tsx
  it('başarılı kodda ["user"] köklü önbellek SIFIRLANIR (aal1 altında zehirlenen boş üyelik listesi düşer — G48)', async () => {
    mockedMfaDogrula.mockResolvedValue(undefined);
    const queryClient = createQueryClient();
    // aal1 JWT ile çekilmiş "başarılı ama boş" üyelik girdisi (kök neden).
    queryClient.setQueryData(['user', 'u1', 'memberships'], []);
    queryClient.setQueryData(['user', 'u1', 'suspended-orgs'], []);
    // Kullanıcı-dışı bir girdi DOKUNULMAMALI (kapsam kanıtı).
    queryClient.setQueryData(['plans'], [{ code: 'trial' }]);
    const user = userEvent.setup();
    renderPage('/auth/dogrulama', undefined, queryClient);

    const input = await screen.findByLabelText(MFA_METIN.kodEkrani.kodEtiket);
    await user.type(input, '123456');
    expect(await screen.findByText('panel')).toBeInTheDocument();

    const uyelik = queryClient.getQueryState(['user', 'u1', 'memberships']);
    expect(uyelik?.status).toBe('pending');
    expect(uyelik?.data).toBeUndefined();
    expect(queryClient.getQueryState(['user', 'u1', 'suspended-orgs'])?.data).toBeUndefined();
    expect(queryClient.getQueryData(['plans'])).toEqual([{ code: 'trial' }]);
  });
```

- [ ] **Step 2: Testi çalıştır, kırmızı olduğunu gör**

Run: `cd apps/web && npx vitest run tests/routes/dogrulama.test.tsx -t "G48"`
Expected: FAIL — `expected 'success' to be 'pending'` (reset henüz yok). Diğer
dogrulama testleri sarmalayıcıyla YEŞİL kalmalı (sayfa henüz useQueryClient çağırmıyor).

- [ ] **Step 3: Sayfaya reset'i ekle**

`apps/web/src/routes/auth/dogrulama.tsx`:

```ts
import { useQueryClient } from '@tanstack/react-query';
```

`DogrulamaPage` gövdesinde `const navigate = useNavigate();` satırının altına:

```ts
  const queryClient = useQueryClient();
```

`kodGonder` içinde `await mfaDogrula(factorId, girilenKod);` ile `navigate(...)` arasına:

```ts
        // G48 — aal1→aal2 yükseltmesinin TEK noktası burasıdır (mfaDogrula:
        // EF `manage-mfa` + `supabase.auth.setSession`; auth-js bu yolda
        // 'SIGNED_IN' yayar, 'MFA_CHALLENGE_VERIFIED' DEĞİL — olay adına
        // bağlanılmaz). aal1 JWT ile çekilmiş her kullanıcı-kapsamlı sorgu
        // `mfa_aal2_kapisi` (20260817110000) yüzünden HATA DEĞİL 0 SATIR döner
        // ve önbellekte "başarılı-boş" olarak KALIR (staleTime 30 sn,
        // refetchOnWindowFocus kapalı, OrganizationProvider hiç unmount olmaz).
        // `resetQueries` girdiyi ilk duruma (data undefined + status pending)
        // çeker; `invalidateQueries` `data: []`'i korurdu ve RequireOrg yine
        // "okul yok" sayardı. Kök `['user']`: memberships + suspended-orgs +
        // profile. `await` GÜVENLİ — `mfaDogrula` çoktan döndü, auth kilidi yok;
        // navigate veri gelene dek bekler, guard'da ikinci iskelet flaşı olmaz.
        await queryClient.resetQueries({ queryKey: ['user'] });
```

`kodGonder`'in bağımlılık dizisine `queryClient` ekle: `[factorId, from, navigate, queryClient]`.

- [ ] **Step 4: Testleri çalıştır, yeşil gör**

Run: `cd apps/web && npx vitest run tests/routes/dogrulama.test.tsx`
Expected: PASS (tüm dosya).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/auth/dogrulama.tsx apps/web/tests/routes/dogrulama.test.tsx
git commit -m "fix(giris): G48 — MFA doğrulaması sonrası kullanıcı-kapsamlı önbellek sıfırlanır (aal1'de zehirlenen boş üyelik listesi)" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: `RequireOrg` — üyelik sorgusu HATA verdiğinde fail-closed ekran

**Files:**
- Modify: `apps/web/src/routes/route-messages.ts` (yeni `uyelikHatasi` anahtarı)
- Modify: `apps/web/src/routes/guards.tsx` (`RequireOrg` + yeni yerel bileşen)
- Test: `apps/web/tests/routes/guards.test.tsx`

**Interfaces:**
- Consumes: `useOrganization().status === 'error'` ve `refetch` (mevcut sözleşme).
- Produces: `ROTA_METIN.uyelikHatasi = { baslik, aciklama, tekrarDene }`; `RequireOrg`
  `status==='error'` iken `<Outlet/>` da `<Navigate/>` da render ETMEZ.

- [ ] **Step 1: Başarısız testi yaz**

`apps/web/tests/routes/guards.test.tsx` — `describe('RequireOrg'…)` bloğuna
(`'RequireOrg: loading iskelet'` testinin ardına):

```tsx
  it('RequireOrg: üyelik sorgusu HATA → fail-closed hata ekranı; ne içerik ne /no-organization (G48)', async () => {
    const refetch = vi.fn();
    mockedSession.mockReturnValue(session('authenticated'));
    mockedOrg.mockReturnValue(orgValue({ status: 'error', memberships: [], refetch }));
    const user = userEvent.setup();
    renderTree('org', '/korunan');

    expect(await screen.findByRole('heading', { level: 1, name: ROTA_METIN.uyelikHatasi.baslik })).toBeInTheDocument();
    expect(screen.queryByText('korunan içerik')).not.toBeInTheDocument();
    expect(screen.queryByText('okul yok')).not.toBeInTheDocument();
    // Platform-admin / askı sorguları HİÇ atılmaz (hata ≠ "üyelik yok").
    expect(mockedFrom).not.toHaveBeenCalled();
    expect(mockedRpc).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: ROTA_METIN.uyelikHatasi.tekrarDene }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
```

Dosyanın MEVCUT yardımcıları/adları kullanılır (yeniden tanımlanmaz): `mockedSession`,
`mockedOrg`, `mockedFrom`, `mockedRpc` (guards.test.tsx:86-90), `session('authenticated')`,
`orgValue(...)` (`refetch` alanını kabul ettiğini doğrula; etmiyorsa `Partial<OrganizationContextValue>`
yayılımı ekle) ve `renderTree('org', '/korunan')` (:158 — `/no-organization` → `'okul yok'`,
korunan çocuk → `'korunan içerik'`). Ek import: `import { ROTA_METIN } from '../../src/routes/route-messages';`.

- [ ] **Step 2: Kırmızıyı gör**

Run: `cd apps/web && npx vitest run tests/routes/guards.test.tsx -t "G48"`
Expected: FAIL — `uyelikHatasi` undefined (TypeError) ya da heading bulunamadı.

- [ ] **Step 3: Metin + guard**

`apps/web/src/routes/route-messages.ts` — `yukleniyor` anahtarının altına:

```ts
  // G48 — RequireOrg: üyelik sorgusu HATA verdiğinde "okul yok" ile
  // KARIŞTIRILMAZ (eskiden hata da boş liste sayılıp /no-organization'a,
  // oradan "Okulunu Kur"a düşüyordu — mükerrer okul kapısı). Fail-closed.
  uyelikHatasi: {
    baslik: 'Okul bilgin yüklenemedi',
    aciklama: 'Bağlantı sorunu olabilir. Tekrar dene; sorun sürerse çıkış yapıp yeniden gir.',
    tekrarDene: 'Tekrar dene',
  },
```

`apps/web/src/routes/guards.tsx` — `SubscriptionGuardError`'ın hemen üstüne:

```tsx
// G48 — RequireOrg'un fail-closed hata dalı. `status==='error'` (üyelik sorgusu
// başarısız) eskiden `bosMu`ya düşüyordu: hata = "üyelik yok" sayılıp
// /no-organization + "Okulunu Kur" gösteriliyordu — mükerrer okul üreten kapı.
// SubscriptionGuardError kalıbı; `titleAs="h1"` (tam-sayfa erken dönüş, h1 paritesi).
function UyelikGuardHatasi({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-natural-surface p-8">
      <EmptyState
        title={ROTA_METIN.uyelikHatasi.baslik}
        description={ROTA_METIN.uyelikHatasi.aciklama}
        titleAs="h1"
        action={<Button onClick={onRetry}>{ROTA_METIN.uyelikHatasi.tekrarDene}</Button>}
      />
    </div>
  );
}
```

`RequireOrg` içinde: `const { status, memberships } = useOrganization();` →
`const { status, memberships, refetch } = useOrganization();`
ve `bosMu` tanımını `status === 'ready' && memberships.length === 0` yap (loading VE error dışı):

```ts
  // G48 — `bosMu` yalnız 'ready' iken: 'error' artık ayrı dalda (aşağıda), hata
  // "üyelik yok" sayılmaz; 'loading' eskisi gibi beklenir.
  const bosMu = status === 'ready' && memberships.length === 0;
```

`if (status === 'loading') return <FullPageLoading />;` satırının hemen altına:

```tsx
  if (status === 'error') return <UyelikGuardHatasi onRetry={refetch} />;
```

- [ ] **Step 4: Testleri çalıştır**

Run: `cd apps/web && npx vitest run tests/routes/guards.test.tsx tests/h1-parite-guard.test.ts tests/appshell-lazy-guard.test.ts`
Expected: PASS. (Bundle bütçesi testi build gerektiriyorsa Task 8'de koşar.)

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/guards.tsx apps/web/src/routes/route-messages.ts apps/web/tests/routes/guards.test.tsx
git commit -m "fix(giris): G48 — RequireOrg üyelik sorgusu hatasını 'okul yok' saymaz (fail-closed hata ekranı)" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: `/onboarding` — üyeliği olan kullanıcıyı ilk mount'ta `/`'e çevir

**Files:**
- Modify: `apps/web/src/features/onboarding/messages.ts` (`uyelik` anahtarları)
- Modify: `apps/web/src/routes/onboarding.tsx` (kapı + başlık yorumu)
- Test: `apps/web/tests/routes/onboarding.test.tsx`

**Interfaces:**
- Consumes: `useOrganization()` → `{ status, memberships, refetch }` (test dosyası
  bu hook'u zaten mock'luyor; `orgValue()` yardımcısı `refetch` taşıyor).
- Produces: `ONBOARDING_METIN.uyelik = { hataBaslik, hataAciklama, tekrarDene }`.
  Karar YALNIZ ilk çözümde verilir (`useState` kilidi) — form doldururken sonradan
  dolan bir üyelik kullanıcıyı sayfadan atmaz; başarı adımı (`'done'`) etkilenmez.

- [ ] **Step 1: Başarısız testleri yaz**

`apps/web/tests/routes/onboarding.test.tsx` — mevcut `describe` içine (ya da yeni
`describe('OnboardingPage — üyelik kapısı (G48)')`):

```tsx
const UYELIK: OrganizationContextValue['memberships'][number] = {
  organizationId: 'org-1',
  role: 'owner',
  organization: { id: 'org-1', name: 'Okul Bir', logoUrl: null },
};

describe('OnboardingPage — üyelik kapısı (G48)', () => {
  beforeEach(() => {
    mockedUseSession.mockReturnValue(authenticatedSession());
  });

  it('üyeliği olan kullanıcı sihirbazı GÖRMEZ, "/"e yönlendirilir', async () => {
    mockedUseOrganization.mockReturnValue(orgValue({ memberships: [UYELIK], organization: UYELIK }));
    renderOnboarding();
    expect(await screen.findByText('panel')).toBeInTheDocument();
    expect(screen.queryByText('Okulunu Kur', { selector: 'h1' })).not.toBeInTheDocument();
  });

  it('üyelik yüklenirken form DEĞİL iskelet (role=status) görünür', () => {
    mockedUseOrganization.mockReturnValue(orgValue({ status: 'loading' }));
    renderOnboarding();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByLabelText('Okul Adı', { exact: false })).not.toBeInTheDocument();
  });

  it('üyelik sorgusu HATA: form açılmaz, "Tekrar dene" refetch çağırır (fail-closed)', async () => {
    const refetch = vi.fn();
    mockedUseOrganization.mockReturnValue(orgValue({ status: 'error', refetch }));
    const user = userEvent.setup();
    renderOnboarding();
    expect(await screen.findByText(ONBOARDING_METIN.uyelik.hataBaslik)).toBeInTheDocument();
    expect(screen.queryByLabelText('Okul Adı', { exact: false })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ONBOARDING_METIN.uyelik.tekrarDene }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('üyeliksiz kullanıcı formu görür; kurulum bitince üyelik DOLSA bile başarı ekranı KALIR (kilit yalnız ilk kararda)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedCreateOrganization.mockResolvedValue(result());
    const user = userEvent.setup();
    const view = renderOnboarding();
    await ucAdimiGecDavetsiz(user);
    await user.click(screen.getByRole('button', { name: 'Okulu Kur' }));
    expect(await screen.findByText(ONBOARDING_METIN.basari.baslik)).toBeInTheDocument();

    // Arka planda üyelik sorgusu tazelendi: liste artık dolu.
    mockedUseOrganization.mockReturnValue(orgValue({ memberships: [UYELIK], organization: UYELIK }));
    view.yenidenRender();
    expect(screen.getByText(ONBOARDING_METIN.basari.baslik)).toBeInTheDocument();
    expect(screen.queryByText('panel')).not.toBeInTheDocument();
  });
});
```

`rerender` için `renderOnboarding` yardımcısını render ağacını döndürecek şekilde
düzenle (mevcut testler etkilenmez):

```tsx
function renderOnboarding(queryClient = createQueryClient()) {
  const router = createMemoryRouter(
    [
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/', element: <p>panel</p> },
    ],
    { initialEntries: ['/onboarding'] },
  );
  const agac = (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  const view = render(agac);
  return { ...view, yenidenRender: () => view.rerender(agac) };
}
```

ve son testte `view.rerender(...)` satırı yerine `view.yenidenRender();` kullan.
`ONBOARDING_METIN` import et: `import { ONBOARDING_METIN } from '../../src/features/onboarding/messages';`.
`ucAdimiGecDavetsiz` dosyada mevcut; `result()` mevcut.

- [ ] **Step 2: Kırmızıyı gör**

Run: `cd apps/web && npx vitest run tests/routes/onboarding.test.tsx -t "G48"`
Expected: FAIL (4 test) — yönlendirme yok, `uyelik` anahtarı yok.

- [ ] **Step 3: Metinler**

`apps/web/src/features/onboarding/messages.ts` — `hata` anahtarının üstüne:

```ts
  // G48 — sihirbaza girişte üyelik kontrolü: üyeliği olan kullanıcı
  // yönlendirilir (metin gerekmez); üyelik OKUNAMAZSA fail-closed hata.
  uyelik: {
    hataBaslik: 'Okul bilgin yüklenemedi',
    hataAciklama: 'Bağlantı sorunu olabilir; yeni bir okul kurmadan önce tekrar dene.',
    tekrarDene: 'Tekrar dene',
  },
```

- [ ] **Step 4: Kapı**

`apps/web/src/routes/onboarding.tsx` — importlara ekle:

```ts
import { useEffect, useState } from 'react'; // useState zaten var; useEffect ekle
import { Navigate, useNavigate } from 'react-router';
import { Skeleton } from '../components/ui/skeleton';
import { EmptyState } from '../components/ui/empty-state';
import { Button } from '../components/ui/button';
import { useOrganization, membershipKeys } from '../hooks/use-organization';
```

Başlık yorumundaki "oturumlu ama ZATEN org'lu kullanıcı da (ikinci okul) buraya
girebilir, engel/bilgi kutusu YOK — YAGNI" cümlesini şu paragrafla DEĞİŞTİR:

```ts
// G48 (2026-09-05, kullanıcı kararı K1 — TEK OKUL): oturumlu ve zaten aktif bir
// okula üye kullanıcı bu sayfayı GÖRMEZ, '/'e döner. Eski "ikinci okul" boşluğu
// gerçek hayatta yalnız mükerrer okul üretti (aal1'de zehirlenen boş üyelik
// listesi + /no-organization "Okulunu Kur" — canlıda aynı hesapta 4 okul).
// Karar YALNIZ ilk çözümde verilir (`ilkKarar` kilidi): form doldururken arka
// planda dolan bir üyelik kullanıcıyı sayfadan atmaz; başarı adımında
// (`step === 'done'`) üyelik sorgusu tazelenip dolsa da ekran KALIR. Sunucu
// tarafı kilit `create_organization_with_setup` içindedir (`zaten_uye`).
```

`OnboardingPage` gövdesinde hook'ların ardına (tüm `useState`'lerden SONRA, erken
dönüşlerden ÖNCE):

```tsx
  const { status: uyelikDurumu, memberships, refetch: uyelikYenile } = useOrganization();
  const [ilkKarar, setIlkKarar] = useState<'bekliyor' | 'yonlendir' | 'devam'>('bekliyor');
  useEffect(() => {
    if (ilkKarar !== 'bekliyor' || uyelikDurumu !== 'ready') return;
    setIlkKarar(memberships.length > 0 ? 'yonlendir' : 'devam');
  }, [ilkKarar, uyelikDurumu, memberships.length]);
```

`return (` öncesine erken dönüşler:

```tsx
  if (ilkKarar === 'yonlendir') return <Navigate to="/" replace />;
  if (ilkKarar === 'bekliyor') {
    return (
      <div className="flex min-h-dvh flex-col items-center gap-4 bg-natural-surface p-4 sm:justify-center">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <h1 className="text-title font-semibold text-natural-text">{ONBOARDING_METIN.baslik}</h1>
          </CardHeader>
          <CardContent>
            {uyelikDurumu === 'error' ? (
              <EmptyState
                title={ONBOARDING_METIN.uyelik.hataBaslik}
                description={ONBOARDING_METIN.uyelik.hataAciklama}
                action={<Button onClick={() => uyelikYenile()}>{ONBOARDING_METIN.uyelik.tekrarDene}</Button>}
              />
            ) : (
              <div role="status" aria-label={ONBOARDING_METIN.baslik} className="flex flex-col gap-3">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }
```

(`Card`/`CardHeader`/`CardContent` ve `ONBOARDING_METIN` dosyada zaten import edilmiş.)

- [ ] **Step 5: Testleri çalıştır**

Run: `cd apps/web && npx vitest run tests/routes/onboarding.test.tsx tests/h1-parite-guard.test.ts tests/design-guard.test.ts`
Expected: PASS (yeni 4 + mevcut 5).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/onboarding.tsx apps/web/src/features/onboarding/messages.ts apps/web/tests/routes/onboarding.test.tsx
git commit -m "fix(onboarding): G48 — üyeliği olan kullanıcı kurulum sihirbazına giremez (ilk mount kapısı, fail-closed hata)" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: RPC kilidi — `create_organization_with_setup` → `zaten_uye` (migration + pgTAP)

**Files:**
- Create: `supabase/migrations/20260905120000_g48_onboarding_tek_okul.sql`
- Modify: `supabase/tests/database/07_onboarding.sql` (plan 15 → 17; ikinci kullanıcı)
- Modify: `supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql` (D bölümü ikinci kullanıcı; plan 29 sabit)

**Interfaces:**
- Produces: RPC, çağıranın `organization_members.status='active'` VE ilgili
  `organizations.status <> 'cancelled'` olan EN AZ BİR üyeliği varsa
  `raise exception 'zaten_uye'` (SQLSTATE P0001). Rol fark etmez (owner/admin/
  teacher/accounting/parent). `suspended` okul ÜYELİĞİ de engeller (K1 kararı:
  askıdaki okulun sahibi taze deneme okulu açamaz); `cancelled` engellemez.
- Kontrol sırası: `v_user is null` → **zaten_uye** → `gecersiz_girdi` kontrolleri
  (üyeliği olan kullanıcı girdi hatası bile görmeden reddedilir).

- [ ] **Step 1: pgTAP testlerini önce yaz (kırmızı)**

`supabase/tests/database/07_onboarding.sql`:

1. `select plan(15);` → `select plan(17);`
2. Kurulum insert'ine ikinci kullanıcı ekle:

```sql
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa7-0000-0000-0000-000000000001','authenticated','authenticated','kurucu@test.local'),
  ('00000000-0000-0000-0000-000000000000','aaaaaaa7-0000-0000-0000-000000000002','authenticated','authenticated','kurucu2@test.local');
```

3. "Davet token'ı … uyumlu" assert'inden (#13) SONRA, "Slug çakışması" bloğundan ÖNCE:

```sql
-- ── G48: aktif üyeliği olan kullanıcı ikinci okul KURAMAZ ─────────────
select throws_ok(
  $$select public.create_organization_with_setup('{"name":"İkinci Okul","city":"Bursa"}'::jsonb)$$,
  'P0001', 'zaten_uye', 'G48: aktif üyeliği olan kullanıcı ikinci okul kuramaz'); -- 14
```

4. Slug çakışması assert'i (eski #14, yeni #15) İKİNCİ kullanıcıyla koşar — bloğun
   başına claim değişimi ekle (generate_org_slug GLOBAL tarar, beklenti `gunes-anaokulu-2` AYNEN kalır):

```sql
-- G48: slug çakışması artık İKİNCİ kullanıcıyla ölçülür (ilk kullanıcı zaten üye).
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa7-0000-0000-0000-000000000002","role":"authenticated"}', true);
```

5. Dosya sonuna, `select * from finish();` ÖNCESİNE pozitif istisna assert'i:

```sql
-- ── G48: okulu 'cancelled' olan kullanıcı yeniden okul KURABİLİR ──────
reset role;
update organizations set status = 'cancelled'
 where id = (select (r->>'organization_id')::uuid from sonuc);
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa7-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.create_organization_with_setup('{"name":"Yeni Başlangıç","city":"Ankara"}'::jsonb)$$,
  'G48: iptal edilmiş okulun sahibi yeni okul kurabilir (cancelled istisnası)'); -- 17
```

(#16 = "üretilen token davet tablosunda geçerli durumda" — numaralar kayar, metin değişmez.)

`supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql`:

1. `auth.users` insert'ine dördüncü kullanıcı ekle (üyeliksiz):

```sql
  ('00000000-0000-0000-0000-000000000000','dddddd79-0000-0000-0000-000000000001','authenticated','authenticated','yeni-d79@test.local')
```

2. D bölümünde `set_config('request.jwt.claims','{"sub":"aaaaaa79-…"…` → `"sub":"dddddd79-0000-0000-0000-000000000001"`.
3. Assert #25'teki `created_by <> 'aaaaaa79-0000-0000-0000-000000000001'::uuid` literalini
   `'dddddd79-0000-0000-0000-000000000001'::uuid` yap; metnini
   `'yeni org kurulumu: created_by=kurucu (dddddd79) - farkli created_by tasiyan satir yok'` yap.
4. D bölümü başlık yorumuna bir satır: `-- G48: kurucu artık ÜYELİKSİZ dddddd79 — aktif üyeliği olan aaaaaa79 zaten_uye ile reddedilir.`

- [ ] **Step 2: Kırmızıyı gör**

Run (yerel yığın ayakta değilse önce `npx -y supabase@2.116.0 start`):
`npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db`
Expected: `07_onboarding.sql` KIRMIZI (#14 throws_ok — istisna fırlamadı); 79 YEŞİL
(ikinci kullanıcı değişikliği davranışı değiştirmez).

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260905120000_g48_onboarding_tek_okul.sql` — gövde
`20260904100000_g45_hukuki_metin_v3.sql` Bölüm 3 (satır 269-341) ile BİREBİR, tek
ek blok `v_user is null` kontrolünün hemen ardındadır:

```sql
-- G48 (2026-09-05) — Onboarding × MFA yarışı düzeltmesi, sunucu tarafı kilit.
-- Kullanıcı kararı K1 (TEK OKUL): iptal edilmemiş (`organizations.status <>
-- 'cancelled'`) bir okulda `status='active'` üyeliği olan hesap yeni okul
-- KURAMAZ — rol fark etmez. Canlı vaka: aal1 JWT ile boş dönen üyelik listesi
-- (mfa_aal2_kapisi) istemciyi "okul yok"a düşürdü, aynı hesap 4 okul kurdu;
-- istemci katmanları (dogrulama.tsx reset, RequireOrg fail-closed, onboarding
-- kapısı) yarışları KAPATMAZ — iki sekme / bayat önbellek / doğrudan URL için
-- tek gerçek kilit burasıdır. RPC SECURITY DEFINER olduğundan aal1 altında
-- bile mevcut üyeliği görür.
--
-- Gövde 20260904100000_g45_hukuki_metin_v3.sql Bölüm 3 İLE BİREBİR; TEK fark
-- `zaten_uye` bloğu. ACL çifti G40 kalıbıyla AYNEN tekrar basılır (anon YOK).
--
-- GERİ ALMA:
--   -- 20260904100000_g45_hukuki_metin_v3.sql Bölüm 3 gövdesi (`zaten_uye`
--   -- bloğu OLMADAN) `create or replace` ile geri yüklenir; ardından AYNI ACL
--   -- çifti yeniden basılır (anon GRANT LİSTESİNE ALINMAZ — G40).
--   -- supabase/tests/database/07_onboarding.sql plan(17)→plan(15), G48 assert'leri
--   -- ve ikinci kullanıcı kaldırılır; 79_g29 D bölümü aaaaaa79'a döner.

create or replace function public.create_organization_with_setup(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_name text := trim(coalesce(p->>'name', ''));
  v_city text := trim(coalesce(p->>'city', ''));
  v_year text := trim(coalesce(p->>'academic_year', ''));
  v_org_id uuid;
  v_slug text;
  v_cls jsonb;
  v_inv jsonb;
  v_email text;
  v_token text;
  v_out_inv jsonb := '[]'::jsonb;
  v_seen_emails text[] := '{}';
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  -- G48 — TEK OKUL kilidi (rol bağımsız; cancelled okul saymaz).
  if exists (
    select 1
      from organization_members m
      join organizations o on o.id = m.organization_id
     where m.user_id = v_user
       and m.status = 'active'
       and o.status <> 'cancelled'
  ) then
    raise exception 'zaten_uye';
  end if;

  if length(v_name) < 3 or v_city = '' then
    raise exception 'gecersiz_girdi';
  end if;
  if jsonb_array_length(coalesce(p->'classes', '[]'::jsonb)) > 0 and v_year = '' then
    raise exception 'gecersiz_girdi';
  end if;

  v_slug := public.generate_org_slug(v_name);

  insert into organizations (name, slug, city, phone, address)
  values (v_name, v_slug, v_city, nullif(trim(coalesce(p->>'phone','')), ''), nullif(trim(coalesce(p->>'address','')), ''))
  returning id into v_org_id;

  insert into organization_members (organization_id, user_id, role, status)
  values (v_org_id, v_user, 'owner', 'active');

  perform public.upgrade_legal_texts_v3(v_org_id, v_user);

  insert into subscriptions (organization_id, plan_code, status, current_period_end)
  values (v_org_id, 'trial', 'trialing', now() + interval '14 days');

  for v_cls in select * from jsonb_array_elements(coalesce(p->'classes', '[]'::jsonb)) loop
    if trim(coalesce(v_cls->>'name','')) = '' then
      raise exception 'gecersiz_girdi';
    end if;
    insert into classes (organization_id, name, age_group, capacity, academic_year)
    values (
      v_org_id,
      trim(v_cls->>'name'),
      nullif(trim(coalesce(v_cls->>'age_group','')), ''),
      nullif(v_cls->>'capacity','')::int,
      v_year
    );
  end loop;

  for v_inv in select * from jsonb_array_elements(coalesce(p->'invitations', '[]'::jsonb)) loop
    v_email := lower(trim(coalesce(v_inv->>'email','')));
    if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'gecersiz_girdi';
    end if;
    if v_email = any(v_seen_emails) then
      continue; -- aynı e-posta tekilleştirilir
    end if;
    v_seen_emails := v_seen_emails || v_email;
    v_token := replace(gen_random_uuid()::text, '-', '');
    insert into invitations (organization_id, email, role, token, invited_by, expires_at)
    values (v_org_id, v_email, 'teacher', v_token, v_user, now() + interval '7 days');
    v_out_inv := v_out_inv || jsonb_build_object('email', v_email, 'token', v_token);
  end loop;

  return jsonb_build_object('organization_id', v_org_id, 'slug', v_slug, 'invitations', v_out_inv);
end;
$$;

-- G40 ACL çifti AYNEN (20260904100000:361-362 emsali) — anon GRANT LİSTESİNDE YOK.
revoke all on function public.create_organization_with_setup(jsonb) from public, anon, authenticated;
grant  execute on function public.create_organization_with_setup(jsonb) to authenticated, service_role;
```

⚠ Uygulayıcı gövdeyi `20260904100000_g45_hukuki_metin_v3.sql:269-341` ile satır
satır KARŞILAŞTIRIR (yalnız `zaten_uye` bloğu fark olmalı).

- [ ] **Step 4: pgTAP'ı koş, yeşil gör**

Run: `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db`
Expected: TÜM dosyalar PASS; `07_onboarding.sql` 17/17, `79_g29…` 29/29,
`95_g40_grant_paritesi.sql` değişmeden PASS. Çıktının özet satırları rapora yapıştırılır.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260905120000_g48_onboarding_tek_okul.sql supabase/tests/database/07_onboarding.sql supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql
git commit -m "fix(onboarding): G48 — create_organization_with_setup tek-okul kilidi (zaten_uye) + pgTAP" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: `zaten_uye` — Edge Function 409 + istemci mesajı + sihirbaz davranışı

**Files:**
- Modify: `supabase/functions/create-organization/index.ts:62-71`
- Modify: `apps/web/src/features/onboarding/messages.ts` (`hata.zatenUye` + `mapOnboardingError`)
- Modify: `apps/web/src/routes/onboarding.tsx` (`handleInvitationsNext` catch)
- Test: `apps/web/tests/routes/onboarding.test.tsx`, `apps/web/tests/features/onboarding-api.test.ts`

**Interfaces:**
- EF: `known` listesine `'zaten_uye'`; status 409.
- İstemci: `createOrganization` `Error('zaten_uye')` fırlatır (mevcut `edgeErrorCode`
  yolu, ek kod gerekmez); `mapOnboardingError('zaten_uye')` → `ONBOARDING_METIN.hata.zatenUye`.
- Sihirbaz: `zaten_uye`'de toast + `membershipKeys.all(userId)` invalidate + `navigate('/', { replace: true })`.

- [ ] **Step 1: Başarısız testler**

`apps/web/tests/features/onboarding-api.test.ts` — `'hata gövdesi { error: yetkisiz }…'` testinin ardına:

```ts
  it('hata gövdesi { error: zaten_uye } ise Error(zaten_uye) fırlatır (G48)', async () => {
    mockedInvoke.mockResolvedValue({
      data: null,
      error: functionsHttpError({ error: 'zaten_uye' }),
    } as unknown as Awaited<ReturnType<typeof supabase.functions.invoke>>);
    await expect(
      createOrganization({
        organization: { name: 'X Okulu', city: 'İzmir', phone: '', address: '' },
        academicYear: '2026-2027',
        classes: [],
        invitations: [],
      }),
    ).rejects.toThrow('zaten_uye');
  });
```

(`mockedInvoke`, `functionsHttpError` dosyada mevcut yardımcılar — adlarını dosyadan doğrula.)

`apps/web/tests/routes/onboarding.test.tsx` — G48 describe'ına:

```tsx
  it('sunucu zaten_uye derse: Türkçe bilgi toast\'ı + üyelik invalidate + "/"e dönüş (G48)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedCreateOrganization.mockRejectedValue(new Error('zaten_uye'));
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderOnboarding(queryClient);
    await ucAdimiGecDavetsiz(user);
    await user.click(screen.getByRole('button', { name: 'Okulu Kur' }));

    expect(await screen.findByText(ONBOARDING_METIN.hata.zatenUye)).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['user', 'u1', 'memberships'] });
    expect(await screen.findByText('panel')).toBeInTheDocument();
  });
```

- [ ] **Step 2: Kırmızıyı gör**

Run: `cd apps/web && npx vitest run tests/routes/onboarding.test.tsx tests/features/onboarding-api.test.ts -t "G48"`
Expected: api testi YEŞİL olabilir (edgeErrorCode genel) — sihirbaz testi KIRMIZI.

- [ ] **Step 3: EF**

`supabase/functions/create-organization/index.ts` — `callRpc` içinde:

```ts
      // G48 — `zaten_uye`: RPC'nin tek-okul kilidi (20260905120000). 409 Conflict.
      const known = ['yetkisiz', 'gecersiz_girdi', 'salt_okuma', 'destek_oturumu_yasak', 'zaten_uye'];
      const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
      const status =
        code === 'yetkisiz'
          ? 401
          : code === 'gecersiz_girdi'
            ? 400
            : code === 'zaten_uye'
              ? 409
              : code === 'salt_okuma' || code === 'destek_oturumu_yasak'
                ? 403
                : 500;
```

- [ ] **Step 4: Mesaj + eşleme**

`apps/web/src/features/onboarding/messages.ts` — `hata` içine:

```ts
    zatenUye: 'Bu hesap zaten bir okula bağlı; yeni okul kurulmadı. Genel Durum’a yönlendiriliyorsun.',
```

`mapOnboardingError` içine, `yetkisiz` dalının ardına:

```ts
    if (error.message === 'zaten_uye') return ONBOARDING_METIN.hata.zatenUye;
```

- [ ] **Step 5: Sihirbaz davranışı**

`apps/web/src/routes/onboarding.tsx` — `handleInvitationsNext` `catch` bloğu:

```ts
    } catch (error) {
      // G48 — sunucu kilidi (zaten_uye): bayat/boş üyelik listesi sihirbazı
      // açmış olsa bile ikinci okul KURULMADI; liste tazelenir ve panele dönülür.
      if (error instanceof Error && error.message === 'zaten_uye') {
        toast.info(mapOnboardingError(error));
        const userId = session?.user.id;
        if (userId) {
          void queryClient.invalidateQueries({ queryKey: membershipKeys.all(userId) });
        }
        navigate('/', { replace: true });
        return;
      }
      toast.error(mapOnboardingError(error));
    } finally {
```

(`toast.info` yoksa `toast.success`/`toast.error` yerine `components/ui/toast`'ın
mevcut API'sine bak — `toast` sonner sarmalayıcısı; `info` mevcut değilse `toast.error`
kullan ve testte metni bekle.)

- [ ] **Step 6: Testler**

Run: `cd apps/web && npx vitest run tests/routes/onboarding.test.tsx tests/features/onboarding-api.test.ts tests/ef-cors-guard.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/create-organization/index.ts apps/web/src/features/onboarding/messages.ts apps/web/src/routes/onboarding.tsx apps/web/tests/routes/onboarding.test.tsx apps/web/tests/features/onboarding-api.test.ts
git commit -m "fix(onboarding): G48 — zaten_uye 409 + Türkçe mesaj + sihirbaz panele döner" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Doküman senkronu — teknik-mimari.md §11.1 #5 + #2

**Files:**
- Modify: `teknik-mimari.md` (satır ~5507 ve ~5510-5517)

- [ ] **Step 1: #2 Kayıt satırı**

`- **Yazar:** \`auth.users\` → trigger ile \`profiles\`. Sonra: e-posta doğrulama → \`/onboarding\`.`
satırının ardına:

```markdown
- (REVİZYON 2026-09-05, G48) 2FA'lı hesapta giriş sırası: şifre → `/auth/dogrulama`
  (aal1→aal2) → **ancak ondan sonra** üyelik okunur. `mfa_aal2_kapisi` aal1'de
  0 satır döndürdüğünden, doğrulama sonrası `['user']` köklü sorgular
  `resetQueries` ile sıfırlanır (routes/auth/dogrulama.tsx); `RequireOrg` üyelik
  sorgusu HATASINI "okul yok" saymaz (fail-closed ekran).
```

- [ ] **Step 2: #5 Sihirbaz**

"#### 5 · Okul kurulum sihirbazı" listesine son madde:

```markdown
- (REVİZYON 2026-09-05, G48 — kullanıcı kararı K1) **TEK OKUL:** iptal edilmemiş
  bir okulda aktif üyeliği olan hesap yeni okul KURAMAZ — `create_organization_
  with_setup` `zaten_uye` fırlatır (EF 409), `/onboarding` ilk mount'ta üyeliği
  olanı `/`'e çevirir. "İkinci okul" yeteneği kaldırıldı (UI'da okul değiştirici
  zaten yoktu; boşluk yalnız mükerrer okul üretti — docs/audit/48).
```

- [ ] **Step 3: Commit**

```bash
git add teknik-mimari.md
git commit -m "docs(mimari): G48 — 2FA giriş sırası ve tek-okul kuralı (§11.1 #2/#5)" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Denetim raporu `docs/audit/48-onboarding-mfa-yarisi.md`

**Files:**
- Create: `docs/audit/48-onboarding-mfa-yarisi.md`

- [ ] **Step 1: Raporu yaz** (bölümler: 1 Belirti · 2 Kanıt [DB simülasyonu aal1/aal2
  sayıları, 09-03 ve 08-27 log dizileri, 4 okul tablosu] · 3 Kök neden zinciri ·
  4 Yanlış hipotezler [MFA_CHALLENGE_VERIFIED ölü olay; SIGNED_IN her odakta;
  invalidate yetmez] · 5 Düzeltme katmanları (Task 1-5) · 6 Test kanıtı (vitest/
  pgTAP çıktı özetleri) · 7 Sevkiyat sonrası 🔒 kullanıcı adımları (veri
  temizliği SQL'i AYNEN, deneme uzatma, duman listesi) · 8 Kapsam dışı bulgular:
  (a) `e2e/temel-akis.spec.ts:62` "Panele Git" metni bayat (gerçek: "Genel
  Durum’a git"); (b) `routes/mfa-gate.tsx` yorumu "ağ çağrısı yapmaz" der ama
  auth-js 2.110.9 `getAuthenticatorAssuranceLevel` → `getUser` ağ turu atar;
  (c) `fetchMemberships` `order` yok — `memberships[0]` deterministik değil (tek
  okul kuralıyla konusuz).)

- [ ] **Step 2: Commit**

```bash
git add docs/audit/48-onboarding-mfa-yarisi.md
git commit -m "docs(onboarding): G48 — onboarding × MFA yarışı denetim raporu" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Bütün doğrulama (kanıt toplanır, TAHMİN EDİLMEZ)

- [ ] `cd apps/web && npm run build` → çıkış 0, entry chunk ≤ 260 KB (sayı rapora).
- [ ] `cd apps/web && npm run lint` → 0 hata.
- [ ] `cd apps/web && npm test` → tüm dosyalar PASS; toplam sayı rapora (taban ~5080).
- [ ] `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db` → tüm dosyalar PASS.
- [ ] `git status` temiz; `git log --oneline -7` yedi G48 commit'i.

---

## Sevkiyat sonrası (🔒 kullanıcı kararı / adımı — ajan prod'a yazmaz)

1. `dev`'e push + `dev → main` PR + Actions deploy (migration 20260905120000 +
   EF create-organization birlikte gider). Deploy bitene kadar canlıda 2FA'lı
   hesapla giriş YAPILMAMALI (her giriş bir okul daha üretir).
2. Veri temizliği — tek transaction, kullanıcı onayından sonra (K2/K3):

```sql
begin;
-- Ön sayım (beklenen: 6 / 0)
select count(*) from classes where organization_id = '1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff' and deleted_at is null;
select count(*) from classes where organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f';
-- 1) 6 sınıfı korunan okula taşı (location_id ELLE — BEFORE INSERT trigger'ı UPDATE'te çalışmaz)
update classes
   set organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f',
       location_id     = 'f5006544-377a-4746-a9d3-279006f075b1'
 where organization_id = '1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff' and deleted_at is null;   -- 6 satır
-- 2) Mükerrer 3 okulu iptal et (GERİ ALINABİLİR; RLS/kapılar görünmez kılar)
update organizations set status = 'cancelled'
 where id in ('1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff','56baa1b2-f67e-45c4-8b83-458317751a6f','6f90b403-fba1-4fd3-ae13-b7bd2afd0173'); -- 3 satır
-- 3) Adres tamamla (isteğe bağlı)
update organizations set address = 'Ulukent Mah. Kaptanı Derya Sok. No:80/1'
 where id = '1e88968d-b912-4aa4-9ce5-21d56949db5f';
-- 4) Deneme süresi (K3 — tarih kullanıcı kararı)
update subscriptions set current_period_end = '2026-10-05 23:59:59+03'
 where organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f' and status = 'trialing';
-- Son sayım (beklenen: 0 / 6)
select count(*) from classes where organization_id = '1f9ddd7e-7d7f-48fd-9481-6649c6fdc5ff';
select count(*) from classes where organization_id = '1e88968d-b912-4aa4-9ce5-21d56949db5f' and deleted_at is null;
commit;
```

3. Canlı duman (kullanıcı): 2FA'lı hesapla giriş → kod → Genel Durum açılır
   (kurulum sihirbazı GÖRÜNMEZ) → Sınıflar sekmesinde 6 sınıf (5/A–5/F) →
   adres çubuğuna `/onboarding` yazınca Genel Durum'a döner → çıkış/giriş
   tekrarında aynı sonuç.
