# G42 — Giriş & Auth Refactoring Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Bu projede CLAUDE.md Orkestrasyon bölümü geçerlidir: kodu Sonnet yazar, incelemeyi Opus yapar.

**Goal:** G42 denetiminin (docs/audit/42-giris-denetimi.md) K1-K5 kritik bulgularını ve onaylı ORTA bulgularını 5 fazda kapatmak — davranış, yönlendirme, erişilebilirlik, form konforu ve kalıcı bekçiler.

**Architecture:** Salt istemci katmanı (apps/web) + doküman güncellemeleri. Migration SIFIR, Edge Function SIFIR, DB davranışı DEĞİŞMEZ. Hata deneyimi toast'tan form-içi `role="alert"` bölgesine taşınır; deep-link `from` değeri tek yardımcıdan doğrulanır; `signOut` sonrası React Query önbelleği temizlenir; açık tema `natural-accent` token'ı AA'ya koyulaştırılır.

**Tech Stack:** React 19 + react-router 8 + TanStack Query v5 + react-hook-form/zod + Tailwind v4 token sistemi + vitest/@testing-library.

**Spec:** `docs/audit/42-giris-denetimi.md` (denetim raporu = spec) + bu başlıktaki 4 kullanıcı kararı.

## Kullanıcı kararları (2026-08-31, bağlayıcı)

