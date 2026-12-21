# Aşama 5 — Uygulama İskeleti + Auth Akışı Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** teknik-mimari.md §14 Hafta-5 — giriş / kayıt / e-posta doğrulama / şifre sıfırlama / davet kabul ekranları, rota koruması, `useSession` + `useOrganization` + `usePermission`; "Kayıt olup giriş yapılıyor" kabul ölçütü.

**Architecture:** Supabase Auth (supabase-js v2, implicit flow + `detectSessionInUrl`) client'ta; davet kabulünün iş kuralı `security definer` SQL fonksiyonunda (pgTAP ile test edilir), `accept-invite` Edge Function'ı ince orkestrasyon katmanı (§3.1 "üyelik → Edge Function"). Ekranlar `routes/auth/*` altında ince sayfalar; mantık `features/auth/`; oturum/organizasyon durumu `hooks/` provider'larında; TanStack Query yalnız üyelik/profil okumaları için devreye girer.

**Tech Stack:** React 19 + react-router v8 + `@supabase/supabase-js` v2 + `@tanstack/react-query` v5 + RHF + zod v4 (`@shared/auth`) + mevcut tasarım sistemi (Aşama 4).

## Global Constraints

- TypeScript `strict`; `any` YASAK (§2).
- Ham hex, rastgele ölçü (`w-[347px]`), `dark:`, ham Tailwind renk ailesi (`bg-emerald-500`), `bg-white` YASAK — yalnız `app.css` @theme token'ları. design-guard `src/**` tarar, ihlal = kırmızı test.
- Ekran kodunda ham `<button>`/`<input>` YOK — yalnız `components/ui/` komponentleri.
- `components/ui/` içindeki hiçbir dosya Supabase'i, TanStack Query'yi veya bir feature'ı import ETMEZ (§10.1). Bu aşamada `components/ui/`ye dokunulmaz.
- Kullanıcıya görünen TÜM metinler Türkçe ve feature'ın `messages.ts` dosyasında; JSX'e gömülmez (§10.7). Teknik hata metni kullanıcıya gösterilmez.
- Şifre en az **10** karakter (§8.3) — zod şemasında, Türkçe mesajla.
- Form standardı (§10.4): RHF + zod, şema `packages/shared`'da; submit sırasında buton `loading` (disabled); başarıda toast; hata mesajları şemada.
- Her ekranda dört durum (§10.3): yükleniyor (Skeleton), boş (EmptyState), hata (Türkçe + tekrar dene), yetkisiz.
- Dokunma alanları ≥44px (`h-11`) — mevcut ui komponentleri bunu sağlıyor, ekran düzeni bozamaz.
- Query key kuralı (§10.2): org'lu veriler `['org', orgId, ...]`. **Bu aşamanın istisnası (gerekçeli):** üyelik/profil sorguları org'u ÇÖZEN sorgulardır, org id henüz bilinmez → `['user', userId, ...]` ile başlar.
- `service_role` anahtarı ASLA frontend'e girmez; frontend yalnız `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` görür. `.env` dosyasına DOKUNULMAZ; yalnız `.env.example` oluşturulur.
- Kodda okul adı / e-posta / id sabiti YAZILMAZ (test fixture'ları hariç).
- Migration kuralı (§7): her migration kendi grant bloğunu içerir; panelden elle şema değişikliği YASAK; her yeni erişim yolu için pgTAP (izolasyon dahil) testi.
- Commit: Türkçe, Conventional Commits, gövde sonunda `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. PUSH YOK (aşama kapanışına dek yerel).
- Testler `apps/web/tests/**` altında vitest; pgTAP `supabase/tests/database/` altında. Komutlar `apps/web` içinde: `npm run typecheck` · `npm run lint` · `npm test` · `npm run build`; pgTAP repo kökünde: `supabase test db` (docker PATH: önce `export PATH="/c/Users/omrko/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"`).
- react-day-picker/cn.ts/tasarım dersleri: yeni tipografi token'ı EKLENMEZ; `cn()` mevcut haliyle kullanılır.

## Dosya Yapısı (bu aşamada eklenen/değişen)

```
apps/web/src/
├─ lib/supabase.ts                 # YENİ — tek supabase client
├─ lib/query.ts                    # YENİ — createQueryClient()
├─ lib/brand.ts                    # YENİ — ürün adı sabiti (tek yer)
├─ hooks/use-session.tsx           # YENİ — SessionProvider + useSession
├─ hooks/use-organization.tsx      # YENİ — OrganizationProvider + useOrganization
├─ hooks/use-permission.ts         # YENİ — usePermission (§10.5)
├─ features/auth/api.ts            # YENİ — supabase auth sarmalayıcıları + EF çağrıları
├─ features/auth/messages.ts       # YENİ — tüm auth metinleri + mapAuthError
├─ components/layout/auth-layout.tsx  # YENİ — ortalanmış auth kartı + Toaster
├─ components/layout/app-shell.tsx    # DEĞİŞİR — Toaster kalır (rota-ayrık tek mount korunur)
├─ components/layout/topbar.tsx       # DEĞİŞİR — gerçek oturum/organizasyon + çıkış
├─ routes/router.tsx               # YENİ — route ağacı (main.tsx'ten çıkarıldı, test edilebilir)
├─ routes/guards.tsx               # YENİ — RequireAuth / RedirectIfAuth / RequireOrg
├─ routes/auth/login.tsx           # YENİ
├─ routes/auth/register.tsx        # YENİ
├─ routes/auth/verify-email.tsx    # YENİ
├─ routes/auth/forgot-password.tsx # YENİ
├─ routes/auth/reset-password.tsx  # YENİ
├─ routes/auth/invite.tsx          # YENİ — /invite/:token
├─ routes/no-organization.tsx      # YENİ
├─ providers.tsx                   # YENİ — QueryClient+Session+Organization sarmalayıcı
└─ main.tsx                        # DEĞİŞİR — providers + router.tsx kullanır
packages/shared/src/auth.ts        # YENİ — zod şemaları
packages/shared/src/permissions.ts # YENİ — §5.2 izin matrisi
supabase/migrations/<ts>_invite_accept.sql   # YENİ — SQL fonksiyonları + grant
supabase/tests/database/06_invite_accept.sql # YENİ — pgTAP
supabase/functions/accept-invite/index.ts    # YENİ — Edge Function
supabase/config.toml               # DEĞİŞİR — [functions.accept-invite] verify_jwt=false
apps/web/.env.example              # YENİ
apps/web/vite.config.ts            # DEĞİŞİR — test.env dummy değerleri
```

---

### Görev 1: Bağımlılıklar + supabase/query lib temeli

**Files:**
- Modify: `apps/web/package.json` (npm install ile)
- Create: `apps/web/src/lib/supabase.ts`
- Create: `apps/web/src/lib/query.ts`
- Create: `apps/web/.env.example`
- Modify: `apps/web/vite.config.ts`
- Test: `apps/web/tests/lib/supabase.test.ts`, `apps/web/tests/lib/query.test.ts`

**Interfaces:**
- Produces: `supabase` (SupabaseClient, named export, `lib/supabase.ts`); `createQueryClient(): QueryClient` (`lib/query.ts`). Sonraki TÜM görevler supabase client'ını `import { supabase } from '../lib/supabase'` (göreli derinliğe göre) ile alır ve testlerde `vi.mock` ile mock'lar.

- [ ] **Step 1: Bağımlılıkları kur** (ikisi de spec §2'de adlı — tartışma gerekmez)

```bash
cd apps/web && npm install @supabase/supabase-js @tanstack/react-query
```

- [ ] **Step 2: vite.config.ts'e test env değerleri ekle** (supabase.ts modül yüklenirken env ister; testler dummy değerle çalışır)

`test:` bloğuna ekle:

```ts
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    css: true,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
    },
  },
```

- [ ] **Step 3: Başarısız testleri yaz**

`apps/web/tests/lib/supabase.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from 'vitest';

// supabase.ts modül-yükleme anında env okur — her senaryo taze import ister.
describe('lib/supabase', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('env değerleri varken client oluşturur', async () => {
    const { supabase } = await import('../../src/lib/supabase');
    expect(supabase.auth).toBeDefined();
    expect(typeof supabase.from).toBe('function');
  });

  it('VITE_SUPABASE_URL eksikse anlaşılır Türkçe hatayla fırlatır', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    await expect(import('../../src/lib/supabase')).rejects.toThrow(/VITE_SUPABASE_URL/);
  });

  it('VITE_SUPABASE_ANON_KEY eksikse fırlatır', async () => {
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    await expect(import('../../src/lib/supabase')).rejects.toThrow(/VITE_SUPABASE_ANON_KEY/);
  });
});
```

`apps/web/tests/lib/query.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { createQueryClient } from '../../src/lib/query';

describe('lib/query', () => {
  it('her çağrıda yeni QueryClient döner ve varsayılanlar §10.2 ile uyumlu', () => {
    const a = createQueryClient();
    const b = createQueryClient();
    expect(a).not.toBe(b);
    const defaults = a.getDefaultOptions();
    expect(defaults.queries?.retry).toBe(1);
    expect(defaults.queries?.staleTime).toBe(30_000);
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
  });
});
```

- [ ] **Step 4: Testleri çalıştır, başarısız olduklarını gör** (`npm test -- --run tests/lib`) — "Cannot find module" beklenir.

- [ ] **Step 5: Implementasyon**

`apps/web/src/lib/supabase.ts`:

```ts
import { createClient } from '@supabase/supabase-js';

// teknik-mimari.md §3 — tek supabase client. Yalnız anon anahtar; service_role
// ASLA frontend'e girmez. Değerler .env'den (şablon: .env.example).
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url) {
  throw new Error('VITE_SUPABASE_URL tanımlı değil — apps/web/.env dosyanı .env.example üzerinden oluştur.');
}
if (!anonKey) {
  throw new Error('VITE_SUPABASE_ANON_KEY tanımlı değil — apps/web/.env dosyanı .env.example üzerinden oluştur.');
}

export const supabase = createClient(url, anonKey);
```

`apps/web/src/lib/query.ts`:

```ts
import { QueryClient } from '@tanstack/react-query';

// teknik-mimari.md §10.2 — tüm okuma TanStack Query. Varsayılanlar:
// retry 1 (auth/RLS hatasında üç kez denemek anlamsız), staleTime 30 sn,
// odak değişiminde otomatik refetch kapalı (tablet kullanımında gürültü).
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });
}
```

`apps/web/.env.example`:

```
# apps/web/.env dosyana kopyala (git'e girmez). Lokal değerler: `supabase status`
# çıktısındaki API URL ve anon key.
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<supabase status çıktısındaki anon key>
```

- [ ] **Step 6: Testleri çalıştır — yeşil** (`npm test -- --run tests/lib`), sonra tam kapı: `npm run typecheck && npm run lint && npm test`

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat(auth): supabase-js + TanStack Query temeli (env korumalı client, query varsayılanları)" -m "Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Görev 2: @shared auth şemaları + izin matrisi

**Files:**
- Create: `packages/shared/src/auth.ts`
- Create: `packages/shared/src/permissions.ts`
- Test: `apps/web/tests/shared/auth.test.ts`, `apps/web/tests/shared/permissions.test.ts`

**Interfaces:**
- Consumes: `Role` (`@shared/roles`).
- Produces: `loginSchema, registerSchema, forgotPasswordSchema, resetPasswordSchema, inviteAcceptSchema` + `LoginInput, RegisterInput, ForgotPasswordInput, ResetPasswordInput, InviteAcceptInput` tipleri + `PASSWORD_MIN` (`@shared/auth`); `PERMISSIONS, PermissionKey, roleCan(role, permission)` (`@shared/permissions`).

- [ ] **Step 1: Başarısız testleri yaz**

`apps/web/tests/shared/auth.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  loginSchema, registerSchema, forgotPasswordSchema, resetPasswordSchema,
  inviteAcceptSchema, PASSWORD_MIN,
} from '@shared/auth';

describe('@shared/auth şemaları', () => {
  it('PASSWORD_MIN spec değeri 10 (§8.3)', () => {
    expect(PASSWORD_MIN).toBe(10);
  });

  it('login: geçerli girdi geçer, e-posta küçük harfe çevrilir', () => {
    const r = loginSchema.safeParse({ email: 'Aa@Okul.COM', password: 'x'.repeat(10) });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe('aa@okul.com');
  });

  it('login: bozuk e-posta Türkçe mesajla düşer', () => {
    const r = loginSchema.safeParse({ email: 'bozuk', password: 'x'.repeat(10) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('Geçerli bir e-posta adresi girin');
  });

  it('register: 9 karakter şifre düşer (min 10), mesaj Türkçe', () => {
    const r = registerSchema.safeParse({ fullName: 'Ayşe Öğretmen', email: 'a@b.co', password: 'x'.repeat(9) });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toContain('en az 10');
  });

  it('register: fullName trimlenir, 3 karakterden kısa düşer', () => {
    expect(registerSchema.safeParse({ fullName: '  Al ', email: 'a@b.co', password: 'x'.repeat(10) }).success).toBe(false);
    const ok = registerSchema.safeParse({ fullName: '  Ali Veli ', email: 'a@b.co', password: 'x'.repeat(10) });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.fullName).toBe('Ali Veli');
  });

  it('resetPassword: eşleşmeyen şifreler passwordConfirm alanında Türkçe mesajla düşer', () => {
    const r = resetPasswordSchema.safeParse({ password: 'x'.repeat(10), passwordConfirm: 'y'.repeat(10) });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.path).toEqual(['passwordConfirm']);
      expect(r.error.issues[0]?.message).toBe('Şifreler eşleşmiyor');
    }
  });

  it('forgotPassword ve inviteAccept şemaları geçerli girdiyle geçer', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'a@b.co' }).success).toBe(true);
    expect(inviteAcceptSchema.safeParse({ fullName: 'Veli Kişi', password: 'x'.repeat(10) }).success).toBe(true);
  });
});
```

`apps/web/tests/shared/permissions.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { PERMISSIONS, roleCan } from '@shared/permissions';
import { ROLES } from '@shared/roles';

describe('@shared/permissions (§5.2 matrisi)', () => {
  it('örnek satırlar matrisle birebir', () => {
    expect(roleCan('owner', 'org.subscription')).toBe(true);
    expect(roleCan('admin', 'org.subscription')).toBe(false); // abonelik yalnız owner
    expect(roleCan('teacher', 'attendance.take')).toBe(true);
    expect(roleCan('teacher', 'child.create')).toBe(false);
    expect(roleCan('parent', 'child.view')).toBe(true);
    expect(roleCan('parent', 'report.write')).toBe(false);
    expect(roleCan('admin', 'fees.manage')).toBe(true);
    expect(roleCan('teacher', 'fees.manage')).toBe(false);
  });

  it('matristeki her rol geçerli bir Role', () => {
    for (const roles of Object.values(PERMISSIONS)) {
      for (const role of roles) expect(ROLES).toContain(role);
    }
  });
});
```

- [ ] **Step 2: Çalıştır, düştüğünü gör** (`npm test -- --run tests/shared`)

- [ ] **Step 3: Implementasyon**

`packages/shared/src/auth.ts` (zod v4 — `z.email()` üst-seviye API):

```ts
import { z } from 'zod';

// teknik-mimari.md §8.3 — Supabase auth ayarıyla aynı değer.
export const PASSWORD_MIN = 10;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Geçerli bir e-posta adresi girin'));

const password = z.string().min(PASSWORD_MIN, `Şifre en az ${PASSWORD_MIN} karakter olmalı`);

const fullName = z.string().trim().min(3, 'Ad Soyad en az 3 karakter olmalı');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Şifre gerekli'),
});

export const registerSchema = z.object({ fullName, email, password });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, passwordConfirm: z.string() })
  .refine((v) => v.password === v.passwordConfirm, {
    path: ['passwordConfirm'],
    message: 'Şifreler eşleşmiyor',
  });

// Davetli yeni kullanıcı: e-posta davetten gelir, yalnız ad + şifre girilir.
export const inviteAcceptSchema = z.object({ fullName, password });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type InviteAcceptInput = z.infer<typeof inviteAcceptSchema>;
```

`packages/shared/src/permissions.ts`:

```ts
import type { Role } from './roles';

// teknik-mimari.md §5.2 yetki matrisi — FRONTEND GÖRSEL kontrolü (§10.5):
// "bu rol bu işlemi HİÇ yapabilir mi". Öğretmenin "kendi sınıfı" ve velinin
// "kendi çocuğu" daraltması RLS + ekran sorgusunun işidir, bu harita değil.
export const PERMISSIONS = {
  'org.settings': ['owner', 'admin'],
  'org.subscription': ['owner'],
  'member.invite': ['owner', 'admin'],
  'child.create': ['owner', 'admin'],
  'child.view': ['owner', 'admin', 'teacher', 'parent'],
  'class.manage': ['owner', 'admin'],
  'attendance.take': ['owner', 'admin', 'teacher'],
  'report.write': ['owner', 'admin', 'teacher'],
  'announcement.publish': ['owner', 'admin', 'teacher'],
  'fees.manage': ['owner', 'admin'],
  'lottery.manage': ['owner', 'admin'],
  'assistant.use': ['owner', 'admin'],
} as const satisfies Record<string, readonly Role[]>;

export type PermissionKey = keyof typeof PERMISSIONS;

export function roleCan(role: Role, permission: PermissionKey): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
```

- [ ] **Step 4: Testler yeşil + tam kapı** (`npm run typecheck && npm run lint && npm test`)

- [ ] **Step 5: Commit** — `feat(auth): @shared auth zod şemaları + §5.2 izin matrisi` (+trailer)

---

### Görev 3: SessionProvider / useSession

**Files:**
- Create: `apps/web/src/hooks/use-session.tsx`
- Test: `apps/web/tests/hooks/use-session.test.tsx`

**Interfaces:**
- Consumes: `supabase` (Görev 1).
- Produces: `SessionProvider({children})`, `useSession(): { status: 'loading'|'authenticated'|'anonymous'; session: Session | null }`. Guard'lar (Görev 6) ve Topbar (Görev 13) bunu tüketir.

- [ ] **Step 1: Başarısız testleri yaz**

`apps/web/tests/hooks/use-session.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import type { Session } from '@supabase/supabase-js';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
    },
  },
}));

import { supabase } from '../../src/lib/supabase';
import { SessionProvider, useSession } from '../../src/hooks/use-session';

const getSession = vi.mocked(supabase.auth.getSession);
const onAuthStateChange = vi.mocked(supabase.auth.onAuthStateChange);

function StatusProbe() {
  const { status } = useSession();
  return <p>durum: {status}</p>;
}

const FAKE_SESSION = { user: { id: 'u1' } } as unknown as Session;

describe('useSession', () => {
  let authCallback: ((event: string, session: Session | null) => void) | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    onAuthStateChange.mockImplementation((cb) => {
      authCallback = cb as typeof authCallback;
      return { data: { subscription: { unsubscribe: vi.fn() } } } as unknown as ReturnType<
        typeof supabase.auth.onAuthStateChange
      >;
    });
  });

  it('başlangıçta loading, getSession sonucu oturum yoksa anonymous', async () => {
    let resolve!: (v: { data: { session: Session | null } }) => void;
    getSession.mockReturnValue(new Promise((r) => { resolve = r; }) as ReturnType<typeof supabase.auth.getSession>);
    render(<SessionProvider><StatusProbe /></SessionProvider>);
    expect(screen.getByText('durum: loading')).toBeInTheDocument();
    await act(async () => { resolve({ data: { session: null } }); });
    expect(screen.getByText('durum: anonymous')).toBeInTheDocument();
  });

  it('oturum varsa authenticated', async () => {
    getSession.mockResolvedValue({ data: { session: FAKE_SESSION }, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.getSession>>);
    render(<SessionProvider><StatusProbe /></SessionProvider>);
    await waitFor(() => expect(screen.getByText('durum: authenticated')).toBeInTheDocument());
  });

  it('onAuthStateChange değişimi durumu günceller (giriş → çıkış)', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.getSession>>);
    render(<SessionProvider><StatusProbe /></SessionProvider>);
    await waitFor(() => expect(screen.getByText('durum: anonymous')).toBeInTheDocument());
    act(() => authCallback?.('SIGNED_IN', FAKE_SESSION));
    expect(screen.getByText('durum: authenticated')).toBeInTheDocument();
    act(() => authCallback?.('SIGNED_OUT', null));
    expect(screen.getByText('durum: anonymous')).toBeInTheDocument();
  });

  it('provider dışında kullanılırsa anlaşılır hata fırlatır', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<StatusProbe />)).toThrow(/SessionProvider/);
    spy.mockRestore();
  });
});
```

- [ ] **Step 2: Çalıştır, düştüğünü gör**

- [ ] **Step 3: Implementasyon**

`apps/web/src/hooks/use-session.tsx`:

```tsx
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionContextValue {
  status: SessionStatus;
  session: Session | null;
}

const SessionContext = createContext<SessionContextValue | null>(null);

// teknik-mimari.md §10.1 hooks/useSession — Supabase Auth oturumunun tek
// kaynağı. İlk yüklemede getSession, sonrasında onAuthStateChange aboneliği
// (implicit flow'da e-posta linkleri de bu kanaldan oturum açar).
export function SessionProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<SessionContextValue>({ status: 'loading', session: null });

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setValue({ status: data.session ? 'authenticated' : 'anonymous', session: data.session });
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setValue({ status: session ? 'authenticated' : 'anonymous', session });
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession yalnız <SessionProvider> içinde kullanılabilir');
  return ctx;
}
```

- [ ] **Step 4: Testler yeşil + tam kapı**
- [ ] **Step 5: Commit** — `feat(auth): SessionProvider/useSession — oturum durumunun tek kaynağı` (+trailer)

---

### Görev 4: Migration — accept_invitation + get_invitation_preview + pgTAP

**Files:**
- Create: `supabase/migrations/20260728100000_invite_accept.sql`
- Test: `supabase/tests/database/06_invite_accept.sql`

**Interfaces:**
- Produces: RPC `public.accept_invitation(p_token text) returns uuid` (dönen değer: organization_id; hatalar makine-okunur mesajla: `davet_bulunamadi`, `davet_kullanilmis`, `davet_suresi_dolmus`, `eposta_eslesmiyor`, `yetkisiz`); RPC `public.get_invitation_preview(p_token text) returns table(organization_name text, invite_role text, invite_email text, invite_status text)` (`invite_status`: `valid|used|expired`; bilinmeyen token = boş sonuç). Görev 11 EF'i ve Görev 12 ekranı bunları çağırır.

- [ ] **Step 1: Önce pgTAP testini yaz** — `supabase/tests/database/06_invite_accept.sql`:

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- ── Kurulum (postgres rolü; RLS bypass) ─────────────────────────────
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa6-0000-0000-0000-000000000001','authenticated','authenticated','owner-f@test.local'),
  ('00000000-0000-0000-0000-000000000000','ccccccc6-0000-0000-0000-000000000001','authenticated','authenticated','davetli@test.local'),
  ('00000000-0000-0000-0000-000000000000','ddddddd6-0000-0000-0000-000000000001','authenticated','authenticated','baskasi@test.local');
insert into organizations (id, name, slug) values
  ('66666666-1111-1111-1111-111111111111','Okul F','okul-f-test');
insert into organization_members (organization_id, user_id, role) values
  ('66666666-1111-1111-1111-111111111111','aaaaaaa6-0000-0000-0000-000000000001','owner');
insert into invitations (organization_id, email, role, token, invited_by, expires_at) values
  ('66666666-1111-1111-1111-111111111111','davetli@test.local','teacher','tok-f-gecerli','aaaaaaa6-0000-0000-0000-000000000001', now() + interval '7 days'),
  ('66666666-1111-1111-1111-111111111111','davetli@test.local','teacher','tok-f-suresi-dolmus','aaaaaaa6-0000-0000-0000-000000000001', now() - interval '1 day');

-- ── Yapı ────────────────────────────────────────────────────────────
select has_function('public','accept_invitation', array['text'], 'accept_invitation fonksiyonu var');
select has_function('public','get_invitation_preview', array['text'], 'get_invitation_preview fonksiyonu var');

-- ── Önizleme: anon rolüyle token yeter ──────────────────────────────
set local role anon;
select results_eq(
  $$select organization_name || '|' || invite_role || '|' || invite_status from public.get_invitation_preview('tok-f-gecerli')$$,
  array['Okul F|teacher|valid'::text], 'anon: geçerli token önizlemesi org adı + rol + valid döner');
select is_empty(
  $$select * from public.get_invitation_preview('tok-yok')$$, 'anon: bilinmeyen token boş sonuç');
select results_eq(
  $$select invite_status from public.get_invitation_preview('tok-f-suresi-dolmus')$$,
  array['expired'::text], 'anon: süresi dolmuş token expired döner');

-- ── Kabul: anon reddedilir ──────────────────────────────────────────
select throws_ok(
  $$select public.accept_invitation('tok-f-gecerli')$$,
  'P0001', 'yetkisiz', 'anon accept_invitation çağıramaz');

-- ── Kabul: yanlış e-postalı kullanıcı reddedilir ────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"ddddddd6-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$select public.accept_invitation('tok-f-gecerli')$$,
  'P0001', 'eposta_eslesmiyor', 'davet başka e-postaya: reddedilir');

-- ── Kabul: doğru kullanıcı üyelik kazanır ───────────────────────────
select set_config('request.jwt.claims',
  '{"sub":"ccccccc6-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq(
  $$select public.accept_invitation('tok-f-gecerli')::text$$,
  array['66666666-1111-1111-1111-111111111111'::text], 'geçerli kabul org id döner');
select results_eq(
  $$select role || '|' || status from organization_members
    where user_id='ccccccc6-0000-0000-0000-000000000001'
      and organization_id='66666666-1111-1111-1111-111111111111'$$,
  array['teacher|active'::text], 'üyelik teacher/active olarak açıldı');
select isnt_empty(
  $$select 1 from invitations where token='tok-f-gecerli' and accepted_at is not null$$,
  'davet accepted_at ile işaretlendi');

-- ── Kabul: aynı token ikinci kez kullanılamaz ───────────────────────
select throws_ok(
  $$select public.accept_invitation('tok-f-gecerli')$$,
  'P0001', 'davet_kullanilmis', 'kullanılmış davet reddedilir');

-- ── Kabul: süresi dolmuş / bilinmeyen token ─────────────────────────
select throws_ok(
  $$select public.accept_invitation('tok-f-suresi-dolmus')$$,
  'P0001', 'davet_suresi_dolmus', 'süresi dolmuş davet reddedilir');
select throws_ok(
  $$select public.accept_invitation('tok-yok')$$,
  'P0001', 'davet_bulunamadi', 'bilinmeyen token reddedilir');

select * from finish();
rollback;
```

Not: `throws_ok` DAİMA 4-argümanlı biçimde (Aşama 0-2 dersi — 3-arg biçim 5 baytlık 2. argümanı errcode sanır).

- [ ] **Step 2: Testi çalıştır, düştüğünü gör** — repo kökünde:

```bash
export PATH="/c/Users/omrko/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
supabase test db
```

Beklenen: 06 dosyası "has_function ... failed" ile kırmızı; 01-05 yeşil kalır.

- [ ] **Step 3: Migration'ı yaz** — `supabase/migrations/20260728100000_invite_accept.sql`:

```sql
-- Davet kabulü (teknik-mimari.md §5.3, §3.1 "üyelik → Edge Function").
-- İş kuralı burada (security definer, pgTAP ile test edilir); accept-invite
-- Edge Function'ı yalnız kimlik doğrulayıp bu RPC'yi çağıran ince katmandır.

-- Token'la davet önizlemesi: token'a sahip olmak yetkidir (henüz hesabı
-- olmayan davetli görecek) — yalnız org adı + rol + e-posta + durum sızar.
create or replace function public.get_invitation_preview(p_token text)
returns table (organization_name text, invite_role text, invite_email text, invite_status text)
language sql
stable
security definer
set search_path = public
as $$
  select o.name,
         i.role,
         i.email,
         case
           when i.accepted_at is not null then 'used'
           when i.expires_at < now() then 'expired'
           else 'valid'
         end
  from invitations i
  join organizations o on o.id = i.organization_id
  where i.token = p_token;
$$;

-- Daveti kabul et: çağıran auth kullanıcısının e-postası davet e-postasıyla
-- eşleşmeli; tek kullanımlık + süreli (§5.3). Dönen değer: organization_id.
create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv invitations%rowtype;
  v_user uuid := auth.uid();
  v_email text;
begin
  if v_user is null then
    raise exception 'yetkisiz';
  end if;

  select * into v_inv from invitations where token = p_token;
  if not found then
    raise exception 'davet_bulunamadi';
  end if;
  if v_inv.accepted_at is not null then
    raise exception 'davet_kullanilmis';
  end if;
  if v_inv.expires_at < now() then
    raise exception 'davet_suresi_dolmus';
  end if;

  select email into v_email from auth.users where id = v_user;
  if v_email is null or lower(v_email) <> lower(v_inv.email) then
    raise exception 'eposta_eslesmiyor';
  end if;

  insert into organization_members (organization_id, user_id, role, status, invited_by)
  values (v_inv.organization_id, v_user, v_inv.role, 'active', v_inv.invited_by)
  on conflict (organization_id, user_id)
  do update set role = excluded.role, status = 'active';

  update invitations set accepted_at = now() where id = v_inv.id;

  return v_inv.organization_id;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════
-- Yetkiler (§7 kuralı: her migration kendi grant bloğunu taşır).
-- Önizleme anon'a açık (token = yetki); kabul yalnız oturumlu kullanıcı.
-- ═══════════════════════════════════════════════════════════════════
revoke execute on function public.get_invitation_preview(text) from public;
grant execute on function public.get_invitation_preview(text) to anon, authenticated, service_role;

revoke execute on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated, service_role;
```

- [ ] **Step 4: Migration'ı uygula + testleri koş**

```bash
export PATH="/c/Users/omrko/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
supabase db reset && supabase test db
```

Beklenen: 6 dosya, tüm assert'ler yeşil (01-05 regresyonu dahil).

- [ ] **Step 5: Commit** — `feat(auth): davet kabul RPC'leri (accept_invitation + önizleme) + pgTAP` (+trailer)

---

### Görev 5: OrganizationProvider / useOrganization / usePermission

**Files:**
- Create: `apps/web/src/hooks/use-organization.tsx`
- Create: `apps/web/src/hooks/use-permission.ts`
- Test: `apps/web/tests/hooks/use-organization.test.tsx`

**Interfaces:**
- Consumes: `supabase`, `useSession` (yalnız `status`/`session.user.id`), `createQueryClient`, `Role`, `roleCan`.
- Produces:

```ts
export interface Membership {
  organizationId: string;
  role: Role;
  organization: { id: string; name: string; slug: string; logoUrl: string | null };
}
export interface OrganizationContextValue {
  status: 'loading' | 'ready' | 'error';
  memberships: Membership[];
  organization: Membership | null;      // aktif organizasyon (üyelik+rol birlikte)
  setActiveOrganization: (organizationId: string) => void;
  refetch: () => void;
}
export function useOrganization(): OrganizationContextValue;
export const membershipKeys = { all: (userId: string) => ['user', userId, 'memberships'] as const };
export function usePermission(): { can: (permission: PermissionKey) => boolean };
```

Davranış sözleşmesi: oturum `anonymous` → `status:'ready'`, boş liste; `loading` → `loading`. Aktif org localStorage `anaokulu.aktif-org-id` anahtarında saklanır; kayıtlı id üyeliklerde yoksa İLK üyelik seçilir; `setActiveOrganization` bilinmeyen id'yi yok sayar.

- [ ] **Step 1: Başarısız testleri yaz** — `apps/web/tests/hooks/use-organization.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { SessionContextValue } from '../../src/hooks/use-session';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));
vi.mock('../../src/hooks/use-session', () => ({
  useSession: vi.fn(),
}));

import { supabase } from '../../src/lib/supabase';
import { useSession } from '../../src/hooks/use-session';
import { createQueryClient } from '../../src/lib/query';
import { OrganizationProvider, useOrganization } from '../../src/hooks/use-organization';
import { usePermission } from '../../src/hooks/use-permission';

const mockedUseSession = vi.mocked(useSession);
const mockedFrom = vi.mocked(supabase.from);

const ROWS = [
  { organization_id: 'org-1', role: 'owner', organizations: { id: 'org-1', name: 'Okul Bir', slug: 'okul-bir', logo_url: null } },
  { organization_id: 'org-2', role: 'teacher', organizations: { id: 'org-2', name: 'Okul İki', slug: 'okul-iki', logo_url: null } },
];

function mockMembershipQuery(result: { data: unknown; error: unknown }) {
  const eqStatus = vi.fn().mockResolvedValue(result);
  const eqUser = vi.fn(() => ({ eq: eqStatus }));
  const select = vi.fn(() => ({ eq: eqUser }));
  mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);
  return { select, eqUser, eqStatus };
}

function authenticated(userId = 'u1'): SessionContextValue {
  return { status: 'authenticated', session: { user: { id: userId } } as SessionContextValue['session'] };
}

function Probe() {
  const { status, organization, memberships, setActiveOrganization } = useOrganization();
  const { can } = usePermission();
  return (
    <div>
      <p>durum: {status}</p>
      <p>aktif: {organization ? `${organization.organization.name} (${organization.role})` : 'yok'}</p>
      <p>üyelik: {memberships.length}</p>
      <p>çocuk-ekleme: {can('child.create') ? 'evet' : 'hayır'}</p>
      <button onClick={() => setActiveOrganization('org-2')}>org-2 seç</button>
    </div>
  );
}

function renderProbe() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <OrganizationProvider>
        <Probe />
      </OrganizationProvider>
    </QueryClientProvider>,
  );
}

describe('useOrganization + usePermission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('anonim oturumda sorgu atmadan ready + boş liste', () => {
    mockedUseSession.mockReturnValue({ status: 'anonymous', session: null });
    renderProbe();
    expect(screen.getByText('durum: ready')).toBeInTheDocument();
    expect(screen.getByText('üyelik: 0')).toBeInTheDocument();
    expect(mockedFrom).not.toHaveBeenCalled();
  });

  it('üyelikler yüklenir; ilk üyelik aktif olur; izinler role göre', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    const q = mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('durum: ready')).toBeInTheDocument());
    expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument();
    expect(screen.getByText('çocuk-ekleme: evet')).toBeInTheDocument();
    // RLS'e ek istemci filtresi: kendi satırları + aktif üyelik
    expect(q.eqUser).toHaveBeenCalledWith('user_id', 'u1');
    expect(q.eqStatus).toHaveBeenCalledWith('status', 'active');
  });

  it('setActiveOrganization localStorage yazar ve rolü değiştirir', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'org-2 seç' }));
    expect(screen.getByText('aktif: Okul İki (teacher)')).toBeInTheDocument();
    expect(screen.getByText('çocuk-ekleme: hayır')).toBeInTheDocument(); // teacher child.create yapamaz
    expect(window.localStorage.getItem('anaokulu.aktif-org-id')).toBe('org-2');
  });

  it('localStorage kayıtlı ama artık üye olunmayan org yok sayılır', async () => {
    window.localStorage.setItem('anaokulu.aktif-org-id', 'org-silinmis');
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: ROWS, error: null });
    renderProbe();
    await waitFor(() => expect(screen.getByText('aktif: Okul Bir (owner)')).toBeInTheDocument());
  });

  it('sorgu hatası status=error üretir', async () => {
    mockedUseSession.mockReturnValue(authenticated());
    mockMembershipQuery({ data: null, error: { message: 'boom' } });
    renderProbe();
    await waitFor(() => expect(screen.getByText('durum: error')).toBeInTheDocument());
  });
});
```

- [ ] **Step 2: Çalıştır, düştüğünü gör**
- [ ] **Step 3: Implementasyon**

`apps/web/src/hooks/use-organization.tsx`:

```tsx
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Role } from '@shared/roles';
import { supabase } from '../lib/supabase';
import { useSession } from './use-session';

export interface Membership {
  organizationId: string;
  role: Role;
  organization: { id: string; name: string; slug: string; logoUrl: string | null };
}

export interface OrganizationContextValue {
  status: 'loading' | 'ready' | 'error';
  memberships: Membership[];
  organization: Membership | null;
  setActiveOrganization: (organizationId: string) => void;
  refetch: () => void;
}

interface MembershipRow {
  organization_id: string;
  role: Role;
  organizations: { id: string; name: string; slug: string; logo_url: string | null };
}

const ACTIVE_ORG_KEY = 'anaokulu.aktif-org-id';

// §10.2 istisnası (plan Global Constraints): bu sorgu org'u ÇÖZEN sorgudur —
// key kullanıcıyla başlar. Org'lu tüm sonraki sorgular ['org', orgId, ...].
export const membershipKeys = {
  all: (userId: string) => ['user', userId, 'memberships'] as const,
};

async function fetchMemberships(userId: string): Promise<Membership[]> {
  // RLS zaten kendi org'larına daraltır; user_id/status filtresi istemci
  // sözleşmesidir (org'daki DİĞER üyelerin satırları da SELECT'e açık).
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization_id, role, organizations(id, name, slug, logo_url)')
    .eq('user_id', userId)
    .eq('status', 'active');
  if (error) throw new Error(error.message);
  return (data as unknown as MembershipRow[]).map((row) => ({
    organizationId: row.organization_id,
    role: row.role,
    organization: {
      id: row.organizations.id,
      name: row.organizations.name,
      slug: row.organizations.slug,
      logoUrl: row.organizations.logo_url,
    },
  }));
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const { status: sessionStatus, session } = useSession();
  const userId = session?.user.id;
  const [storedOrgId, setStoredOrgId] = useState<string | null>(() =>
    window.localStorage.getItem(ACTIVE_ORG_KEY),
  );

  const query = useQuery({
    queryKey: membershipKeys.all(userId ?? 'anonim'),
    queryFn: () => fetchMemberships(userId as string),
    enabled: sessionStatus === 'authenticated' && Boolean(userId),
  });

  const memberships = useMemo(() => query.data ?? [], [query.data]);

  const organization = useMemo(() => {
    if (memberships.length === 0) return null;
    return memberships.find((m) => m.organizationId === storedOrgId) ?? memberships[0];
  }, [memberships, storedOrgId]);

  const setActiveOrganization = useCallback(
    (organizationId: string) => {
      if (!memberships.some((m) => m.organizationId === organizationId)) return;
      window.localStorage.setItem(ACTIVE_ORG_KEY, organizationId);
      setStoredOrgId(organizationId);
    },
    [memberships],
  );

  const status: OrganizationContextValue['status'] =
    sessionStatus === 'loading' || (sessionStatus === 'authenticated' && query.isPending)
      ? 'loading'
      : query.isError
        ? 'error'
        : 'ready';

  const value = useMemo<OrganizationContextValue>(
    () => ({
      status,
      memberships,
      organization,
      setActiveOrganization,
      refetch: () => void query.refetch(),
    }),
    [status, memberships, organization, setActiveOrganization, query],
  );

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization(): OrganizationContextValue {
  const ctx = useContext(OrganizationContext);
  if (!ctx) throw new Error('useOrganization yalnız <OrganizationProvider> içinde kullanılabilir');
  return ctx;
}
```

`apps/web/src/hooks/use-permission.ts`:

```ts
import { roleCan, type PermissionKey } from '@shared/permissions';
import { useOrganization } from './use-organization';

// teknik-mimari.md §10.5 — görsel kolaylık, güvenlik DEĞİL (gerçek kontrol
// RLS + Edge Function). Aktif org yoksa her şey false.
export function usePermission(): { can: (permission: PermissionKey) => boolean } {
  const { organization } = useOrganization();
  return {
    can: (permission: PermissionKey) =>
      organization ? roleCan(organization.role, permission) : false,
  };
}
```

- [ ] **Step 4: Testler yeşil + tam kapı**
- [ ] **Step 5: Commit** — `feat(auth): useOrganization/usePermission — aktif okul + rol bağlamı` (+trailer)

---

### Görev 6: Rota korumaları + yeni route ağacı + /no-organization

**Files:**
- Create: `apps/web/src/routes/guards.tsx`
- Create: `apps/web/src/routes/no-organization.tsx`
- Create: `apps/web/src/routes/router.tsx`
- Create: `apps/web/src/providers.tsx`
- Modify: `apps/web/src/main.tsx`
- Test: `apps/web/tests/routes/guards.test.tsx`

**Interfaces:**
- Consumes: `useSession`, `useOrganization`, `signOut` (Görev 7'de gelecek — bu görevde `/no-organization` çıkış butonu `features/auth/api`'nin `signOut`'unu import eder; Görev 7 henüz yoksa bu görev api.ts'in YALNIZ signOut'lu minimal halini oluşturur, Görev 7 dosyayı genişletir):

```ts
// features/auth/api.ts (bu görevdeki minimal biçim)
import { supabase } from '../../lib/supabase';
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
```

- Produces: `RequireAuth`, `RedirectIfAuth`, `RequireOrg` (hepsi `<Outlet/>` tabanlı layout guard); `routes: RouteObject[]` + `createAppRouter()` (`routes/router.tsx`); `Providers({children})` (QueryClientProvider + SessionProvider + OrganizationProvider). Auth sayfa rotaları Görev 8-12'de doldurulacak — bu görevde auth sayfaları için geçici yer tutucu YOK; ağaç yalnız login yolunu `<LoginPlaceholder/>` yerine gerçek dosya gelene dek **`null` element'li route** olarak DEĞİL, aşağıdaki gibi kurulur: Görev 6 ağacı kurar ama `routes/auth/*` importlarını içermez; onların yerine ağaçta yalnız `path` tanımlı `element: <AuthRouteBekleniyor/>` (guards.tsx içinde, "Bu ekran Görev 8-12'de" yazan tek satırlık, DEV amaçlı) kullanılır ve Görev 8-12 kendi rotasını gerçek sayfayla değiştirir.

**Route ağacı (hedef biçim — `routes/router.tsx`):**

```tsx
import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from '../components/layout/app-shell';
import { AuthLayout } from '../components/layout/auth-layout';
import App from '../App';
import { RequireAuth, RedirectIfAuth, RequireOrg, AuthRouteBekleniyor } from './guards';
import NoOrganizationPage from './no-organization';

export const routes: RouteObject[] = [
  {
    element: <RedirectIfAuth />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <AuthRouteBekleniyor /> },
          { path: '/register', element: <AuthRouteBekleniyor /> },
          { path: '/forgot-password', element: <AuthRouteBekleniyor /> },
        ],
      },
    ],
  },
  {
    // Oturum durumundan bağımsız erişilebilir auth sayfaları:
    // reset-password (recovery oturumu authenticated sayılır),
    // verify-email (kayıt sonrası bilgi), invite (iki akış da mümkün).
    element: <AuthLayout />,
    children: [
      { path: '/reset-password', element: <AuthRouteBekleniyor /> },
      { path: '/verify-email', element: <AuthRouteBekleniyor /> },
      { path: '/invite/:token', element: <AuthRouteBekleniyor /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AuthLayout />,
        children: [{ path: '/no-organization', element: <NoOrganizationPage /> }],
      },
      {
        element: <RequireOrg />,
        children: [
          {
            element: <AppShell />,
            children: [{ index: true, element: <App /> }],
          },
        ],
      },
    ],
  },
];

// /dev/showcase YALNIZ geliştirmede, ağacın DIŞINDA top-level (kendi Toaster'ı).
if (import.meta.env.DEV) {
  routes.push({
    path: '/dev/showcase',
    lazy: async () => {
      const { default: Component } = await import('./dev/showcase');
      return { Component };
    },
  });
}

export function createAppRouter() {
  return createBrowserRouter(routes);
}
```

NOT — AuthLayout bu görevde HENÜZ YOK (Görev 7): bu görev `components/layout/auth-layout.tsx`'in İSKELETİNİ oluşturur (aşağıda), Görev 7 marka/Toaster/stil detayını tamamlar:

```tsx
import { Outlet } from 'react-router';

export function AuthLayout() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-natural-surface p-4">
      <main className="w-full max-w-sm">
        <Outlet />
      </main>
    </div>
  );
}
```

`routes/guards.tsx`:

```tsx
import { Navigate, Outlet, useLocation } from 'react-router';
import { Skeleton } from '../components/ui/skeleton';
import { useSession } from '../hooks/use-session';
import { useOrganization } from '../hooks/use-organization';

// §10.3 yükleniyor durumu — spinner değil iskelet.
export function FullPageLoading() {
  return (
    <div
      role="status"
      aria-label="Yükleniyor"
      className="flex min-h-dvh items-center justify-center bg-natural-surface p-8"
    >
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

// Görev 8-12 gelene dek auth path'lerinin geçici gövdesi.
export function AuthRouteBekleniyor() {
  return <p className="text-body text-natural-text-secondary">Bu ekran sonraki görevlerde eklenecek.</p>;
}

export function RequireAuth() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <FullPageLoading />;
  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

export function RedirectIfAuth() {
  const { status } = useSession();
  if (status === 'loading') return <FullPageLoading />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <Outlet />;
}

export function RequireOrg() {
  const { status, memberships } = useOrganization();
  if (status === 'loading') return <FullPageLoading />;
  if (memberships.length === 0) return <Navigate to="/no-organization" replace />;
  return <Outlet />;
}
```

`routes/no-organization.tsx` (§10.3 boş durum + hata durumu):

```tsx
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { School } from 'lucide-react';
import { EmptyState } from '../components/ui/empty-state';
import { Button } from '../components/ui/button';
import { useOrganization } from '../hooks/use-organization';
import { signOut } from '../features/auth/api';

// Oturumlu ama hiçbir okula üye olmayan kullanıcı (yeni doğrulanmış owner
// adayı dahil). Okul kurulum sihirbazı (§11.1 #5 /onboarding) Aşama 6'nın
// Hafta-6 işidir — o gelene dek yönlendirme metni gösterilir.
export default function NoOrganizationPage() {
  const { status, refetch } = useOrganization();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const cikis = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  if (status === 'error') {
    return (
      <EmptyState
        title="Üyelik bilgileri yüklenemedi"
        description="Bağlantıda bir sorun oldu."
        action={<Button onClick={() => refetch()}>Tekrar dene</Button>}
      />
    );
  }

  return (
    <EmptyState
      icon={<School size={32} aria-hidden />}
      title="Henüz bir okula üyeliğin yok"
      description="Okul kurulum sihirbazı çok yakında burada olacak. Bir okula davet edildiysen davet bağlantısını kullan."
      action={
        <Button variant="secondary" loading={signingOut} onClick={() => void cikis()}>
          Çıkış Yap
        </Button>
      }
    />
  );
}
```

(Metinler bu sayfa için `features/auth/messages.ts`'e Görev 7'de taşınır — bu görevde geçici olarak sayfada kalması KABUL EDİLMEZ; Görev 6 implementer'ı `features/auth/messages.ts`'i şu minimal içerikle oluşturur ve sayfa oradan okur:)

```ts
// features/auth/messages.ts — Görev 7 genişletecek.
export const AUTH_METIN = {
  noOrganization: {
    baslik: 'Henüz bir okula üyeliğin yok',
    aciklama:
      'Okul kurulum sihirbazı çok yakında burada olacak. Bir okula davet edildiysen davet bağlantısını kullan.',
    hataBaslik: 'Üyelik bilgileri yüklenemedi',
    hataAciklama: 'Bağlantıda bir sorun oldu.',
    tekrarDene: 'Tekrar dene',
    cikis: 'Çıkış Yap',
  },
} as const;
```

`providers.tsx`:

```tsx
import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from './lib/query';
import { SessionProvider } from './hooks/use-session';
import { OrganizationProvider } from './hooks/use-organization';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <OrganizationProvider>{children}</OrganizationProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
```

`main.tsx` (yeni tam hali):

```tsx
import '@fontsource-variable/inter';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { Providers } from './providers';
import { createAppRouter } from './routes/router';
import './styles/app.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={createAppRouter()} />
    </Providers>
  </StrictMode>
);
```

- [ ] **Step 1: Başarısız testleri yaz** — `apps/web/tests/routes/guards.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, Outlet } from 'react-router';
import type { SessionContextValue } from '../../src/hooks/use-session';
import type { OrganizationContextValue, Membership } from '../../src/hooks/use-organization';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));

import { useSession } from '../../src/hooks/use-session';
import { useOrganization } from '../../src/hooks/use-organization';
import { RequireAuth, RedirectIfAuth, RequireOrg } from '../../src/routes/guards';

const mockedSession = vi.mocked(useSession);
const mockedOrg = vi.mocked(useOrganization);

function session(status: SessionContextValue['status']): SessionContextValue {
  return { status, session: status === 'authenticated' ? ({ user: { id: 'u1' } } as SessionContextValue['session']) : null };
}
function orgValue(partial: Partial<OrganizationContextValue>): OrganizationContextValue {
  return {
    status: 'ready', memberships: [], organization: null,
    setActiveOrganization: vi.fn(), refetch: vi.fn(), ...partial,
  };
}
const UYELIK = { organizationId: 'org-1', role: 'owner', organization: { id: 'org-1', name: 'Okul', slug: 'okul', logoUrl: null } } as Membership;

function renderTree(guard: 'auth' | 'redirect' | 'org', initialPath: string) {
  const guarded =
    guard === 'auth' ? <RequireAuth /> : guard === 'redirect' ? <RedirectIfAuth /> : <RequireOrg />;
  const router = createMemoryRouter(
    [
      { element: guarded, children: [{ path: '/korunan', element: <p>korunan içerik</p> }] },
      { path: '/login', element: <p>login sayfası</p> },
      { path: '/', element: <p>panel</p> },
      { path: '/no-organization', element: <p>okul yok</p> },
      { path: '/korunan-disi', element: <Outlet /> },
    ],
    { initialEntries: [initialPath] },
  );
  return render(<RouterProvider router={router} />);
}

describe('rota korumaları', () => {
  beforeEach(() => vi.clearAllMocks());

  it('RequireAuth: loading iskelet gösterir (role=status)', () => {
    mockedSession.mockReturnValue(session('loading'));
    renderTree('auth', '/korunan');
    expect(screen.getByRole('status', { name: 'Yükleniyor' })).toBeInTheDocument();
  });

  it('RequireAuth: anonim /login yönlendirir', () => {
    mockedSession.mockReturnValue(session('anonymous'));
    renderTree('auth', '/korunan');
    expect(screen.getByText('login sayfası')).toBeInTheDocument();
  });

  it('RequireAuth: oturumlu içerik render eder', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    renderTree('auth', '/korunan');
    expect(screen.getByText('korunan içerik')).toBeInTheDocument();
  });

  it('RedirectIfAuth: oturumlu / yönlendirir, anonim içerik gösterir', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    renderTree('redirect', '/korunan');
    expect(screen.getByText('panel')).toBeInTheDocument();
    mockedSession.mockReturnValue(session('anonymous'));
    renderTree('redirect', '/korunan');
    expect(screen.getByText('korunan içerik')).toBeInTheDocument();
  });

  it('RequireOrg: üyelik yoksa /no-organization, varsa içerik', () => {
    mockedOrg.mockReturnValue(orgValue({ memberships: [] }));
    renderTree('org', '/korunan');
    expect(screen.getByText('okul yok')).toBeInTheDocument();
    mockedOrg.mockReturnValue(orgValue({ memberships: [UYELIK], organization: UYELIK }));
    renderTree('org', '/korunan');
    expect(screen.getByText('korunan içerik')).toBeInTheDocument();
  });

  it('RequireOrg: loading iskelet', () => {
    mockedOrg.mockReturnValue(orgValue({ status: 'loading' }));
    renderTree('org', '/korunan');
    expect(screen.getByRole('status', { name: 'Yükleniyor' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Çalıştır — düşer** ("guards yok")
- [ ] **Step 3: Yukarıdaki dosyaları oluştur/değiştir** (guards, no-organization, minimal messages.ts + minimal api.ts (yalnız signOut), auth-layout iskeleti, router.tsx, providers.tsx, main.tsx)
- [ ] **Step 4: Testler yeşil + tam kapı** — mevcut `tests/ui/layout.test.tsx` bozulmamalı (AppShell'e dokunulmadı); `npm run build` showcase'in prod'a sızmadığını da doğrular.
- [ ] **Step 5: Commit** — `feat(auth): rota korumaları + auth route ağacı + /no-organization` (+trailer)

---

### Görev 7: AuthLayout tamamlanışı + auth metinleri + mapAuthError + api.ts

**Files:**
- Modify: `apps/web/src/components/layout/auth-layout.tsx`
- Create: `apps/web/src/lib/brand.ts`
- Modify: `apps/web/src/features/auth/messages.ts` (tam genişletme)
- Modify: `apps/web/src/features/auth/api.ts` (tam genişletme)
- Test: `apps/web/tests/features/auth-messages.test.ts`, `apps/web/tests/ui/auth-layout.test.tsx`

**Interfaces:**
- Produces:

```ts
// lib/brand.ts
export const URUN_ADI = 'Anaokulu Yönetimi';

// features/auth/api.ts — tam yüzey (signOut Görev 6'dan kalır)
export async function signIn(input: LoginInput): Promise<void>;
export async function signUpOwner(input: RegisterInput): Promise<void>;       // emailRedirectTo: `${window.location.origin}/login`
export async function signOut(): Promise<void>;
export async function sendPasswordReset(email: string): Promise<void>;         // redirectTo: `${window.location.origin}/reset-password`
export async function updatePassword(newPassword: string): Promise<void>;
export async function resendSignupEmail(email: string): Promise<void>;         // supabase.auth.resend({ type: 'signup', email })

// features/auth/messages.ts
export const AUTH_METIN: { login: …; register: …; verifyEmail: …; forgot: …; reset: …; invite: …; noOrganization: … };
export function mapAuthError(error: unknown): string;
```

- `AUTH_METIN` içeriği (ekran görevleri bu anahtarları AYNEN kullanır):
  - `login`: baslik "Giriş Yap" · aciklama "Okul panelinize erişin." · submit "Giriş Yap" · kayitYonlendirme "Hesabın yok mu?" · kayitLink "Okul hesabı aç" · sifreLink "Şifremi unuttum"
  - `register`: baslik "Okul Hesabı Aç" · aciklama "14 gün ücretsiz deneme — kredi kartı gerekmez." · submit "Hesap Aç" · girisYonlendirme "Zaten hesabın var mı?" · girisLink "Giriş yap"
  - `verifyEmail`: baslik "E-postanı doğrula" · aciklama(email: string) `${email} adresine bir doğrulama bağlantısı gönderdik. Gelen kutunu (ve spam klasörünü) kontrol et.` · tekrarGonder "Doğrulama e-postasını tekrar gönder" · tekrarGonderildi "Doğrulama e-postası yeniden gönderildi." · girisLink "Girişe dön"
  - `forgot`: baslik "Şifremi Unuttum" · aciklama "E-posta adresini gir; şifre sıfırlama bağlantısı gönderelim." · submit "Bağlantı Gönder" · gonderildiBaslik "Bağlantı gönderildi" · gonderildiAciklama "E-posta adresin sistemde kayıtlıysa şifre sıfırlama bağlantısı birazdan gelen kutunda olacak." · girisLink "Girişe dön"
  - `reset`: baslik "Yeni Şifre Belirle" · submit "Şifreyi Güncelle" · basarili "Şifren güncellendi." · linkGecersizBaslik "Bağlantı geçersiz veya süresi dolmuş" · linkGecersizAciklama "Şifre sıfırlama bağlantısını yeniden iste." · yenidenIsteLink "Yeni bağlantı iste"
  - `invite`: baslik "Okul Daveti" · kabulEt "Daveti Kabul Et" · kabulEdildi "Davet kabul edildi — hoş geldin!" · rolEtiketi(role) → role Türkçe karşılığı (`owner→Kurucu, admin→Yönetici, teacher→Öğretmen, parent→Veli` — role-badge.tsx ile aynı sözlük) · davetMetni(orgName, rolAdi) `${orgName} okuluna ${rolAdi} olarak davet edildin.` · hesapOlusturBaslik "Hesabını oluştur" · hesapOlusturAciklama(email) `Davet ${email} adresine gönderildi; bu adresle bir hesap oluşturup daveti kabul edeceksin.` · farkliHesap(email) `Bu davet ${email} için. Bu adresle giriş yapman gerekiyor.` · girisYap "Giriş Yap" · cikisVeGiris "Çıkış yapıp doğru hesapla gir" · gecersizBaslik "Davet geçersiz" · kullanilmisAciklama "Bu davet daha önce kullanılmış." · suresiDolmusAciklama "Bu davetin süresi dolmuş. Okul yöneticisinden yeni davet iste." · bulunamadiAciklama "Böyle bir davet bulunamadı. Bağlantıyı kontrol et."
  - `hata`: genel "Bir şeyler ters gitti. Lütfen tekrar dene."
- `mapAuthError` supabase `AuthApiError.code` eşlemesi (isAuthApiError ile):

```ts
import { isAuthApiError } from '@supabase/supabase-js';

const AUTH_HATA_MESAJLARI: Record<string, string> = {
  invalid_credentials: 'E-posta veya şifre hatalı.',
  email_not_confirmed: 'E-posta adresin henüz doğrulanmamış. Gelen kutunu kontrol et.',
  user_already_exists: 'Bu e-posta ile bir hesap zaten var.',
  email_exists: 'Bu e-posta ile bir hesap zaten var.',
  over_email_send_rate_limit: 'Çok sık e-posta istendi. Biraz bekleyip tekrar dene.',
  same_password: 'Yeni şifre eskisiyle aynı olamaz.',
  otp_expired: 'Bağlantının süresi dolmuş. Yeni bir bağlantı iste.',
  weak_password: 'Şifre yeterince güçlü değil (en az 10 karakter).',
};

export function mapAuthError(error: unknown): string {
  if (isAuthApiError(error) && error.code && AUTH_HATA_MESAJLARI[error.code]) {
    return AUTH_HATA_MESAJLARI[error.code];
  }
  return AUTH_METIN.hata.genel;
}
```

- AuthLayout son hali: marka bloğu (sage kare + `URUN_ADI`) + kart + `<Toaster />` (auth rotaları AppShell DIŞINDA — toast'lar için kendi mount'u gerekir; AppShell/showcase ile aynı anda render edilmediğinden çift mount oluşmaz — bu gerekçe koda yorum olarak yazılır):

```tsx
import { Outlet } from 'react-router';
import { Toaster } from '../ui/toast';
import { URUN_ADI } from '../../lib/brand';

export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-natural-surface p-4">
      <div className="flex flex-col items-center gap-3">
        <span
          aria-hidden
          className="flex size-12 items-center justify-center rounded-xl bg-natural-sage text-title font-bold text-natural-surface-raised"
        >
          {URUN_ADI.charAt(0)}
        </span>
        <p className="text-body font-semibold text-natural-text">{URUN_ADI}</p>
      </div>
      <main className="w-full max-w-sm rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-6 shadow-card">
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
```

**Adımlar:** (1) test yaz — `auth-messages.test.ts`: `mapAuthError`'ın `invalid_credentials` kodlu AuthApiError-benzeri nesneye Türkçe mesaj, bilinmeyen hataya genel mesaj döndürdüğü (gerçek `AuthApiError` üretmek yerine `isAuthApiError`'ın baktığı `__isAuthError` + `name:'AuthApiError'` + `status`/`code` alanlı nesne kur; implementer `node_modules/@supabase/auth-js` kaynağından doğrular) + `AUTH_METIN.invite.rolEtiketi('teacher')==='Öğretmen'`; `auth-layout.test.tsx`: marka adı görünür, Outlet içeriği kartta render olur; (2) düşt gör; (3) implement; (4) yeşil + tam kapı; (5) commit `feat(auth): AuthLayout + auth metin sözlüğü + hata eşleme + api yüzeyi` (+trailer).

---

### Görev 8: Login ekranı

**Files:**
- Modify: `apps/web/src/routes/router.tsx` (login rotasını gerçek sayfayla değiştir)
- Create: `apps/web/src/routes/auth/login.tsx`
- Test: `apps/web/tests/routes/login.test.tsx`

**Interfaces:**
- Consumes: `loginSchema/LoginInput`, `FormField/Input/Button/toast`, `signIn`, `AUTH_METIN.login`, `mapAuthError`.

`routes/auth/login.tsx`:

```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router';
import { loginSchema, type LoginInput } from '@shared/auth';
import { FormField } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast';
import { signIn } from '../../features/auth/api';
import { AUTH_METIN, mapAuthError } from '../../features/auth/messages';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await signIn(values);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? '/', { replace: true });
    } catch (error) {
      toast.error(mapAuthError(error));
    }
  });

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
      <div>
        <h1 className="text-title font-semibold text-natural-text">{AUTH_METIN.login.baslik}</h1>
        <p className="mt-2 text-body text-natural-text-secondary">{AUTH_METIN.login.aciklama}</p>
      </div>
      <FormField control={form.control} name="email" label="E-posta" required>
        {(field, meta) => (
          <Input
            {...field}
            id={meta.id}
            type="email"
            autoComplete="email"
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>
      <FormField control={form.control} name="password" label="Şifre" required>
        {(field, meta) => (
          <Input
            {...field}
            id={meta.id}
            type="password"
            autoComplete="current-password"
            error={meta.invalid}
            aria-describedby={meta.describedBy}
          />
        )}
      </FormField>
      <div className="flex flex-col gap-3">
        <Button type="submit" loading={form.formState.isSubmitting} className="w-full">
          {AUTH_METIN.login.submit}
        </Button>
        <Link
          to="/forgot-password"
          className="text-body text-natural-accent underline-offset-4 hover:underline"
        >
          {AUTH_METIN.login.sifreLink}
        </Link>
      </div>
      <p className="text-body text-natural-text-secondary">
        {AUTH_METIN.login.kayitYonlendirme}{' '}
        <Link to="/register" className="text-natural-accent underline-offset-4 hover:underline">
          {AUTH_METIN.login.kayitLink}
        </Link>
      </p>
    </form>
  );
}
```

(NOT: `Input`'un `error` prop adı Aşama 4 imzasıdır — implementer `components/ui/input.tsx`'ten imzayı doğrular; farklıysa gerçek imzaya uyar ve raporda not eder.)

**Test** (`tests/routes/login.test.tsx`) — `vi.mock('../../src/features/auth/api')` ile:
1. Geçerli girdiyle submit → `signIn` değerlerle çağrılır (e-posta küçük harfe normalize) → `/`'a gider (memory router'da `/` rotasına "panel" koy, görünürlüğünü bekle).
2. `signIn` `invalid_credentials` benzeri hatayla reject → ekranda toast metni "E-posta veya şifre hatalı." belirir (`await screen.findByText`; Toaster'ı test ağacına AuthLayout üzerinden koy — sonner dersi: toast tetiklenmeden render etmez).
3. Boş şifre → "Şifre gerekli" görünür, `signIn` HİÇ çağrılmaz.
4. Submit sırasında buton disabled (`signIn`'i çözülmeyen Promise yap, `aria-busy`/disabled doğrula).
Router kurulumunda `/login` + `/` rotalı `createMemoryRouter`; AuthLayout sarmalı.

**Adımlar:** test yaz → düş → implement (router.tsx'te `{ path: '/login', element: <AuthRouteBekleniyor /> }` → `<LoginPage />`) → yeşil + tam kapı → commit `feat(auth): giriş ekranı` (+trailer).

---

### Görev 9: Register + verify-email ekranları

**Files:**
- Modify: `apps/web/src/routes/router.tsx` (register + verify-email gerçek sayfalar)
- Create: `apps/web/src/routes/auth/register.tsx`, `apps/web/src/routes/auth/verify-email.tsx`
- Test: `apps/web/tests/routes/register.test.tsx`

**Interfaces:**
- Consumes: `registerSchema`, `signUpOwner`, `resendSignupEmail`, `AUTH_METIN.register/verifyEmail`, form komponentleri.

`register.tsx` — Login ile aynı kalıp; alanlar: fullName ("Ad Soyad", autoComplete "name"), email, password (autoComplete "new-password", description olarak `Şifre en az 10 karakter olmalı` — `PASSWORD_MIN`'den üret). Başarıda: `navigate('/verify-email', { state: { email: values.email } })`. Altta girişe yönlendirme linki. Hata → `toast.error(mapAuthError(error))`.

`verify-email.tsx`:

```tsx
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { MailCheck } from 'lucide-react';
import { EmptyState } from '../../components/ui/empty-state';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast';
import { resendSignupEmail } from '../../features/auth/api';
import { AUTH_METIN, mapAuthError } from '../../features/auth/messages';

export default function VerifyEmailPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;
  const [sending, setSending] = useState(false);

  const tekrarGonder = async () => {
    if (!email) return;
    setSending(true);
    try {
      await resendSignupEmail(email);
      toast.success(AUTH_METIN.verifyEmail.tekrarGonderildi);
    } catch (error) {
      toast.error(mapAuthError(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <EmptyState
        icon={<MailCheck size={32} aria-hidden />}
        title={AUTH_METIN.verifyEmail.baslik}
        description={email ? AUTH_METIN.verifyEmail.aciklama(email) : AUTH_METIN.verifyEmail.aciklamaGenel}
        action={
          email ? (
            <Button variant="secondary" loading={sending} onClick={() => void tekrarGonder()}>
              {AUTH_METIN.verifyEmail.tekrarGonder}
            </Button>
          ) : undefined
        }
      />
      <Link to="/login" className="text-body text-natural-accent underline-offset-4 hover:underline">
        {AUTH_METIN.verifyEmail.girisLink}
      </Link>
    </div>
  );
}
```

(`AUTH_METIN.verifyEmail.aciklamaGenel`: "Kayıt sırasında verdiğin adrese bir doğrulama bağlantısı gönderdik." — state'siz doğrudan ziyaret için; Görev 7 sözlüğüne bu anahtar da eklenir. Görev 9 implementer'ı sözlükte eksikse ekler.)

**Test** (`register.test.tsx`): (1) geçerli kayıt → `signUpOwner` çağrılır + verify-email ekran başlığı görünür (memory router iki rotayla); (2) 9 karakter şifre → Türkçe min-10 mesajı, `signUpOwner` çağrılmaz; (3) verify-email'de "tekrar gönder" → `resendSignupEmail` e-postayla çağrılır.

**Adımlar:** test → düş → implement → yeşil + tam kapı → commit `feat(auth): kayıt + e-posta doğrulama ekranları` (+trailer).

---

### Görev 10: Şifremi unuttum + şifre sıfırlama ekranları

**Files:**
- Modify: `apps/web/src/routes/router.tsx`
- Create: `apps/web/src/routes/auth/forgot-password.tsx`, `apps/web/src/routes/auth/reset-password.tsx`
- Test: `apps/web/tests/routes/password-reset.test.tsx`

**Interfaces:**
- Consumes: `forgotPasswordSchema/resetPasswordSchema`, `sendPasswordReset/updatePassword`, `useSession`, `AUTH_METIN.forgot/reset`.

`forgot-password.tsx`: tek e-posta alanlı form; başarıda form yerine `EmptyState` (`gonderildiBaslik/gonderildiAciklama` — hesap var/yok SIZDIRMAZ, her durumda aynı metin) + girişe dön linki; hata → toast.

`reset-password.tsx`: recovery bağlantısı implicit flow'la oturum kurar (`detectSessionInUrl`) — sayfa `useSession()` durumuna bakar:
- `loading` → `FullPageLoading` değil, kart içinde 3 satır `Skeleton` (guards import edilmez; yerel küçük iskelet).
- `anonymous` → `EmptyState` `linkGecersizBaslik/linkGecersizAciklama` + `/forgot-password`'a `yenidenIsteLink`.
- `authenticated` → şifre + şifre (tekrar) formu (`resetPasswordSchema`; autoComplete "new-password"); başarıda `toast.success(AUTH_METIN.reset.basarili)` + `navigate('/', { replace: true })`; hata → toast (`same_password` eşlemesi Görev 7'den gelir).

**Test** (`password-reset.test.tsx`, `useSession` mock'lu): (1) forgot: geçerli e-posta → `sendPasswordReset` çağrılır + gönderildi durumu görünür; (2) reset anonymous → geçersiz-bağlantı durumu; (3) reset authenticated: eşleşmeyen şifreler → "Şifreler eşleşmiyor", `updatePassword` çağrılmaz; (4) reset authenticated: geçerli → `updatePassword` yeni şifreyle çağrılır.

**Adımlar:** test → düş → implement → yeşil + tam kapı → commit `feat(auth): şifre sıfırlama akışı` (+trailer).

---

### Görev 11: Edge Function accept-invite + api.ts davet katmanı

**Files:**
- Create: `supabase/functions/accept-invite/index.ts`
- Modify: `supabase/config.toml` (dosya sonuna `[functions.accept-invite]` bloğu)
- Modify: `apps/web/src/features/auth/api.ts` (davet fonksiyonları)
- Test: `apps/web/tests/features/invite-api.test.ts`

**Interfaces:**
- Produces (frontend):

```ts
export interface InvitePreview {
  organizationName: string;
  role: Role;                       // @shared/roles
  email: string;
  status: 'valid' | 'used' | 'expired';
}
export async function fetchInvitePreview(token: string): Promise<InvitePreview | null>; // null = bulunamadı
export async function registerInvitee(token: string, input: InviteAcceptInput): Promise<string>; // dönen: davet e-postası
export async function acceptInvite(token: string): Promise<string>;           // dönen: organizationId
```

- Hata sözleşmesi: EF hataları `Error(kod)` olarak fırlatılır; kodlar: `davet_bulunamadi | davet_kullanilmis | davet_suresi_dolmus | eposta_eslesmiyor | kullanici_zaten_var | yetkisiz | bilinmeyen`.

- [ ] **Step 1: Frontend testini yaz** — `tests/features/invite-api.test.ts` (`vi.mock('../../src/lib/supabase')`; `supabase.rpc` ve `supabase.functions.invoke` mock'ları):
1. `fetchInvitePreview`: rpc `get_invitation_preview` `{ p_token }` ile çağrılır; satır → camelCase `InvitePreview`; boş dizi → null; rpc error → `Error('bilinmeyen')`.
2. `registerInvitee`: invoke `accept-invite` body `{ action: 'register', token, fullName, password }`; `{ data: { ok: true, email } }` → email döner; FunctionsHttpError benzeri hata (`context.json()` → `{ error: 'kullanici_zaten_var' }`) → `Error('kullanici_zaten_var')`.
3. `acceptInvite`: invoke body `{ action: 'accept', token }`; `{ data: { organizationId } }` → organizationId; hata gövdesi `{ error: 'davet_kullanilmis' }` → `Error('davet_kullanilmis')`.

- [ ] **Step 2: Düş → implement api.ts:**

```ts
// features/auth/api.ts'e eklenir
import type { Role } from '@shared/roles';
import type { InviteAcceptInput } from '@shared/auth';

export interface InvitePreview {
  organizationName: string;
  role: Role;
  email: string;
  status: 'valid' | 'used' | 'expired';
}

interface PreviewRow {
  organization_name: string;
  invite_role: Role;
  invite_email: string;
  invite_status: InvitePreview['status'];
}

export async function fetchInvitePreview(token: string): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('get_invitation_preview', { p_token: token });
  if (error) throw new Error('bilinmeyen');
  const row = (data as PreviewRow[] | null)?.[0];
  if (!row) return null;
  return {
    organizationName: row.organization_name,
    role: row.invite_role,
    email: row.invite_email,
    status: row.invite_status,
  };
}

// FunctionsHttpError gövdesindeki { error: '<kod>' } değerini çıkarır.
async function inviteErrorCode(error: unknown): Promise<string> {
  const ctx = (error as { context?: Response }).context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = (await ctx.json()) as { error?: string };
      if (body.error) return body.error;
    } catch {
      /* gövde json değilse aşağıya düş */
    }
  }
  return 'bilinmeyen';
}