- **K-G42-1:** Açık tema `--color-natural-accent` AA geçen tona KOYULAŞTIRILIR (öneri #047857; koyu tema #10B981 DOKUNULMAZ).
- **K-G42-2:** Register enumeration ("Bu e-posta ile bir hesap zaten var.") KALIR; bilinçli sapma olarak belgelenir + testle kilitlenir.
- **K-G42-3:** platform_admin bayraklı hesap (üyelikli olsa da) girişte **/admin'e otomatik** açılır; okul paneline menüden geçer.
- **K-G42-4:** Login sol panel rozeti: tarihli "canlı" metin yerine yıllık metin — `'2026–2027 kayıtları açık'`; nabız animasyonu kalkar (statik bilgi canlı gibi sunulmaz).

## Global Constraints

- Tüm iş `dev` dalında; her görev KENDİ commit'iyle kapanır; push YOK (aşama kapanışında toplu). Commit tipi yalnız `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer: `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- Arayüz metni JSX'e GÖMÜLMEZ — tümü `features/auth/messages.ts` (veya ilgili sözlük) üzerinden. Ham hex YASAK, `dark:` öneki YASAK, rastgele ölçü YASAK.
- npm komutları `apps/web` içinde koşar. Görev içinde hedefli test: `npx vitest run <dosya>`; her FAZ kapanışında tam süit: `npm run test`; plan sonunda `npm run test && npm run lint && npm run build`.
- Migration/damga kuralları KONUSUZ (bu planda migration yok).
- Mevcut test SİLİNMEZ/GEVŞETİLMEZ; davranış değişen testler güncellenir ve gerekçesi commit gövdesine yazılır.
- Görev kapsamı dışındaki dosyalara DOKUNULMAZ; ilgisiz hata görülürse rapor sonuna "Kapsam dışı bulgular" notu.

## Bilinçli kapsam DIŞI (bu planda YAPILMAZ)

- Parent `/` → `/portal/parent` hop'unun kaldırılması (tek `replace` yönlendirme, maliyet ~0; K-G42-3 mekanizması admin için gerekliydi çünkü hedef ayrı ağaç).
- `nav-aktiflik.ts` fail-open varsayılan, `RequireOrg` error dalı, `use-profile.ts:39` ham throw, ölü sözlük metinlerinin silinmesi (silme kullanıcı onayı ister) — KÜÇÜK, ayrı kart.
- KVKK/güven bloğu (aydınlatma bağlantıları + register onayı) — stratejik öneri 2, ayrı görev adayı (G43): hukuki metin bağlama kararları bu planın kapsamını aşar.
- axe/Playwright a11y otomasyonu, odak-halkası bekçisinin ham butonlara genişletilmesi, design-guard'a ham-buton/i18n kuralı — ayrı bekçi kartı.
- O9 (`/verify-email` çıkmazı): yerel `config.toml` davranışı; prod ayarı 🔒 kullanıcıda — kod değişikliği yok.

---

# FAZ 1 — Güvenlik/kritik (K1, K2, K3)

### Task 1: Auth hata sözlüğü genişletme (K2)

**Files:**
- Modify: `apps/web/src/features/auth/messages.ts` (AUTH_HATA_MESAJLARI: 214-229; mapAuthError: 231-236; AUTH_METIN.hata: 198-200)
- Test: `apps/web/tests/features/auth-messages.test.ts`

**Interfaces:**
- Consumes: `PASSWORD_MIN` (`packages/shared/src/auth.ts:4`), `isAuthApiError` (mevcut import).
- Produces: `AUTH_METIN.hata.baglanti: string` — sonraki görevler mapAuthError çıktısını olduğu gibi kullanır, imza DEĞİŞMEZ (`mapAuthError(error: unknown): string`).

- [ ] **Step 1: `isAuthRetryableFetchError` ihracını doğrula**

Çalıştır: `grep -rn "isAuthRetryableFetchError" node_modules/@supabase/supabase-js/dist/module/index.d.ts node_modules/@supabase/auth-js/dist/module/lib/errors.d.ts`
- İhracat supabase-js'te VARSA: `import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';`
- YOKSA messages.ts içine yerel guard yaz (auth-js kaynağındaki tanımın aynısı — `isAuthError && name === 'AuthRetryableFetchError'`):

```ts
function isAuthRetryableFetchError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && '__isAuthError' in error &&
    (error as { name?: string }).name === 'AuthRetryableFetchError'
  );
}
```

- [ ] **Step 2: Kırmızı testleri yaz** — `auth-messages.test.ts`'e ekle (mevcut `fakeAuthApiError` yardımcısı kullanılır):

```ts
// G42 Task 1 (K2) — giriş hız limiti / yasaklı hesap / kayıt-kapalı kodları
it.each([
  ['over_request_rate_limit', 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar dene.'],
  ['user_banned', 'Bu hesap askıya alınmış. Okul yöneticinle iletişime geç.'],
  ['signup_disabled', 'Yeni kayıt şu anda kapalı.'],
  ['email_address_invalid', 'Bu e-posta adresi kullanılamıyor. Adresi kontrol et.'],
  ['validation_failed', 'Girilen bilgiler doğrulanamadı. Alanları kontrol edip tekrar dene.'],
] as const)("'%s' için Türkçe mesaj döner (G42 K2)", (kod, beklenen) => {
  expect(mapAuthError(fakeAuthApiError(kod))).toBe(beklenen);
});

it('AuthRetryableFetchError (ağ hatası) bağlantı mesajına düşer', () => {
  expect(
    mapAuthError({ __isAuthError: true, name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 }),
  ).toBe(AUTH_METIN.hata.baglanti);
});

it('weak_password mesajı PASSWORD_MIN ile üretilir (literal 10 kalktı)', () => {
  expect(mapAuthError(fakeAuthApiError('weak_password'))).toBe(
    `Şifre yeterince güçlü değil (en az ${PASSWORD_MIN} karakter).`,
  );
});
```

Test dosyasının başına: `import { PASSWORD_MIN } from '@shared/auth';`

- [ ] **Step 3: Kırmızıyı doğrula** — `npx vitest run tests/features/auth-messages.test.ts` → yeni testler FAIL.

- [ ] **Step 4: Uygula** — messages.ts:

```ts
import { PASSWORD_MIN } from '@shared/auth';
// AUTH_METIN.hata bloğu:
hata: {
  genel: 'Bir şeyler ters gitti. Lütfen tekrar dene.',
  // G42 Task 1 (K2) — ağ/çevrimdışı ayrımı: AuthRetryableFetchError
  // isAuthApiError'ı GEÇMEZ, eskiden jenerik mesaja düşüyordu.
  baglanti: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.',
},
// AUTH_HATA_MESAJLARI'na eklenecek satırlar (G42 K2 — canlı gerekçe:
// config.toml sign_in_sign_ups=30/5dk IP-başına; tek NAT arkasındaki okul
// bu limite çarpar; MFA emsali features/mfa/messages.ts:46):
over_request_rate_limit: 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar dene.',
user_banned: 'Bu hesap askıya alınmış. Okul yöneticinle iletişime geç.',
signup_disabled: 'Yeni kayıt şu anda kapalı.',
email_address_invalid: 'Bu e-posta adresi kullanılamıyor. Adresi kontrol et.',
validation_failed: 'Girilen bilgiler doğrulanamadı. Alanları kontrol edip tekrar dene.',
// weak_password satırı ŞÖYLE değişir (Kü6 — tek kaynak PASSWORD_MIN):
weak_password: `Şifre yeterince güçlü değil (en az ${PASSWORD_MIN} karakter).`,
// mapAuthError:
export function mapAuthError(error: unknown): string {
  if (isAuthRetryableFetchError(error)) return AUTH_METIN.hata.baglanti;
  if (isAuthApiError(error) && error.code && AUTH_HATA_MESAJLARI[error.code]) {
    return AUTH_HATA_MESAJLARI[error.code];
  }
  return AUTH_METIN.hata.genel;
}
```

- [ ] **Step 5: Yeşili doğrula** — `npx vitest run tests/features/auth-messages.test.ts` → PASS (mevcut 6 mapAuthError vakası dahil).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/auth/messages.ts apps/web/tests/features/auth-messages.test.ts
git commit -m "fix(giris): G42 T1 — hız limiti/yasaklı hesap/ağ hatası Türkçe mesajları + weak_password tek kaynak"
```

---

### Task 2: signOut'ta React Query önbellek temizliği (K1)

**Files:**
- Modify: `apps/web/src/hooks/use-session.tsx:54-73`
- Test: Create `apps/web/tests/hooks/use-session-signout.test.tsx`

**Interfaces:**
- Consumes: `useQueryClient` (@tanstack/react-query). SessionProvider ZATEN QueryClientProvider'ın içinde mount edilir (`providers.tsx:152-161`) — sıralama değişmez.
- Produces: davranış — `SIGNED_OUT` olayında `queryClient.clear()`. TÜM çıkış yollarını tek noktadan kapsar (topbar `cikisYap`, invite `cikisVeGiris`, MFA kurtarma çıkışı) çünkü hepsi `supabase.auth.signOut()`'a iner ve bu olay yayınlanır.

- [ ] **Step 1: Yan etki taraması** — `grep -rn "<SessionProvider" apps/web/tests apps/web/src` — testlerde SessionProvider'ı QueryClientProvider'sız render eden dosya varsa o testlere sarmalayıcı eklenecek (bulguyu not et; beklenen: yalnız providers.tsx + yeni test).

- [ ] **Step 2: Kırmızı testi yaz** — `tests/hooks/use-session-signout.test.tsx`:

```tsx
// G42 Task 2 (K1) — çıkışta org-kapsamlı önbellek temizlenir: paylaşılan
// tablette hesap devri sırasında önceki kullanıcının verisi görünmesin.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const authCallbacks: Array<(event: string, session: unknown) => void> = [];
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn((cb: (e: string, s: unknown) => void) => {
        authCallbacks.push(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    },
  },
}));

import { SessionProvider } from '../../src/hooks/use-session';

function kur(queryClient: QueryClient) {
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <p>çocuk</p>
      </SessionProvider>
    </QueryClientProvider>,
  );
}

describe('SessionProvider — SIGNED_OUT önbellek temizliği (G42 K1)', () => {
  beforeEach(() => {
    authCallbacks.length = 0;
    vi.clearAllMocks();
  });

  it('SIGNED_OUT olayında org önbelleği temizlenir', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['org', 'org-1', 'children'], [{ id: 'cocuk-1' }]);
    kur(queryClient);
    await waitFor(() => expect(authCallbacks.length).toBeGreaterThan(0));
    authCallbacks.forEach((cb) => cb('SIGNED_OUT', null));
    await waitFor(() =>
      expect(queryClient.getQueryData(['org', 'org-1', 'children'])).toBeUndefined(),
    );
  });

  it('SIGNED_IN olayında önbellek TEMİZLENMEZ', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['org', 'org-1', 'children'], [{ id: 'cocuk-1' }]);
    kur(queryClient);
    await waitFor(() => expect(authCallbacks.length).toBeGreaterThan(0));
    authCallbacks.forEach((cb) => cb('SIGNED_IN', { user: { id: 'u2' } }));
    expect(queryClient.getQueryData(['org', 'org-1', 'children'])).toEqual([{ id: 'cocuk-1' }]);
  });
});
```

- [ ] **Step 3: Kırmızıyı doğrula** — `npx vitest run tests/hooks/use-session-signout.test.tsx` → ilk test FAIL.

- [ ] **Step 4: Uygula** — use-session.tsx:

```tsx
import { useQueryClient } from '@tanstack/react-query';
// SessionProvider gövdesinde:
const queryClient = useQueryClient();
// useEffect içindeki abonelik (G42 K1 yorumuyla):
const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
  // G42 Task 2 (K1) — çıkışta TÜM React Query önbelleği düşer: ['org', ...]
  // anahtarları kullanıcı-bağımsızdır; aynı sekmede hesap devri (paylaşılan
  // tablet) önceki oturumun verisini stale-while-revalidate ile gösterirdi.
  if (event === 'SIGNED_OUT') queryClient.clear();
  setValue({ status: session ? 'authenticated' : 'anonymous', session });
});
// useEffect bağımlılığı: [queryClient]
```

- [ ] **Step 5: Yeşili + regresyonu doğrula** — `npx vitest run tests/hooks/use-session-signout.test.tsx tests/routes/guards.test.tsx` → PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/hooks/use-session.tsx apps/web/tests/hooks/use-session-signout.test.tsx
git commit -m "fix(giris): G42 T2 — SIGNED_OUT olayında React Query önbelleği temizlenir (paylaşılan tablet sızıntısı)"
```

---

### Task 3: Form içi kalıcı sunucu-hata bölgesi (K3)

**Files:**
- Create: `apps/web/src/features/auth/components/form-hata.tsx`
- Modify: `apps/web/src/routes/auth/login.tsx:94-102`, `register.tsx:41-63`, `forgot-password.tsx:36-53`, `reset-password.tsx:180-188`, `invite.tsx` (onSubmit + `kabulEt` catch dalları)
- Test: `apps/web/tests/routes/login.test.tsx` (+ register/password-reset test dosyalarına birer assert)

**Interfaces:**
- Consumes: `mapAuthError` / `mapInviteError` (Task 1 imzaları değişmedi).
- Produces: `FormHata({ mesaj }: { mesaj: string | null }): JSX.Element | null` — `role="alert"` paragraf; `mesaj === null` iken hiçbir şey render etmez.

Karar (spec §3.1): sunucu hataları toast YERİNE form içinde kalıcı gösterilir (mobilde kaybolan toast K3). `toast.success` çağrıları (reset başarı, invite kabul) DEĞİŞMEZ; verify-email ve dogrulama bu görevin dışında (dogrulama → Task 14).

- [ ] **Step 1: Kırmızı test** — login.test.tsx'teki mevcut "signIn invalid_credentials ... toast" testini şu asserte GÜÇLENDİR (ad da güncellenir):

```tsx
it('signIn reddederse hata FORM İÇİNDE kalıcı role=alert bölgesinde görünür (G42 K3)', async () => {
  mockedSignIn.mockRejectedValue(fakeAuthApiError('invalid_credentials'));
  const user = userEvent.setup();
  renderLogin();
  await rolSec(user);
  await doldurVeGonder(user);
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('E-posta veya şifre hatalı.');
  expect(sessionStorage.getItem('anaokulu.giris-rol-kontrol')).toBeNull();
});
```

- [ ] **Step 2: Kırmızıyı doğrula** — `npx vitest run tests/routes/login.test.tsx` → FAIL (`role="alert"` yok).

- [ ] **Step 3: Bileşeni yaz** — `features/auth/components/form-hata.tsx`:

```tsx
// G42 Task 3 (K3) — sunucu hatası form içinde KALICI gösterilir; toast
// (sağ üst, kendiliğinden kaybolur) mobilde kaçırılıyordu. §10.3 REVİZYON
// B2'nin dar-alan hata kalıbı (role="alert" + text-semantic-danger) —
// emsal: features/staff-members/components/bugun-izinli-karti.tsx.
export function FormHata({ mesaj }: { mesaj: string | null }) {
  if (!mesaj) return null;
  return (
    <p
      role="alert"
      className="rounded-lg border border-semantic-danger/40 bg-natural-surface-raised px-3 py-2 text-body text-semantic-danger"
    >
      {mesaj}
    </p>
  );
}
```

- [ ] **Step 4: Beş ekrana uygula** — kalıp (login örneği; register/forgot/reset aynısı, invite `mapInviteError` ile):

```tsx
const [sunucuHata, setSunucuHata] = useState<string | null>(null);
const onSubmit = form.handleSubmit(async (values) => {
  setSunucuHata(null);
  try {
    /* mevcut gövde AYNEN */
  } catch (error) {
    setSunucuHata(mapAuthError(error)); // toast.error SATIRI KALKAR
    /* mevcut captcha reset bloğu AYNEN kalır */
  }
});
// JSX — submit Button'ın HEMEN ÜSTÜNE:
<FormHata mesaj={sunucuHata} />
```

invite.tsx'te `kabulEt` catch'i de `setSunucuHata(mapInviteError(error))` olur ve `FormHata` hem form dalında hem oturumlu-kabul dalında butonun üstünde render edilir; `kullanici_zaten_var` özel dalı (existingAccount) AYNEN kalır. `cikisVeGiris` catch'i toast'ta kalabilir (navigasyon dalı, form yok).

- [ ] **Step 5: Diğer test dosyalarını hizala** — `npx vitest run tests/routes/` koş; toast metnini `findByText` ile arayan mevcut testler inline bölgeyle de YEŞİL kalır (metin DOM'da). Register + forgot testlerine birer `findByRole('alert')` asserti ekle (login'dekiyle aynı kalıp, kendi hata kodlarıyla).

- [ ] **Step 6: Yeşili doğrula** — `npx vitest run tests/routes/ tests/features/auth-messages.test.ts` → PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/features/auth/components/form-hata.tsx apps/web/src/routes/auth/ apps/web/tests/routes/
git commit -m "feat(giris): G42 T3 — sunucu hataları form içi kalıcı role=alert bölgesinde (toast yerine, 5 auth ekranı)"
```

**FAZ 1 kapanışı:** `npm run test` tam süit → PASS; sonucu rapora not et.

---

# FAZ 2 — Yönlendirme sertleştirme (O10, O11, O12, K-G42-3)

### Task 4: `from` yardımcısı — allowlist + query/hash koruması (O11+O12)

**Files:**
- Create: `apps/web/src/routes/yonlendirme.ts`
- Modify: `apps/web/src/routes/guards.tsx:39`, `apps/web/src/routes/mfa-gate.tsx:309`, `apps/web/src/routes/auth/login.tsx:92-93`, `apps/web/src/routes/auth/dogrulama.tsx` (`from` tanımı, ~satır 41)
- Test: Create `apps/web/tests/routes/yonlendirme.test.ts`; Modify `tests/routes/login.test.tsx`

**Interfaces:**
- Produces:
  - `guvenliFrom(deger: unknown): string | null` — yalnız `/` ile başlayan, `//` ile BAŞLAMAYAN string'i geçirir; aksi null.
  - `tamYol(location: { pathname: string; search: string; hash: string }): string` — `pathname+search+hash`.
- Sonraki görevler (Task 5, 6) bu iki fonksiyonu bu imzalarla kullanır.

- [ ] **Step 1: Kırmızı birim testleri** — `tests/routes/yonlendirme.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { guvenliFrom, tamYol } from '../../src/routes/yonlendirme';

describe('guvenliFrom (G42 O12 — açık yönlendirme allowlist)', () => {
  it.each(['/transport?sekme=soforler', '/', '/invite/abc', '/fees#ozet'])(
    'uygulama içi yol geçer: %s',
    (yol) => expect(guvenliFrom(yol)).toBe(yol),
  );
  it.each(['//kotu.example', 'https://kotu.example', 'javascript:alert(1)', '', 42, null, undefined, { from: '/x' }])(
    'reddedilir: %s',
    (deger) => expect(guvenliFrom(deger)).toBeNull(),
  );
});

describe('tamYol (G42 O11 — query/hash korunur)', () => {
  it('pathname+search+hash birleştirir', () => {
    expect(tamYol({ pathname: '/transport', search: '?sekme=soforler', hash: '#ust' })).toBe(
      '/transport?sekme=soforler#ust',
    );
  });
});
```

- [ ] **Step 2: Kırmızıyı doğrula** — `npx vitest run tests/routes/yonlendirme.test.ts` → FAIL (modül yok).

- [ ] **Step 3: Uygula** — `src/routes/yonlendirme.ts`:

```ts
// routes/yonlendirme.ts — G42 Task 4 (O11+O12). Deep-link `from` değerinin
// TEK üretim/tüketim sözleşmesi. `//host` biçimi protocol-relative URL'dir
// (tarayıcı harici sayılabilir) — reddedilir; yalnız uygulama-içi mutlak
// yol geçer. react-router `replace` yolunda cross-origin yedeği olmadığından
// (history.js:315-327) doğrulamasız değer çökme yüzeyiydi.
export function guvenliFrom(deger: unknown): string | null {
  if (typeof deger !== 'string' || deger.length === 0) return null;
  if (!deger.startsWith('/') || deger.startsWith('//')) return null;
  return deger;
}

export function tamYol(location: { pathname: string; search: string; hash: string }): string {
  return `${location.pathname}${location.search}${location.hash}`;
}
```

Tüketiciler:
- `guards.tsx:39` → `state={{ from: tamYol(location) }}`
- `mfa-gate.tsx:309` → `state={{ from: tamYol(location) }}`
- `login.tsx:92-93` → `const from = guvenliFrom((location.state as { from?: string } | null)?.from); navigate(from ?? '/', { replace: true });`
- `dogrulama.tsx` `from` tanımı → `const from = guvenliFrom((location.state as { from?: string } | null)?.from);` (satır ~41; `kodGonder` içindeki `navigate(from ?? '/')` aynı kalır)

- [ ] **Step 4: Davranış testleri** — login.test.tsx'e iki test (kendi router'larıyla):

```tsx
it('state.from varsa giriş sonrası HEDEF sayfaya döner — query korunur (G42 O11)', async () => {
  mockedSignIn.mockResolvedValue(undefined);
  const router = createMemoryRouter(
    [
      {
        element: <AuthSplitLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/transport', element: <p>transport sayfası</p> },
        ],
      },
    ],
    { initialEntries: [{ pathname: '/login', state: { from: '/transport?sekme=soforler' } }] },
  );
  render(<RouterProvider router={router} />);
  const user = userEvent.setup();
  await doldurVeGonder(user);
  await screen.findByText('transport sayfası');
  expect(router.state.location.search).toBe('?sekme=soforler');
});

it('kötücül from (//host) yok sayılır, / paneline gidilir (G42 O12)', async () => {
  mockedSignIn.mockResolvedValue(undefined);
  const router = createMemoryRouter(
    [
      {
        element: <AuthSplitLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/', element: <p>panel</p> },
        ],
      },
    ],
    { initialEntries: [{ pathname: '/login', state: { from: '//kotu.example' } }] },
  );
  render(<RouterProvider router={router} />);
  const user = userEvent.setup();
  await doldurVeGonder(user);
  await screen.findByText('panel');
});
```

- [ ] **Step 5: Yeşili doğrula** — `npx vitest run tests/routes/yonlendirme.test.ts tests/routes/login.test.tsx tests/routes/guards.test.tsx tests/routes/dogrulama.test.tsx` → PASS (dogrulama.test:118 "state.from'a döner" REGRESYONSUZ).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/yonlendirme.ts apps/web/src/routes/guards.tsx apps/web/src/routes/mfa-gate.tsx apps/web/src/routes/auth/login.tsx apps/web/src/routes/auth/dogrulama.tsx apps/web/tests/routes/
git commit -m "fix(giris): G42 T4 — deep-link from: allowlist doğrulaması + query/hash korunması (tek yardımcı)"
```

---

### Task 5: RedirectIfAuth `from` tüketimi (O10)

**Files:**
- Modify: `apps/web/src/routes/guards.tsx:44-49`
- Test: `apps/web/tests/routes/guards.test.tsx`

**Interfaces:**
- Consumes: `guvenliFrom` (Task 4).

- [ ] **Step 1: Kırmızı test** — guards.test.tsx `renderTree` router'ına `{ path: '/invite/abc', element: <p>davet sayfası</p> }` satırı ekle; test:

```tsx
it('RedirectIfAuth: oturumluysa state.from hedefine döner — davet bağlamı kaybolmaz (G42 O10)', () => {
  mockedSession.mockReturnValue(session('authenticated'));
  const router = createMemoryRouter(
    [
      { element: <RedirectIfAuth />, children: [{ path: '/login', element: <p>login sayfası</p> }] },
      { path: '/', element: <p>panel</p> },
      { path: '/invite/abc', element: <p>davet sayfası</p> },
    ],
    { initialEntries: [{ pathname: '/login', state: { from: '/invite/abc' } }] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  expect(screen.getByText('davet sayfası')).toBeInTheDocument();
});
```

- [ ] **Step 2: Kırmızıyı doğrula** — FAIL ("panel" render olur).

- [ ] **Step 3: Uygula** — guards.tsx:

```tsx
export function RedirectIfAuth() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <FullPageLoading />;
  if (status === 'authenticated') {
    // G42 Task 5 (O10) — oturumlu kullanıcı /login'e state.from ile gelirse
    // (ör. invite.tsx "Giriş yap" bağlantısı) bağlam korunur.
    const from = guvenliFrom((location.state as { from?: string } | null)?.from);
    return <Navigate to={from ?? '/'} replace />;
  }
  return <Outlet />;
}
```