export async function registerInvitee(token: string, input: InviteAcceptInput): Promise<string> {
  const { data, error } = await supabase.functions.invoke('accept-invite', {
    body: { action: 'register', token, fullName: input.fullName, password: input.password },
  });
  if (error) throw new Error(await inviteErrorCode(error));
  return (data as { email: string }).email;
}

export async function acceptInvite(token: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('accept-invite', {
    body: { action: 'accept', token },
  });
  if (error) throw new Error(await inviteErrorCode(error));
  return (data as { organizationId: string }).organizationId;
}
```

- [ ] **Step 3: Edge Function** — `supabase/functions/accept-invite/index.ts` (Deno; CI'da otomatik test YOK — doğrulama: yerel `supabase functions serve` + curl duman testi, rapora çıktı):

```ts
// Davet kabulü Edge Function'ı (teknik-mimari.md §3.1 "üyelik → Edge Function").
// İş kuralı public.accept_invitation RPC'sindedir (pgTAP'lı) — burası ince katman:
//   register: davetli YENİ kullanıcı; token doğrulanır, e-postası davetten gelir,
//             hesap email_confirm:true ile açılır (token sahipliği = e-posta kanıtı).
//   accept:   oturumlu kullanıcı; JWT'siyle RPC çağrılır.
// verify_jwt=false (config.toml): register akışı oturum ÖNCESİ çalışır; accept
// yolunda kimlik RPC içindeki auth.uid() ile zaten zorunlu.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const PASSWORD_MIN = 10; // teknik-mimari §8.3 — @shared/auth ile aynı değer

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'bilinmeyen' });

  let body: { action?: string; token?: string; fullName?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'bilinmeyen' });
  }
  const { action, token } = body;
  if (typeof token !== 'string' || token.length === 0) return json(400, { error: 'davet_bulunamadi' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (action === 'register') {
    const { fullName, password } = body;
    if (typeof fullName !== 'string' || fullName.trim().length < 3) return json(400, { error: 'bilinmeyen' });
    if (typeof password !== 'string' || password.length < PASSWORD_MIN) return json(400, { error: 'bilinmeyen' });

    const service = createClient(supabaseUrl, serviceKey);
    const { data: inv, error } = await service
      .from('invitations')
      .select('email, accepted_at, expires_at')
      .eq('token', token)
      .maybeSingle();
    if (error) return json(500, { error: 'bilinmeyen' });
    if (!inv) return json(404, { error: 'davet_bulunamadi' });
    if (inv.accepted_at !== null) return json(409, { error: 'davet_kullanilmis' });
    if (new Date(inv.expires_at) < new Date()) return json(410, { error: 'davet_suresi_dolmus' });

    const { error: createError } = await service.auth.admin.createUser({
      email: inv.email,
      password,
      email_confirm: true, // token sahipliği e-posta kanıtıdır (§5.3)
      user_metadata: { full_name: fullName.trim() },
    });
    if (createError) {
      const code = createError.code === 'email_exists' ? 'kullanici_zaten_var' : 'bilinmeyen';
      return json(code === 'kullanici_zaten_var' ? 409 : 500, { error: code });
    }
    return json(200, { ok: true, email: inv.email });
  }

  if (action === 'accept') {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json(401, { error: 'yetkisiz' });
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data, error } = await userClient.rpc('accept_invitation', { p_token: token });
    if (error) {
      const known = ['davet_bulunamadi', 'davet_kullanilmis', 'davet_suresi_dolmus', 'eposta_eslesmiyor', 'yetkisiz'];
      const code = known.find((k) => error.message.includes(k)) ?? 'bilinmeyen';
      const status = code === 'yetkisiz' ? 401 : code === 'davet_bulunamadi' ? 404 : code === 'bilinmeyen' ? 500 : 409;
      return json(status, { error: code });
    }
    return json(200, { organizationId: data as string });
  }

  return json(400, { error: 'bilinmeyen' });
});
```

`supabase/config.toml` sonuna:

```toml
[functions.accept-invite]
# register aksiyonu oturum ÖNCESİ çağrılır (davetli yeni kullanıcı) — JWT şartı
# kapalı; accept yolunda kimlik accept_invitation içindeki auth.uid() ile zorunlu.
verify_jwt = false
```

- [ ] **Step 4: Duman testi** (yerel stack ayakta):

```bash
export PATH="/c/Users/omrko/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
supabase functions serve accept-invite --no-verify-jwt &
# ayrı bir çağrıyla:
curl -s -X POST http://127.0.0.1:54321/functions/v1/accept-invite \
  -H 'Content-Type: application/json' \
  -d '{"action":"register","token":"tok-yok","fullName":"Deneme Kişi","password":"0123456789"}'