- [ ] **Step 4: Yeşil** — `npx vitest run tests/routes/guards.test.tsx` → PASS (mevcut "oturumlu / yönlendirir" testi from'suz senaryoda yeşil kalır).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/routes/guards.tsx apps/web/tests/routes/guards.test.tsx
git commit -m "fix(giris): G42 T5 — RedirectIfAuth state.from'u tüketir (davet deep-link kaybı kapandı)"
```

---

### Task 6: platform_admin girişte /admin'e otomatik (K-G42-3)

**Files:**
- Create: `apps/web/src/features/auth/use-giris-admin-yonlendirme.ts`
- Modify: `apps/web/src/routes/auth/login.tsx` (başarı dalı), `apps/web/src/routes/guards.tsx` (RequireOrg)
- Test: Create `apps/web/tests/routes/require-org-admin-yonlendirme.test.tsx`

**Interfaces:**
- Consumes: `usePlatformAdminSelf(userId: string | null)` (`hooks/use-platform-admin-self.ts:28`), `guvenliFrom` (Task 4).
- Produces:
  - `isaretleAdminYonlendirme(): void` — sessionStorage'a tek-seferlik işaret.
  - `useGirisAdminYonlendirme(userId: string | null): boolean` — işaret VARDIYSA tüketir; bayrak sorgusu TRUE dönerse true.

Tasarım notları (bağlayıcı): işaret YALNIZ deep-link'siz (`from === null`) başarılı girişte bırakılır — derin bağlantı önceliklidir. Bayrak sorgusu YALNIZ işaret tüketilmişken atılır (`userId: null` → enabled false, normal navigasyonlarda SIFIR ek istek; yalnız her girişte +1 küçük profiles SELECT'i). Yönlendirme render'ı BLOKLAMAZ: bayrak false kullanıcıda hiçbir bekleme yoktur; bayraklı hesapta okul paneli bir an görünüp /admin'e geçebilir (kabul edilen maliyet — tek hesap: ürün sahibi). Üyeliksiz platform admin yolu (guards.tsx:95) DEĞİŞMEZ.

- [ ] **Step 1: Kırmızı testler** — `tests/routes/require-org-admin-yonlendirme.test.tsx` (kendi mock seti; guards.test'in altyapısına DOKUNMA):

```tsx
// G42 Task 6 (K-G42-3, kullanıcı kararı 2026-08-31) — platform_admin
// bayraklı ÜYELİKLİ hesap girişte /admin'e açılır; işaret tek seferliktir.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

vi.mock('../../src/hooks/use-session');
vi.mock('../../src/hooks/use-organization');
vi.mock('../../src/hooks/use-platform-admin-self');
vi.mock('../../src/features/auth/use-giris-rol-kontrolu', () => ({
  useGirisRolKontrolu: () => {},
}));

import { RequireOrg } from '../../src/routes/guards';
import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import { usePlatformAdminSelf } from '../../src/hooks/use-platform-admin-self';

const mockedSession = vi.mocked(useSession);
const mockedOrg = vi.mocked(useOrganization);
const mockedAdminSelf = vi.mocked(usePlatformAdminSelf);

const UYELIK = {
  organizationId: 'org-1',
  role: 'owner' as const,
  organization: { id: 'org-1', name: 'Okul', logoUrl: null },
};

function kur() {
  const router = createMemoryRouter(
    [
      { element: <RequireOrg />, children: [{ path: '/korunan', element: <p>korunan içerik</p> }] },
      { path: '/admin', element: <p>platform admin paneli</p> },
      { path: '/no-organization', element: <p>okul yok</p> },
    ],
    { initialEntries: ['/korunan'] },
  );
  return render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mockedSession.mockReturnValue({
    status: 'authenticated',
    session: { user: { id: 'u1' } } as never,
  });
  mockedOrg.mockReturnValue({
    status: 'ready',
    memberships: [UYELIK],
    organization: UYELIK,
  } as never);
});

it('işaret + bayrak TRUE → /admin (işaret tüketilir)', async () => {
  sessionStorage.setItem('anaokulu.giris-admin-yonlendirme', '1');
  mockedAdminSelf.mockReturnValue({ isPlatformAdmin: true, isPending: false, isError: false });
  kur();
  await screen.findByText('platform admin paneli');
  expect(sessionStorage.getItem('anaokulu.giris-admin-yonlendirme')).toBeNull();
  expect(mockedAdminSelf).toHaveBeenCalledWith('u1');
});

it('işaret + bayrak FALSE → okul içeriği (bekleme yok)', () => {
  sessionStorage.setItem('anaokulu.giris-admin-yonlendirme', '1');
  mockedAdminSelf.mockReturnValue({ isPlatformAdmin: false, isPending: false, isError: false });
  kur();
  expect(screen.getByText('korunan içerik')).toBeInTheDocument();
});

it('işaret YOKSA bayrak sorgusu devre dışı (userId null geçilir)', () => {
  mockedAdminSelf.mockReturnValue({ isPlatformAdmin: undefined, isPending: true, isError: false });
  kur();
  expect(screen.getByText('korunan içerik')).toBeInTheDocument();
  await waitFor(() => expect(mockedAdminSelf).toHaveBeenCalledWith(null));
});
```

Not: üçüncü testte `RequireOrg` üyelikli dalda `usePlatformAdminSelf`'i iki kez çağırır (mevcut `bosMu` dalı `null` ile + yeni hook `null` ile) — assert `toHaveBeenCalledWith(null)` her ikisini de kapsar; `isPending: true` üyelikli dalda yönlendirme kararını ETKİLEMEMELİ (test bunu kanıtlar).

- [ ] **Step 2: Kırmızıyı doğrula** — FAIL (hook yok / yönlendirme yok).

- [ ] **Step 3: Hook'u yaz** — `features/auth/use-giris-admin-yonlendirme.ts`:

```ts
// G42 Task 6 (K-G42-3, kullanıcı kararı 2026-08-31) — platform_admin bayraklı
// hesap GİRİŞTE /admin'e açılır; okul paneline menüden geçer. Mekanizma
// giris-rolleri.ts'teki tek-seferlik sessionStorage kalıbının aynısı.
// Maliyet sözleşmesi: işaret yalnız login başarısında (deep-link yoksa)
// bırakılır → bayrak sorgusu yalnız o navigasyonda atılır; yönlendirme
// render'ı BLOKLAMAZ (bayrak geç gelirse kısa okul-paneli flaşı — yalnız
// bayraklı hesapta, kabul edilmiş maliyet).
import { useState } from 'react';
import { usePlatformAdminSelf } from '../../hooks/use-platform-admin-self';

const ANAHTAR = 'anaokulu.giris-admin-yonlendirme';

export function isaretleAdminYonlendirme(): void {
  try {
    sessionStorage.setItem(ANAHTAR, '1');
  } catch {
    // Yazılamazsa yalnız otomatik /admin açılışı kaybolur (kozmetik).
  }
}

export function useGirisAdminYonlendirme(userId: string | null): boolean {
  const [isaretli] = useState<boolean>(() => {
    try {
      const var_ = sessionStorage.getItem(ANAHTAR) !== null;
      if (var_) sessionStorage.removeItem(ANAHTAR);
      return var_;
    } catch {
      return false;
    }
  });
  const { isPlatformAdmin } = usePlatformAdminSelf(isaretli ? userId : null);
  return isaretli && isPlatformAdmin === true;
}
```

- [ ] **Step 4: Tüketicileri bağla**

`guards.tsx` RequireOrg — hook'lar bloğuna (mevcut `useGirisRolKontrolu()` çağrısının altına) ekle; `bosMu` dalından SONRA, `return <Outlet />`'ten önce yönlendirme:

```tsx
const adminYonlendir = useGirisAdminYonlendirme(userId ?? null);
// ... mevcut loading / bosMu dalları AYNEN ...
if (adminYonlendir) return <Navigate to="/admin" replace />;
return <Outlet />;
```

`login.tsx` onSubmit başarı dalı (Task 4'ün `from` tanımından sonra):

```tsx
if (!from) isaretleAdminYonlendirme();
navigate(from ?? '/', { replace: true });
```

- [ ] **Step 5: Yeşil + regresyon** — `npx vitest run tests/routes/require-org-admin-yonlendirme.test.tsx tests/routes/guards.test.tsx tests/routes/login.test.tsx` → PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/auth/use-giris-admin-yonlendirme.ts apps/web/src/routes/guards.tsx apps/web/src/routes/auth/login.tsx apps/web/tests/routes/require-org-admin-yonlendirme.test.tsx
git commit -m "feat(giris): G42 T6 — platform_admin girişte /admin'e otomatik açılır (K-G42-3, tek-seferlik işaret)"
```

**FAZ 2 kapanışı:** `npm run test` tam süit → PASS.

---

# FAZ 3 — A11y + mobil görünürlük (O1, O2, O6, K-G42-1, K4, K-G42-4)

### Task 7: AuthSplitLayout `<main>` landmark'ı (O1)

**Files:**
- Modify: `apps/web/src/components/layout/auth-split-layout.tsx:14-21`
- Test: Create `apps/web/tests/ui/auth-split-layout.test.tsx`

- [ ] **Step 1: Kırmızı test** — `tests/ui/auth-split-layout.test.tsx` (emsal: `tests/ui/auth-layout.test.tsx`):

```tsx
// G42 Task 7 (O1) — /login uygulamanın <main> taşımayan TEK public
// kabuğuydu; ekran okuyucu "ana içeriğe atla" yapamıyordu.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AuthSplitLayout } from '../../src/components/layout/auth-split-layout';

describe('AuthSplitLayout', () => {
  it('main landmark taşır ve çocuğu içinde render eder', () => {
    const router = createMemoryRouter(
      [{ element: <AuthSplitLayout />, children: [{ path: '/', element: <p>çocuk içerik</p> }] }],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);
    const main = screen.getByRole('main');
    expect(main).toBeInTheDocument();
    expect(main).toHaveTextContent('çocuk içerik');
  });
});
```

- [ ] **Step 2: Kırmızıyı doğrula** — FAIL.

- [ ] **Step 3: Uygula**:

```tsx
export function AuthSplitLayout() {
  return (
    <div className="bg-natural-surface">
      {/* G42 Task 7 (O1) — auth-layout.tsx:32 ile AYNI landmark sözleşmesi;
          min-h-dvh main'e taşındı, login.tsx'in kendi grid'i (min-h-dvh)
          bundan bağımsız çalışmaya devam eder. */}
      <main className="min-h-dvh">
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
```

- [ ] **Step 4: Yeşil** — `npx vitest run tests/ui/auth-split-layout.test.tsx tests/routes/login.test.tsx` → PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/layout/auth-split-layout.tsx apps/web/tests/ui/auth-split-layout.test.tsx
git commit -m "fix(giris): G42 T7 — /login kabuğuna main landmark (tek landmark'sız public ekran kapandı)"
```

---

### Task 8: "Beni hatırla" açık `id`/`htmlFor` bağlaması (O2)

Bulgu düzeltmesi (plan yazarı doğrulaması): `<button>` HTML'de LABELABLE bir elemandır — sarmalayan `<label>` geçersiz DEĞİL; bu görev davranış düzeltmesi değil, repo kalıbıyla (sihirbaz-adimlari.tsx:527-530) TUTARLILIK + accname sağlamlaştırmasıdır.

**Files:**
- Modify: `apps/web/src/routes/auth/login.tsx:224-231`
- Test: `apps/web/tests/routes/login.test.tsx`

- [ ] **Step 1: Kırmızı test** — login.test.tsx'e:

```tsx
it('"Beni hatırla" etiketine tıklamak checkbox\'ı değiştirir (id/htmlFor bağlaması, G42 O2)', async () => {
  const user = userEvent.setup();
  renderLogin();
  await user.click(screen.getByText('Beni hatırla'));
  expect(screen.getByRole('checkbox', { name: 'Beni hatırla' })).toBeChecked();
});
```

- [ ] **Step 2: Uygula**:

```tsx
<div className="flex min-h-touch items-center gap-2">
  <Checkbox
    id="beni-hatirla"
    checked={beniHatirla}
    onCheckedChange={(v) => setBeniHatirla(v === true)}
  />
  <label htmlFor="beni-hatirla" className="text-body text-natural-text-secondary">
    {AUTH_METIN.login.beniHatirla}
  </label>
</div>
```

- [ ] **Step 3: Yeşil** — `npx vitest run tests/routes/login.test.tsx` → PASS ("Beni hatırla" describe'ındaki 3 mevcut test dahil).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/auth/login.tsx apps/web/tests/routes/login.test.tsx
git commit -m "fix(giris): G42 T8 — Beni hatırla checkbox'ı açık id/htmlFor ile bağlandı (repo kalıbı)"
```

---

### Task 9: aria-live + captcha bekleme açıklaması (O6, Kü7)

**Files:**
- Modify: `apps/web/src/features/auth/messages.ts` (login/register/forgot gruplarına birer anahtar), `login.tsx:265-269`, `register.tsx:136-140`, `forgot-password.tsx` (captcha mesaj bloğu), `apps/web/src/components/ui/form-field.tsx:78-82`
- Test: `apps/web/tests/routes/login-turnstile.test.tsx`

- [ ] **Step 1: Kırmızı test** — login-turnstile.test.tsx'in env-VAR describe'ına:

```tsx
it('token gelmeden butonun neden kilitli olduğu açıklanır (G42 O6)', async () => {
  renderLogin(); // dosyadaki env-stub'lu mevcut kurulum yardımcısı
  expect(
    await screen.findByText('Güvenlik doğrulaması tamamlandığında düğme aktifleşir.'),
  ).toBeInTheDocument();
});
```

- [ ] **Step 2: Uygula**
- Üç sözlük grubuna aynı anahtar (grup-yerel kopya — repo kalıbı): `dogrulamaBekleniyor: 'Güvenlik doğrulaması tamamlandığında düğme aktifleşir.',`
- Üç ekranda captcha bloğunun mesaj zinciri şu hale gelir:

```tsx
{captchaYuklenemedi ? (
  <p role="alert" className="text-caption text-semantic-danger">{AUTH_METIN.login.dogrulamaYuklenemedi}</p>
) : captchaHata ? (
  <p role="alert" className="text-caption text-semantic-danger">{AUTH_METIN.login.dogrulamaBasarisiz}</p>
) : !captchaToken ? (
  <p aria-live="polite" className="text-caption text-natural-text-muted">{AUTH_METIN.login.dogrulamaBekleniyor}</p>
) : null}
```

(register/forgot kendi sözlük gruplarıyla birebir aynı.)
- `form-field.tsx` hata paragrafı (Kü7 — §10.3 B2 kalıbı, uygulama-geneli olumlu etki):

```tsx
{fieldState.error ? (
  <p id={errorId} role="alert" className="text-caption text-semantic-danger">
    {fieldState.error.message}
  </p>
) : null}
```

- [ ] **Step 3: Yeşil + geniş regresyon** — `npx vitest run tests/routes/login-turnstile.test.tsx tests/routes/register-turnstile.test.tsx tests/routes/forgot-password-turnstile.test.tsx tests/routes/login.test.tsx` → PASS; `role="alert"`'in form-field'a eklenmesi findByRole('alert') kullanan Task 3 testleriyle ÇAKIŞABİLİR (alan hatası + sunucu hatası aynı anda) — Task 3 assert'leri `findByRole('alert')` yerine metin-hedefli kaldıysa sorun yok; çakışma çıkarsa Task 3 testinde `screen.findAllByRole('alert')` kullan.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/auth/messages.ts apps/web/src/routes/auth/ apps/web/src/components/ui/form-field.tsx apps/web/tests/routes/
git commit -m "fix(giris): G42 T9 — captcha bekleme açıklaması + hata mesajlarına role=alert/aria-live"
```

---

### Task 10: `natural-accent` açık tema AA koyulaştırması + kontrast kapısı (K-G42-1, O18)

**Files:**
- Modify: `apps/web/src/styles/app.css:53` (`#059669` → `#047857`), `:174` (`rgb(5 150 105 / 0.10)` → `rgb(4 120 87 / 0.10)`)
- Test: `apps/web/tests/kontrast.test.ts` (yeni describe)
- Koyu tema satırları (`:603`, `:657`) DOKUNULMAZ.

- [ ] **Step 1: Oran hesabı (kanıt)** — çalıştır ve çıktıyı commit gövdesine yaz:

```bash
node -e "const L=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]};const r=(a,b)=>{const x=L(a),y=L(b);return((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)).toFixed(2)};console.log('surface:',r('#047857','#F4FAF6'),'raised:',r('#047857','#FFFFFF'))"
```