# Beklenen: {"error":"davet_bulunamadi"} (404)
```

(Not: `supabase functions serve` bu ortamda sorun çıkarırsa alternatif kanıt: `supabase functions serve` yerine fonksiyon dosyasının `deno check` ile tip doğrulaması + rapora sınırlama notu. Vitest kapısı: `tests/features/invite-api.test.ts` frontend sözleşmesini zaten kilitler.)

- [ ] **Step 5: Tam kapı + commit** — `feat(auth): accept-invite Edge Function + davet api katmanı` (+trailer)

---

### Görev 12: Davet kabul ekranı — /invite/:token

**Files:**
- Modify: `apps/web/src/routes/router.tsx`
- Create: `apps/web/src/routes/auth/invite.tsx`
- Test: `apps/web/tests/routes/invite.test.tsx`

**Interfaces:**
- Consumes: `fetchInvitePreview/registerInvitee/acceptInvite/signIn/signOut`, `useSession`, `inviteAcceptSchema`, `AUTH_METIN.invite`, `membershipKeys` + `useQueryClient` (kabul sonrası üyelik cache'i invalidate).

**Durum makinesi (§10.3 dört durum bu ekranda):**
1. **Yükleniyor:** önizleme gelene dek kart içinde 3 satır Skeleton.
2. **Hata/geçersiz:** önizleme `null` → `bulunamadiAciklama`; `status==='used'` → `kullanilmisAciklama`; `'expired'` → `suresiDolmusAciklama`; rpc hatası → genel hata + "Tekrar dene" butonu (yeniden yükler). Hepsi `EmptyState` ile `gecersizBaslik` altında.
3. **Geçerli + oturumsuz:** davet metni (`davetMetni(orgName, rolEtiketi(role))`) + `hesapOlusturAciklama(email)` + `inviteAcceptSchema` formu (Ad Soyad + şifre) → submit: `registerInvitee(token, values)` → `signIn({ email, password: values.password })` → `acceptInvite(token)` → toast `kabulEdildi` → üyelik invalidate → `navigate('/', { replace: true })`. `kullanici_zaten_var` hatasında: toast yerine kart içinde bilgi + `girisYap` linki (`/login`'e `state.from=/invite/<token>` ile — girişten sonra RequireAuth akışı davete geri döndürmez; login sayfası `state.from`'u zaten destekliyor, Görev 8).
4. **Geçerli + oturumlu:** e-posta davetle eşleşiyorsa davet metni + `kabulEt` butonu → `acceptInvite` → toast + invalidate + `/`; eşleşmiyorsa `farkliHesap(email)` + `cikisVeGiris` butonu (signOut → `/login`).

Önizleme sorgusu TanStack Query ile: `useQuery({ queryKey: ['invite', token], queryFn: () => fetchInvitePreview(token) })` (org-öncesi istisna key'i). Kabul sonrası: `queryClient.invalidateQueries({ queryKey: membershipKeys.all(userId) })`.

**Test** (`invite.test.tsx`; api + useSession mock): (1) yükleniyor→geçerli önizleme render (org adı + Türkçe rol görünür); (2) `used` davet → "daha önce kullanılmış"; (3) oturumsuz akış: form doldur-submit → `registerInvitee`→`signIn`→`acceptInvite` sırayla çağrılır (`vi.mocked` çağrı sırası) → toast metni görünür; (4) oturumlu + e-posta eşleşmez → `farkliHesap` metni ve kabul butonunun OLMADIĞI; (5) bulunamadı (null) → bulunamadı metni.

**Adımlar:** test → düş → implement → yeşil + tam kapı → commit `feat(auth): davet kabul ekranı (/invite/:token)` (+trailer).

---

### Görev 13: Topbar gerçek oturum — profil adı, okul adı, çıkış

**Files:**
- Modify: `apps/web/src/components/layout/topbar.tsx`
- Create: `apps/web/src/features/auth/hooks/use-profile.ts`
- Test: Modify `apps/web/tests/ui/layout.test.tsx` (Topbar describe'ı güncellenir)

**Interfaces:**
- Consumes: `useSession`, `useOrganization`, `signOut`, `supabase` (profil sorgusu), `URUN_ADI`.
- Produces: `useProfile(): { fullName: string | null; status: 'loading'|'ready'|'error' }` — key `['user', userId, 'profile']`, sorgu `from('profiles').select('full_name').eq('id', userId).single()`.

**Davranış:**
- Okul adı: `useOrganization().organization?.organization.name`; org yoksa `URUN_ADI` (marka) gösterilir. Kodda okul adı SABİTİ kalmaz (mevcut "Anaokulu" yer tutucusu silinir).
- Kullanıcı: `useProfile().fullName` (boşsa oturum e-postası); Avatar fallback = ad-soyad baş harfleri (yardımcı `basHarfler(name)`, ekransız saf fonksiyon topbar.tsx'te export edilir ve test edilir; boş/tek kelime durumlarını ele alır: "Ayşe Yılmaz"→"AY", "Ayşe"→"A", ""→"KY").
- DropdownMenu: Label = ad; "Profil" maddesi `disabled` + "Aşama 6'da" (Sidebar placeholder kalıbıyla tutarlı — DropdownMenuItem disabled prop'u); "Çıkış Yap" → `signOut()` → `navigate('/login', { replace: true })`; hata → toast genel mesaj.
- Topbar `forwardRef`/sınıf yapısı ve mobil Sheet + `onNavigate` bağı AYNEN KORUNUR (Aşama 4 düzeltme-1 gerileme yasağı — mevcut "mobil Sheet nav tıklamasında kapanır" testi yeşil kalmalı).

**Test güncellemeleri** (`layout.test.tsx` Topbar bölümü; hooks + api mock):
1. Okul adı aktif organizasyondan gelir.
2. Profil adı DropdownMenu tetikleyicisinde görünür; baş harfler doğru (`basHarfler` birim testi: 3 durum).
3. "Çıkış Yap" tıklaması `signOut`'u çağırır.
4. Mevcut Sheet kapanma testi DEĞİŞMEDEN yeşil (mock'lar eklendiği için kurulumun güncellenmesi gerekebilir — davranış assert'leri aynı kalır).

**Adımlar:** test güncelle → düş → implement → yeşil + tam kapı → commit `feat(auth): Topbar gerçek oturum/organizasyon + çıkış` (+trailer).

---

### Görev 14: Aşama kapanış doğrulaması (KONTROLÖR — subagent'a verilmez)

- [ ] `npm run typecheck && npm run lint && npm test && npm run build` (apps/web) + `supabase test db` (kök) — hepsi yeşil; test sayısı raporlanır.
- [ ] Dört-durum taraması: login/register/forgot/reset/invite/no-organization ekranlarının her birinde §10.3 durumlarının karşılığı (form ekranlarında "boş durum" doğal olarak yok — rapora gerekçesiyle yazılır).
- [ ] design-guard yeşil (yeni `routes/auth/**` + `features/auth/**` tarama kapsamında).
- [ ] Prod bundle kontrolü: `dist/` içinde showcase izi yok; `accept-invite`/`service_role` string'i frontend bundle'da yok.
- [ ] `teknik-mimari.md` senkron kontrolü: §5.3/§8.3/§11.1 ile çelişki yok; varsa doküman güncellemesi ayrı commit.
- [ ] Ledger'a final kaydı + ertelenen minor listesi; tüm-dal final incelemesi (requesting-code-review kalıbıyla) dispatch edilir.

## Self-Review Notları (yazım sonrası kontrol edildi)

- Spec kapsaması: §14 Hafta-5 satırındaki 7 kalem → Görev 8 (giriş), 9 (kayıt+doğrulama), 10 (şifre sıfırlama), 11-12 (davet kabul), 6 (rota koruma), 5 (useOrganization). §11.1 #1-4 rotaları birebir.
- Tip tutarlılığı: `Membership`/`OrganizationContextValue` (G5) ↔ guard testleri (G6) ↔ Topbar (G13); `InvitePreview`/hata kodları (G11) ↔ invite ekranı (G12) ↔ pgTAP mesajları (G4) çapraz kontrol edildi.
- Bilinçli sınırlamalar: (1) Edge Function CI'da otomatik test edilmiyor — iş kuralı pgTAP'ta, frontend sözleşmesi vitest'te; duman testi yerel. (2) Onboarding sihirbazı ve davet OLUŞTURMA bu aşamada YOK (Hafta 6-7). (3) E-posta gerçek gönderimi Supabase yerleşik servisiyle sınırlı (§8.4 — Resend Hafta-17).