Beklenen: her ikisi ≥ 4.5 (yaklaşık 5.2 / 5.5). Değilse daha koyu ton dene (#065F46) ve yeniden ölç.

- [ ] **Step 2: Kırmızı testler** — kontrast.test.ts'e (dosyadaki `kontrastOrani`/`tokenHex`/`temaBlogu`/`koyuBlok` yardımcıları AYNEN kullanılır):

```ts
// G42 Task 10 (K-G42-1/O18) — natural-accent METİN olarak da kullanılır
// (auth ikincil bağlantıları); bu kapı yoktu, 3.56:1 fark edilmemişti.
describe('G42 — natural-accent metin kontrast kapısı', () => {
  it.each([
    ['natural-surface'],
    ['natural-surface-raised'],
  ] as const)('açık: natural-accent / %s ≥ 4.5:1', (zemin) => {
    expect(
      kontrastOrani(tokenHex(temaBlogu, 'natural-accent'), tokenHex(temaBlogu, zemin)),
    ).toBeGreaterThanOrEqual(4.5);
  });
  it.each([
    ['natural-surface'],
    ['natural-surface-raised'],
  ] as const)('koyu: natural-accent / %s ≥ 4.5:1', (zemin) => {
    expect(
      kontrastOrani(tokenHex(koyuBlok, 'natural-accent'), tokenHex(koyuBlok, zemin)),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
```

- [ ] **Step 3: Kırmızıyı doğrula** — `npx vitest run tests/kontrast.test.ts` → açık tema vakaları FAIL (mevcut #059669 ile 3.56/3.77).

- [ ] **Step 4: Token'ı değiştir** — app.css:53 yorumuyla birlikte:

```css
/* G42 (K-G42-1, kullanıcı kararı 2026-08-31) — eski #059669 açık temada
   metin olarak AA-altıydı (surface 3.56:1). #047857 (aynı zümrüt ailesi)
   surface 5.2:1 / raised 5.5:1; koyu tema (#10B981) DEĞİŞMEDİ.
   Yan kazanç: bg-natural-accent + beyaz etiket (öğretmen rol-dolgusu) da
   AA'ya çıktı. Kapı: tests/kontrast.test.ts "G42 — natural-accent". */
--color-natural-accent: #047857;
/* :174 */
--color-natural-accent-bg: rgb(4 120 87 / 0.10);
```

- [ ] **Step 5: Pin taraması** — `grep -rn "059669" apps/web/src apps/web/tests` — token testi ya da başka dosya eski hex'i PINLIYORSA güncelle (beklenen: yalnız app.css'teki `::selection` yorum satırı — yorum güncellenir, davranış `color-mix(var(...))` üzerinden otomatik izler).

- [ ] **Step 6: Yeşil + tam süit** — `npx vitest run tests/kontrast.test.ts tests/tokens.test.ts` → PASS; ardından `npm run test`.

- [ ] **Step 7: Commit** (gövdeye Step 1 ölçümleri yazılır)

```bash
git add apps/web/src/styles/app.css apps/web/tests/kontrast.test.ts
git commit -m "fix(tasarim): G42 T10 — açık tema natural-accent #047857 (AA) + kontrast bekçisi"
```

🔒 Kullanıcı notu: token değişimi repo genelini boyar (72 text- / 41 bg- / 45 outline- kullanım) — iki temada hızlı görsel tur önerilir (login, dashboard, /dev/showcase).

---

### Task 11: Mobil ön-kayıt bağlantısı + rozet metni (K4, K-G42-4, O17)

**Files:**
- Modify: `apps/web/src/features/auth/messages.ts:88-89`, `apps/web/src/routes/auth/login.tsx` (form sütunu + MarkaPaneli rozeti :344-347)
- Test: `apps/web/tests/routes/login.test.tsx`

- [ ] **Step 1: Kırmızı test**:

```tsx
it('ön-kayıt bağlantısı hem panelde hem form sütununda bulunur — mobil yol (G42 K4)', () => {
  renderLogin();
  const linkler = screen.getAllByRole('link', {
    name: 'Henüz kayıtlı öğrenciniz yok mu? Ön kayıt başvurunuzu buradan yapabilirsiniz.',
  });
  expect(linkler).toHaveLength(2);
  for (const link of linkler) expect(link).toHaveAttribute('href', '/on-kayit');
});
```

- [ ] **Step 2: Uygula**
- messages.ts:89 (K-G42-4; yorum güncellenir — "canlı" iddiası ve elle tarih kalktı, yılda bir güncellenir):

```ts
canliCip: '2026–2027 kayıtları açık',
```

- login.tsx MarkaPaneli rozeti: `animate-nabiz` sınıfı KALKAR (statik bilgi canlı gibi sunulmaz; nokta kalır):

```tsx
<span aria-hidden className="size-2 rounded-full bg-natural-sage-light" />
```

- login.tsx form sütunu — `kayitYonlendirme` paragrafının ÜSTÜNE (veli birincil kitle), yalnız panelin gizli olduğu genişlikte:

```tsx
{/* G42 Task 11 (K4) — /on-kayit'a giden TEK bağlantı lg-only paneldeydi;
    mobil veli başvuru yolunu hiç görmüyordu. lg'de panel bağlantısı
    görünür olduğundan bu kopya lg:hidden. */}
<p className="text-body text-natural-text-secondary lg:hidden">
  <Link to="/on-kayit" className="text-natural-accent underline-offset-4 hover:underline">
    {AUTH_METIN.marka.onKayitMetni}
  </Link>
</p>
```

- [ ] **Step 3: Yeşil** — `npx vitest run tests/routes/login.test.tsx` → PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/auth/messages.ts apps/web/src/routes/auth/login.tsx apps/web/tests/routes/login.test.tsx
git commit -m "feat(giris): G42 T11 — mobil ön-kayıt bağlantısı + rozet yıllık metne çevrildi (bayat tarih kalktı)"
```

**FAZ 3 kapanışı:** `npm run test` tam süit → PASS. 🔒 iki-tema görsel tur notu kullanıcıya iletilir.

---

# FAZ 4 — Form parlatma (O3, O5, O7, O8, Kü1-Kü5, Kü11)

### Task 12: `SifreAlani` bileşeni + 3 ekrana yayılım (O3)

**Files:**
- Create: `apps/web/src/features/auth/components/sifre-alani.tsx`
- Modify: `login.tsx:200-222` (bileşeni tüketir), `register.tsx:102-111`, `reset-password.tsx:225-248` (iki alan), `invite.tsx` (şifre alanı); `messages.ts` (yorum: login.sifreGoster/sifreGizle artık TÜM şifre alanlarının ortak anahtarı)
- Test: `apps/web/tests/routes/register.test.tsx` (+ password-reset/invite testlerine aynı kalıp); mevcut `login.test.tsx` toggle testi REGRESYON kapısı

**Interfaces:**
- Produces: `SifreAlani` — `forwardRef<HTMLInputElement, Omit<ComponentPropsWithoutRef<typeof Input>, 'type'>>`; içeride göster/gizle state'i; `aria-label` `AUTH_METIN.login.sifreGoster/sifreGizle` (dinamik ad kalıbı — O4 kararı: aria-pressed EKLENMEZ, rol kartlarıyla fark bilinçli: farklı widget türleri).

- [ ] **Step 1: Kırmızı test** — register.test.tsx'e:

```tsx
it('şifre alanında göster/gizle düğmesi çalışır (G42 O3)', async () => {
  const user = userEvent.setup();
  renderRegister(); // dosyadaki mevcut kurulum yardımcısı
  const sifre = screen.getByLabelText('Şifre', { exact: false, selector: 'input' });
  expect(sifre).toHaveAttribute('type', 'password');
  await user.click(screen.getByRole('button', { name: 'Şifreyi göster' }));
  expect(sifre).toHaveAttribute('type', 'text');
});
```

- [ ] **Step 2: Bileşeni yaz**:

```tsx
// G42 Task 12 (O3) — login.tsx:202-220'deki toggle kalıbı bileşenleşti;
// şifre İLK yazılan ekranlarda (register/reset/invite) toggle yoktu ve
// oralarda tekrar alanı da yok — yazım hatasının en pahalı olduğu yer.
import { forwardRef, useState } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '../../../components/ui/input';
import { cn } from '../../../lib/cn';
import { AUTH_METIN } from '../messages';

export type SifreAlaniProps = Omit<ComponentPropsWithoutRef<typeof Input>, 'type'>;

export const SifreAlani = forwardRef<HTMLInputElement, SifreAlaniProps>(
  ({ className, ...props }, ref) => {
    const [gorunur, setGorunur] = useState(false);
    return (
      <div className="relative">
        <Input {...props} ref={ref} type={gorunur ? 'text' : 'password'} className={cn('pr-11', className)} />
        <button
          type="button"
          onClick={() => setGorunur((v) => !v)}
          aria-label={gorunur ? AUTH_METIN.login.sifreGizle : AUTH_METIN.login.sifreGoster}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-natural-text-muted hover:text-natural-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
        >
          {gorunur ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
    );
  },
);
SifreAlani.displayName = 'SifreAlani';
```

- [ ] **Step 3: Dört ekranda tüket** — login'de mevcut relative-div bloğu bileşenle değişir (`sifreGorunur` state'i login.tsx'ten SİLİNİR); register/reset(×2)/invite'ta `<Input type="password" ...>` → `<SifreAlani ...>` (diğer prop'lar — id/autoComplete/error/aria-describedby — AYNEN kalır).

- [ ] **Step 4: E2E strict-mode koruması** — `grep -rn "getByLabel('Şifre'" apps/web/e2e/` → `{ exact: true }` OLMAYAN her kullanım güncellenir (G41 N4 kararının devamı: 'Şifreyi göster' aria-label'ı 'Şifre' alt-dizgesi taşır; yeni ekranlarda strict-mode ihlali doğmasın).

- [ ] **Step 5: Yeşil** — `npx vitest run tests/routes/login.test.tsx tests/routes/register.test.tsx tests/routes/password-reset.test.tsx tests/routes/invite.test.tsx` → PASS (login'in mevcut göster/gizle testi bileşen üstünden aynen geçer).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/auth/components/sifre-alani.tsx apps/web/src/routes/auth/ apps/web/src/features/auth/messages.ts apps/web/tests/routes/ apps/web/e2e/
git commit -m "refactor(giris): G42 T12 — SifreAlani bileşeni; göster/gizle 4 ekranda (register/reset/invite eklendi)"
```

---

### Task 13: Parola yöneticisi + odak/klavye paketi (O5, Kü1-Kü4)

**Files:**
- Modify: `login.tsx` (email `autoComplete="username"` + akıllı autoFocus + password `enterKeyHint="go"`), `register.tsx` (email `username`, fullName `spellCheck={false}`), `reset-password.tsx` + `invite.tsx` (sr-only username alanı; invite fullName'e `type="text"` + `spellCheck={false}`), `dogrulama.tsx` (kod alanına `enterKeyHint="done"`), `forgot-password.tsx` (email alanına `autoFocus`)
- Test: `apps/web/tests/routes/login.test.tsx`

- [ ] **Step 1: Kırmızı testler**:

```tsx
it('açılışta odak e-posta alanındadır (G42 Kü1)', () => {
  renderLogin();
  expect(screen.getByLabelText('E-posta', { exact: false })).toHaveFocus();
});

it('e-posta ön-doluysa odak ŞİFRE alanına gider (G42 Kü1)', () => {
  localStorage.setItem('anaokulu.hatirlanan-eposta', 'onceki@okul.com');
  renderLogin();
  expect(screen.getByLabelText('Şifre', { exact: false, selector: 'input' })).toHaveFocus();
});
```

- [ ] **Step 2: Uygula**
- login.tsx:

```tsx
const [epostaOnDolu] = useState<boolean>(() => okuHatirlananEposta() !== null);
// email Input'a:  autoFocus={!epostaOnDolu}  ve  autoComplete="username"
// SifreAlani'na:  autoFocus={epostaOnDolu}  ve  enterKeyHint="go"
```

- register.tsx: email `autoComplete="username"`; fullName Input'a `spellCheck={false}`.
- reset-password.tsx — form içine, ilk FormField'ın ÜSTÜNE (parola yöneticisi hangi hesabın parolasının değiştiğini bilsin — O5):

```tsx
{/* G42 Task 13 (O5) — görünmez username alanı: parola yöneticileri
    new-password'ü bir hesapla eşleştirmek için username token'ı arar.
    Etkileşimsiz yardımcı alan olduğundan ham <input> bilinçli istisnadır
    (components/ui kuralı etkileşimli kontroller içindir). */}
<input
  type="email"
  autoComplete="username"
  name="username"
  value={session?.user.email ?? ''}
  readOnly
  tabIndex={-1}
  aria-hidden="true"
  className="sr-only"
/>
```

- invite.tsx: aynı blok, `value={data.email}` ile form dalına.
- dogrulama.tsx kod Input'una `enterKeyHint="done"`; forgot-password email Input'una `autoFocus`.

- [ ] **Step 3: Yeşil** — `npx vitest run tests/routes/` → PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/auth/ apps/web/tests/routes/login.test.tsx
git commit -m "fix(giris): G42 T13 — autocomplete/username hizası, akıllı autoFocus, enterKeyHint, sr-only hesap alanları"
```

---

### Task 14: MFA odak iadesi + dogrulama inline hata (O7)

**Files:**
- Modify: `apps/web/src/routes/auth/dogrulama.tsx` (kod formu), `apps/web/src/features/mfa/components/kurulum-sihirbazi.tsx` (kod alanı ~:230-239), `apps/web/src/features/mfa/components/guvenlik-bolumu.tsx` (kapat-kod alanı ~:220-228)
- Test: `apps/web/tests/routes/dogrulama.test.tsx`

- [ ] **Step 1: Kırmızı test** — dogrulama.test.tsx'e:

```tsx
it('yanlış koddan sonra hata görünür ve odak kod alanına geri döner (G42 O7)', async () => {
  // dosyadaki mevcut mock/kurulum yardımcılarıyla: mfaDogrula reddeder
  // (kod 'hiz_siniri' DEĞİL, 'gecersiz_kod' benzeri mevcut fikstür).
  // ... mevcut "hatalı kod" testinin kurulumunu KOPYALA ...
  const alan = screen.getByLabelText(/kod/i);
  // 6 hane yaz → otomatik gönderim → hata
  await user.type(alan, '000000');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  await waitFor(() => expect(alan).toHaveFocus());
  expect(alan).toHaveValue('');
});
```

(Kurulum satırları dosyadaki mevcut hatalı-kod testinden birebir alınır — mock adları o dosyada tanımlı; assert'ler yukarıdaki üçlüdür.)

- [ ] **Step 2: Uygula** — dogrulama.tsx:

```tsx
const kodRef = useRef<HTMLInputElement>(null);
const [sunucuHata, setSunucuHata] = useState<string | null>(null);
// kodGonder catch dalı: toast.error(...) yerine
setSunucuHata(mapMfaError(error instanceof Error ? error.message : 'bilinmeyen'));
setKod('');
// odak iadesi — disabled kalkTIKTAN sonra:
useEffect(() => {
  if (!gonderiliyor && sunucuHata) kodRef.current?.focus();
}, [gonderiliyor, sunucuHata]);
// kod Input'una: ref={kodRef}
// Kod formunda submit Button'ın üstüne: <FormHata mesaj={sunucuHata} />
// kodGonder başında: setSunucuHata(null);
```

Kurtarma-kodu dalı toast'ta kalır (başarıda zaten çıkışa gider). İkizler (kurulum-sihirbazi `dogrulaniyor`, guvenlik-bolumu `kapatIsleniyor`) yalnız ODAK İADESİ alır — kendi `useRef` + aynı `useEffect` kalıbı kendi state adlarıyla; toast'ları DEĞİŞMEZ (ayarlar bağlamı, form kısa).

- [ ] **Step 3: Yeşil** — `npx vitest run tests/routes/dogrulama.test.tsx tests/features/` → PASS (dogrulama.test:153 hız-sınırı vakası artık inline alert'te — assert metin bazlıysa dokunma, toast-özel assert varsa role=alert'e çevir ve gerekçeyi commit'e yaz).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/auth/dogrulama.tsx apps/web/src/features/mfa/components/ apps/web/tests/routes/dogrulama.test.tsx
git commit -m "fix(giris): G42 T14 — MFA kod hatasında inline hata + odak iadesi (3 kod alanı)"
```

---

### Task 15: Forgot başarıdan dönüş + verify-email bekleme sayacı (O8, Kü11, Kü5)

**Files:**
- Modify: `forgot-password.tsx` (başarı dalı), `verify-email.tsx`, `messages.ts` (forgot.tekrarDene + verifyEmail.tekrarGonderBekle), `reset-password.tsx` + `invite.tsx` (şifre FormField'larına `description` — Kü5)
- Test: `apps/web/tests/routes/password-reset.test.tsx`, `apps/web/tests/routes/verify-email.test.tsx`

- [ ] **Step 1: Kırmızı testler**:

```tsx
// password-reset.test.tsx (forgot bölümü):
it('başarı ekranından "farklı adres" ile forma geri dönülür (G42 O8)', async () => {
  // mevcut "gönderildi" senaryosu kurulumunu KOPYALA (sendPasswordReset resolve)
  await user.click(screen.getByRole('button', { name: 'Farklı bir adresle tekrar dene' }));
  expect(screen.getByLabelText('E-posta', { exact: false })).toBeInTheDocument();
});

// verify-email.test.tsx:
it('tekrar gönderimden sonra 60 sn bekleme sayacı düğmeyi kilitler (G42 Kü11)', async () => {
  vi.useFakeTimers();
  // mevcut başarılı resend kurulumunu KOPYALA
  expect(screen.getByRole('button', { name: /Tekrar gönder \(60 sn\)/ })).toBeDisabled();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(screen.getByRole('button', { name: 'Doğrulama e-postasını tekrar gönder' })).toBeEnabled();
  vi.useRealTimers();
});
```

- [ ] **Step 2: Uygula**
- messages.ts: `forgot.tekrarDene: 'Farklı bir adresle tekrar dene',` · `verifyEmail.tekrarGonderBekle: (sn: number) => \`Tekrar gönder (${sn} sn)\`,`
- forgot başarı dalına (Link'in üstüne): `<Button variant="secondary" onClick={() => setGonderildi(false)}>{AUTH_METIN.forgot.tekrarDene}</Button>` (form state'i korunur — e-posta düzeltilip yeniden gönderilebilir; nötr mesaj kararıyla çelişmez, enumeration üretmez).
- verify-email.tsx:

```tsx
const [kalan, setKalan] = useState(0);
useEffect(() => {
  if (kalan <= 0) return;
  const id = setInterval(() => setKalan((s) => s - 1), 1000);
  return () => clearInterval(id);
}, [kalan]);
// tekrarGonder başarı dalına: setKalan(60);  (config.toml email_sent=2/saat — sayaç istemci nezaketi)
// Button: loading={sending} disabled={kalan > 0}
//   etiket: kalan > 0 ? AUTH_METIN.verifyEmail.tekrarGonderBekle(kalan) : AUTH_METIN.verifyEmail.tekrarGonder
```

- reset-password + invite şifre FormField'larına: `description={AUTH_METIN.reset.sifreAciklama(PASSWORD_MIN)}` / `description={AUTH_METIN.invite.sifreAciklama(PASSWORD_MIN)}` — iki gruba `sifreAciklama: (minKarakter: number) => \`Şifre en az ${minKarakter} karakter olmalı\`,` anahtarı (grup-yerel kopya kalıbı) + `PASSWORD_MIN` importları.

- [ ] **Step 3: Yeşil** — `npx vitest run tests/routes/password-reset.test.tsx tests/routes/verify-email.test.tsx tests/routes/invite.test.tsx` → PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/auth/ apps/web/src/features/auth/messages.ts apps/web/tests/routes/
git commit -m "feat(giris): G42 T15 — forgot başarıdan geri dönüş, verify-email bekleme sayacı, şifre uzunluk ipuçları"
```

**FAZ 4 kapanışı:** `npm run test` tam süit → PASS.

---

# FAZ 5 — Kayıt, doküman, kapanış (K-G42-2, O13, O14, Kü12)

### Task 16: Register enumeration bilinçli sapma kaydı + kilit testi (K-G42-2)

**Files:**
- Modify: `apps/web/src/features/auth/messages.ts` (user_already_exists üstüne karar yorumu)
- Test: `apps/web/tests/routes/register.test.tsx`

- [ ] **Step 1: Test (davranışı KİLİTLER — kırmızı değil, mevcut davranış belgesi)**:

```tsx
it('kayıtta mevcut e-posta AÇIKÇA söylenir — bilinçli sapma K-G42-2 (enumeration kabul edildi)', async () => {
  // mevcut hata-senaryosu kurulumuyla: signUpOwner user_already_exists reddeder
  expect(await screen.findByRole('alert')).toHaveTextContent('Bu e-posta ile bir hesap zaten var.');
});
```

- [ ] **Step 2: Karar yorumu** — messages.ts, user_already_exists satırının üstüne:

```ts
// K-G42-2 (kullanıcı kararı 2026-08-31) — BİLİNÇLİ ENUMERATION SAPMASI:
// kayıt ekranında nötrleştirme UX'i sertleştirir (kullanıcı mevcut hesabını
// bilmeli); mitigasyon Turnstile + IP hız limiti. forgot-password NÖTR kalır
// (forgot-password.tsx:55-56) — iki ekranın farkı kasıtlıdır.
```

- [ ] **Step 3: Yeşil + Commit**

```bash
npx vitest run tests/routes/register.test.tsx
git add apps/web/src/features/auth/messages.ts apps/web/tests/routes/register.test.tsx
git commit -m "test(giris): G42 T16 — register enumeration bilinçli sapma kaydı + kilit testi (K-G42-2)"
```

---

### Task 17: teknik-mimari.md güncellemeleri (O13, O14, Kü12, flowType, K-G42-3)

**Files:**
- Modify: `teknik-mimari.md` (satır numaraları 2026-08-31 itibarıyla; düzenlemeden önce çevresini oku)

- [ ] **Step 1: Beş düzeltme**
1. **§11.1 satır 6 (~4660)** — `owner, admin, teacher` → `owner, admin, teacher, accounting (daraltılmış içerik — G34 F4, router.tsx index RequireNotAccounting DIŞINDA)`.
2. **Guard rota sayımı (~4144-4149 ve ~4741-4748)** — `45 rota (9 doğrudan + 36 ...)` → `47 rota (9 doğrudan + 38 RequireNotAccounting)`; dokümanın kendi kayıtlı grep komutuyla DOĞRULA, G37'nin `/settings/support(+/:id)` eklemesini not düş.
3. **§10.3 yükleniyor istisnası (~4523-4532)** — "YALNIZ login/register'a özgüdür" cümlesine `ve forgot-password'a` eklenir (Kü12 — ekran sorguya bağlı değil, iskelet taşımaz).
4. **§8.3 Auth ayarları tablosunun ALTINA** yeni paragraf:

```
**Oturum akışı kaydı (G42, 2026-08-31):** istemci `createClient(url, anonKey)`
seçeneksizdir → `flowType: 'implicit'` + `detectSessionInUrl: true` +
`persistSession: true` (localStorage). Recovery/davet bağlantıları bu kanaldan
oturum kurar (`reset-password.tsx` başlık yorumu). PKCE'ye geçiş bilinçli
ERTELENDİ — geçiş tüm e-posta bağlantı akışlarının yeniden test edilmesini
gerektirir, ayrı karttır. Ayrıca kayıt ekranı "bu e-posta zaten kayıtlı"
mesajını AÇIKÇA verir (K-G42-2 bilinçli enumeration sapması; forgot-password
nötr kalır).
```

5. **§5.1 platform_admin satırına** (ya da §5.3 sonuna) tek cümle: `Girişte bayraklı hesap /admin'e otomatik açılır (K-G42-3, G42 Task 6 — tek-seferlik sessionStorage işareti; derin bağlantı önceliklidir).`

- [ ] **Step 2: Commit**

```bash
git add teknik-mimari.md
git commit -m "docs(giris): G42 T17 — teknik-mimari düzeltmeleri: accounting dashboard satırı, 47 rota, flowType/enumeration/K-G42-3 kayıtları"
```

---

### Task 18: Kapanış doğrulaması + rapor güncellemesi

**Files:**
- Modify: `docs/audit/42-giris-denetimi.md` (yeni §9)

- [ ] **Step 1: Tam doğrulama** — `apps/web` içinde sırayla; ÜÇÜ DE temiz bitmeden kapanış İLAN EDİLMEZ, çıktılar rapora yazılır:

```bash
npm run test
npm run lint
npm run build
```

- [ ] **Step 2: Rapora kapanış bölümü** — docs/audit/42-giris-denetimi.md sonuna `## 9. Uygulama kapanışı (G42 refactoring)`: görev/commit listesi, test-lint-build sayıları, bilinçli kapsam-dışı listesinin akıbeti, 🔒 kullanıcı adımları (iki-tema görsel tur; prod'da rate-limit mesajının gerçek dumanı; K-G42-3 canlı davranış teyidi).

- [ ] **Step 3: Commit**

```bash
git add docs/audit/42-giris-denetimi.md
git commit -m "docs(giris): G42 T18 — kapanış: tam süit/lint/build çıktıları + rapor §9"
```

---

## Self-review kaydı (plan yazarı)

- **Spec kapsaması:** K1→T2, K2→T1, K3→T3(+T14), K4→T11, K5→T7+T9+T10 · O2→T8, O3/O4→T12, O5→T13, O6→T9, O7→T14, O8→T15, O10→T5, O11/O12→T4, O13/O14/Kü12→T17, O15→T16, O17→T11, O18→T10, Kü1-5/11→T13/T15, Kü6→T1, Kü7→T9. Kalan KÜÇÜK'ler ve O9 "Bilinçli kapsam DIŞI"nda gerekçeli.
- **Tip tutarlılığı:** `guvenliFrom/tamYol` (T4) → T5/T6 aynı imza; `FormHata` (T3) → T14 aynı bileşen; `SifreAlani` forwardRef → RHF `{...field}` ref geçişi; `isaretleAdminYonlendirme/useGirisAdminYonlendirme` adları T6 içinde tutarlı.
- **Bilinen riskler:** (1) T9'un form-field `role="alert"` genişlemesi uygulama-geneli — çakışan `findByRole('alert')` assert'leri için çözüm adımda yazılı; (2) T10 token değişimi görsel — 🔒 tur notu; (3) T12 E2E strict-mode — grep adımı zorunlu; (4) T14 test kurulumu mevcut fikstürden kopyalanır (mock adları dosyada) — assert'ler planda tam.
