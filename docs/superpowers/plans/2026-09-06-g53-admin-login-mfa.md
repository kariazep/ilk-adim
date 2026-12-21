# G53 — `/admin/login` 2FA'lı platform yöneticisi Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** İki aşamalı doğrulaması (TOTP) açık bir platform yöneticisinin `/admin/login`'den
girebilmesi: kapı, bayrak sorgusundan ÖNCE oturumun AAL'ine bakar ve kod doğrulaması
gerekiyorsa kullanıcıyı `/auth/dogrulama`'ya yollar.

**Architecture:** Kök neden: `routes/auth/admin-login.tsx` şifre girişi (aal1 JWT) sonrası
hemen `profiles.is_platform_admin`'i okur; `mfa_aal2_kapisi` restrictive RLS politikası
(20260817110000) faktörlü kullanıcıya aal1'de **hata değil 0 satır** döndürür; postgrest-js
`maybeSingle` 0 satırda `{data:null,error:null}` verir; `fetchIsPlatformAdmin` bunu `false`
sayar → `signOut` + "yalnız platform ekibine açıktır". Düzeltme tek dosyada: `signInPlatform`
sonrası `supabase.auth.mfa.getAuthenticatorAssuranceLevel()` (try/catch içinde); `aal1→aal2`
ise bayrak sorgusu atılmadan `navigate('/auth/dogrulama', {replace:true, state:{from: hedef}})`.
Kod sonrası `dogrulama.tsx` `from`'a döner, `RequirePlatformAdmin` bayrağı aal2'de taze okur.
DB/EF/migration SIFIR; `messages.ts`'e yeni metin YOK.

**Tech Stack:** React 19 + react-router 7 + TanStack Query 5 + supabase-js 2.110 (auth-js);
vitest + Testing Library; TypeScript strict.

**Spec:** `docs/gorev-kartlari/G53-admin-login-mfa.md` (görev kartı: belirti, kök neden
zinciri, K-G53-1 kullanıcı kararı = (a), denetçi revizyonları R1/R2/R3/R5, kapsam, kabul
ölçütleri). Ayrı tasarım spec'i YOK — hata düzeltmesi. G44 tasarımı:
`docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md`.

## Global Constraints

- CLAUDE.md: yalnız yerel commit; tip `fix|test|docs` (İngilizce), gövde Türkçe; trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`; dal `dev`; feature dalı YOK;
  push YOK.
- Ekranda ham metin YOK — bu iş yeni metin ÜRETMEZ (`AUTH_METIN.adminGiris` aynen).
- Ham hex / rastgele ölçü / `dark:` YOK; ham `<button>`/`<input>` YOK (JSX değişmiyor).
- Kapsam dışı dosyaya DOKUNULMAZ: `routes/auth/dogrulama.tsx`, `routes/guards.tsx`,
  `routes/mfa-gate.tsx`, `routes/yonlendirme.ts`, `features/auth/messages.ts`,
  `features/auth/api.ts`, `tests/routes/auth-h1-sozlesmesi.test.tsx`, DB, EF.
- Yeni npm paketi YOK. `admin-login.tsx` lazy chunk'tadır; `lib/supabase` zaten eager
  grafikte (`routes/guards.tsx:7`, `hooks/use-session.tsx:4`) → bundle etkisi 0 bayt beklenir
  (`npm run check:bundle`, bütçe 260 KB gzip).
- Test komutları `apps/web` içinde koşar: `cd e:/Proje/Kayıt/apps/web && npx vitest run …`.
- **K-G53-1 = (a)** bağlayıcı: faktörlü + bayraksız hesap kapıda ELENMEZ; kod sonrası
  `RequirePlatformAdmin` sessizce `/`'e atar. Bu davranış için `guards.tsx`'e dokunulmaz.

## Kanıt (Phase 1 — kök neden; kod okuması, 2026-09-06)

- `admin-login.tsx:88-105` sıra: `signInPlatform` → `fetchIsPlatformAdmin`; AAL kontrolü yok.
- `20260817110000_g25_mfa_aal_politika.sql:113-116` politika ifadesi; `profiles` RLS
  `20260727214711_platform.sql:184` (politikadan önce) → kapsamda; hiçbir sonraki migration
  `profiles`'tan bu politikayı kaldırmıyor (grep).
- `node_modules/@supabase/postgrest-js/dist/index.mjs:403-415`: `maybeSingle` 0 satır →
  `data = null`, `error` atanmaz.
- `supabase/tests/database/66_mfa_aal_politika.sql` Y1: faktörlü kullanıcı aal1 JWT ile 0
  satır (asıl zorlama); assert 11: RLS'li HER public tabloda politika var.
- auth-js `GoTrueClient` `signInWithPassword`: `_saveSession` + `_notifyAllSubscribers`
  `return`'den ÖNCE `await` edilir → `useSession` `authenticated`'a geçmeden `navigate`
  olmaz (bugünkü bayrak-true dalı da aynı kalıpla `/admin`'e gidiyor, canlıda çalışıyor).
- Taban ölçüm: `npx vitest run tests/routes/admin-login.test.tsx
  tests/routes/admin-login-turnstile.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx`
  → 3 dosya / 35 test PASS.

## Dosya haritası

| Dosya | Sorumluluk | Görev |
|---|---|---|
| `apps/web/src/routes/auth/admin-login.tsx` | onSubmit'e AAL kapısı (tek blok) + `supabase` import | 1 |
| `apps/web/tests/routes/admin-login.test.tsx` | `lib/supabase` mock, `/auth/dogrulama` probu, 6 yeni test | 1 |
| `apps/web/tests/routes/admin-login-turnstile.test.tsx` | aynı mock + varsayılan; 1 yeni test (R2) | 2 |
| `teknik-mimari.md` | §5 madde 2 (G48 kardeşi), §5.3 G44 paragrafı, §11.1 satır 1a | 3 |
| `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` | §5 şema, §9 tablo, §11 devir, §12 risk | 3 |
| `docs/audit/48-onboarding-mfa-yarisi.md` | §3 sonu + §8(b) sonu çapraz atıf | 3 |
| `docs/audit/53-admin-login-mfa.md` (YENİ) | kapanış raporu (kanıt + ölçüm) | 4 |
| `docs/gorev-kartlari/G53-admin-login-mfa.md` | Durum satırı KAPANDI | 4 |

---

### Task 1: AAL kapısı — test + uygulama (`admin-login.tsx` + `admin-login.test.tsx`)

**Files:**
- Modify: `apps/web/src/routes/auth/admin-login.tsx` (import bloğu :30-48; onSubmit :88-131)
- Test: `apps/web/tests/routes/admin-login.test.tsx` (mock bloğu :15-22; import :24-27; `kur()` :47-69; `beforeEach` :77-82)

**Interfaces:**
- Consumes: `supabase.auth.mfa.getAuthenticatorAssuranceLevel()` (auth-js; dönüş
  `{ data: { currentLevel, nextLevel, currentAuthenticationMethods } | null, error }`);
  `adminGirisHedefi(from)` (`routes/yonlendirme.ts`, mevcut); `navigate` (react-router).
- Produces: `/admin/login` giriş sonrası davranış sözleşmesi — `aal1→aal2` ise
  `navigate('/auth/dogrulama', { replace: true, state: { from: hedef } })`, bayrak sorgusu
  ÇAĞRILMAZ, `platformAdminSelfKey` YAZILMAZ, `signOut` ÇAĞRILMAZ. Görev 2 aynı sözleşmeyi
  Turnstile dünyasında kilitler.

- [ ] **Step 1: Test dosyasına mock + prob + yardımcı ekle**

`apps/web/tests/routes/admin-login.test.tsx` — satır 9'daki react-router import'unu
genişlet:

```ts
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
```

Satır 22'deki `vi.mock('../../src/hooks/use-platform-admin-self', …)` bloğunun HEMEN ALTINA:

```ts
// G53 — AAL sorgusu mock'u: tests/routes/mfa-gate.test.tsx:20-28 EN DAR kalıbı.
// `from`/`rpc` BİLEREK YOK — fetchIsPlatformAdmin mock'u bir gün düşerse
// `supabase.from is not a function` ile GÜRÜLTÜLÜ kırılsın (sessiz sahte-yeşil değil).
vi.mock('../../src/lib/supabase', () => ({
  supabase: { auth: { mfa: { getAuthenticatorAssuranceLevel: vi.fn() } } },
}));
```

Satır 27'deki `import AdminLoginPage …` satırının ÜSTÜNE:

```ts
import { supabase } from '../../src/lib/supabase';
```

`const mockedFetchFlag = vi.mocked(fetchIsPlatformAdmin);` satırının ALTINA:

```ts
const mockedGetAal = vi.mocked(supabase.auth.mfa.getAuthenticatorAssuranceLevel);

// mfa-gate.test.tsx:36 birebiri.
function aalDurumu(currentLevel: string, nextLevel: string) {
  return { data: { currentLevel, nextLevel, currentAuthenticationMethods: [] }, error: null };
}

// /auth/dogrulama sahtesi: state.from'u ekrana basar — negatif iddiaların
// (bayrak sorgusu yok, signOut yok) yanına POZİTİF kanıt (hedef taşındı).
function DogrulamaProbu() {
  const { state } = useLocation();
  return <p>kod ekranı: {(state as { from?: string } | null)?.from ?? 'yok'}</p>;
}
```

`kur()` içindeki rota listesine, `{ path: '/admin', element: <p>platform paneli</p> },`
satırının ÜSTÜNE:

```ts
      { path: '/auth/dogrulama', element: <DogrulamaProbu /> },
```

`beforeEach` bloğunda `vi.clearAllMocks();` satırının HEMEN ALTINA (sıra önemli —
clearAllMocks implementasyonu silmez ama varsayılan her testte yeniden kurulsun):

```ts
    // G53 — varsayılan: faktörsüz (aal1/aal1) → mevcut 14 test bayrak yolunda kalır.
    mockedGetAal.mockResolvedValue(aalDurumu('aal1', 'aal1') as never);
```

- [ ] **Step 2: Altı yeni testi ekle (describe'ın SONUNA, 'boş şifreyle submit' testinden sonra)**

```ts
  // ════════════════════════════════════════════════════════════════════
  // G53 — AAL kapısı: bayrak sorgusu aal1'de `mfa_aal2_kapisi` yüzünden 0 satır
  // dönerdi (görev kartı docs/gorev-kartlari/G53-admin-login-mfa.md).
  // ════════════════════════════════════════════════════════════════════
  describe('G53 — AAL kapısı', () => {
    it('faktörlü hesap (aal1→aal2): /auth/dogrulama\'ya state.from=/admin ile gider; bayrak sorgusu, signOut ve önbellek yazımı YOK', async () => {
      const user = userEvent.setup();
      mockedGetAal.mockResolvedValue(aalDurumu('aal1', 'aal2') as never);
      // Gerçekçilik: signIn oturumu açar (E1 testindeki kalıp, :191-194).
      mockedSignInPlatform.mockImplementation(async () => {
        mockedSession.mockReturnValue(session('authenticated'));
        return 'u1';
      });
      const { queryClient } = kur();
      await doldurVeGonder(user);
      expect(await screen.findByText('kod ekranı: /admin')).toBeInTheDocument();
      expect(mockedGetAal).toHaveBeenCalledTimes(1);
      expect(mockedFetchFlag).not.toHaveBeenCalled();
      expect(mockedSignOut).not.toHaveBeenCalled();
      // R5 — anahtar ['user'] reset kapsamı dışında; MFA dalında ASLA yazılmaz.
      expect(queryClient.getQueryData(platformAdminSelfKey('u1'))).toBeUndefined();
      expect(screen.queryByText('platform paneli')).not.toBeInTheDocument();
    });

    it('faktörlü hesap + state.from /admin altında: kod ekranına derin bağlantı taşınır', async () => {
      const user = userEvent.setup();
      mockedGetAal.mockResolvedValue(aalDurumu('aal1', 'aal2') as never);
      mockedSignInPlatform.mockResolvedValue('u1');
      kur({ from: '/admin/audit' });
      await doldurVeGonder(user);
      expect(await screen.findByText('kod ekranı: /admin/audit')).toBeInTheDocument();
      expect(mockedFetchFlag).not.toHaveBeenCalled();
    });

    it('zaten aal2 olan oturum (aal2/aal2): kod ekranına GİTMEZ, bayrak yolu → /admin', async () => {
      const user = userEvent.setup();
      mockedGetAal.mockResolvedValue(aalDurumu('aal2', 'aal2') as never);
      mockedSignInPlatform.mockResolvedValue('u1');
      mockedFetchFlag.mockResolvedValue(true);
      kur();
      await doldurVeGonder(user);
      expect(await screen.findByText('platform paneli')).toBeInTheDocument();
      expect(screen.queryByText(/kod ekranı/)).not.toBeInTheDocument();
    });

    it('gAAL error dönerse bayrak yoluna düşülür (fail-open; bayrak kapısı fail-closed)', async () => {
      const user = userEvent.setup();
      mockedGetAal.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
      mockedSignInPlatform.mockResolvedValue('u1');
      mockedFetchFlag.mockResolvedValue(false);
      kur();
      await doldurVeGonder(user);
      expect(await screen.findByRole('alert')).toHaveTextContent('Bu giriş yalnız platform ekibine açıktır.');
      expect(mockedFetchFlag).toHaveBeenCalledWith('u1');
    });

    // R1 — auth-js getSession kilit zaman aşımı FIRLATIR; try/catch yoksa
    // handleSubmit reddi yeniden fırlatır, `void onSubmit(e)` yutar, düğme
    // sonsuza dek "yükleniyor" kalırdı.
    it('gAAL REDDEDERSE (throw) bayrak yoluna düşülür; düğme kilitli KALMAZ', async () => {
      const user = userEvent.setup();
      mockedGetAal.mockRejectedValue(new Error('lock timeout'));
      mockedSignInPlatform.mockResolvedValue('u1');
      mockedFetchFlag.mockResolvedValue(true);
      kur();
      await doldurVeGonder(user);
      expect(await screen.findByText('platform paneli')).toBeInTheDocument();
    });

    it('gAAL {data:null,error:null} dönerse bayrak yoluna düşülür (optional-chain kanıtı)', async () => {
      const user = userEvent.setup();
      mockedGetAal.mockResolvedValue({ data: null, error: null } as never);
      mockedSignInPlatform.mockResolvedValue('u1');
      mockedFetchFlag.mockResolvedValue(true);
      kur();
      await doldurVeGonder(user);
      expect(await screen.findByText('platform paneli')).toBeInTheDocument();
    });
  });
```

- [ ] **Step 3: Testleri koş — yeni 6'nın düştüğünü, eski 14'ün geçtiğini gör**

Run: `cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/admin-login.test.tsx`
Expected: 20 test; 14 PASS · **4 FAIL** ("faktörlü" ×2 → `kod ekranı` bulunamaz, `platform
paneli` gelir; "aal2/aal2" ve "gAAL error/reject/null" testleri şu an DA geçer çünkü kod
gAAL'i hiç çağırmıyor ve bayrak yolu zaten çalışıyor — yani ilk turda kesin düşenler 2'dir:
"faktörlü hesap (aal1→aal2)" ve "faktörlü hesap + state.from"; ayrıca ilk testteki
`toHaveBeenCalledTimes(1)` iddiası da düşer). Kesin beklenti: **en az 2 FAIL, 0 hata**.

- [ ] **Step 4: Uygulama — `admin-login.tsx`**

Import bloğuna, `import { TurnstileWidget, … } from '../../features/auth/components/turnstile-widget';`
satırının ALTINA:

```ts
import { supabase } from '../../lib/supabase';
```

Dosya başlığındaki yorum bloğuna (`// KK1 — dosya routes/auth/ altındadır …` paragrafının
ALTINA) yeni paragraf:

```ts
// G53 (2026-09-06) — bayrak sorgusundan ÖNCE AAL (Authenticator Assurance
// Level). Doğrulanmış TOTP faktörü olan hesabın şifre girişi sonrası JWT'si
// aal1'dir; `mfa_aal2_kapisi` (20260817110000) `profiles`ı da keser → bayrak
// sorgusu HATA DEĞİL 0 SATIR → `false` → hesap "bayraksız" sanılıp kapıda
// reddedilirdi (G48 ile aynı kök neden). Emsal: routes/mfa-gate.tsx
// MfaChallengeGate AAL'e VERİ SORGUSUNDAN ÖNCE bakar. K-G53-1 (kullanıcı
// kararı): faktörlü ama bayraksız hesap kapıda ELENMEZ — kod ekranını geçince
// RequirePlatformAdmin sessizce /'e atar; kapı mesajı yalnız faktörsüz
// hesaplarda görünür (bilinçli asimetri; gerçek kapılar sunucuda, §10.5).
```

onSubmit içinde, signIn `try/catch` bloğunun (`return;` ile biten catch) HEMEN ALTINA ve
`// Bayrak kapısı (spec §5). …` yorumunun ÜSTÜNE:

```ts
    // G53 — AAL kapısı (dosya başlığı). Argümansız çağrı yerel JWT'yi çözer;
    // yalnız erişim token'ının süresi dolmuşsa tek bir yenileme turu atabilir
    // (docs/audit/48-onboarding-mfa-yarisi.md §8(b)). try/catch ZORUNLU:
    // auth-js getSession kilit zaman aşımını FIRLATIR; handleSubmit reddi
    // yeniden fırlatır, `onSubmit={(e) => void onSubmit(e)}` yutar → asama
    // 'kontrol'de kalır, düğme sonsuza dek "yükleniyor" olurdu. Hata/veri yok →
    // bayrak yoluna düş (fail-open; bayrak kapısı zaten fail-closed, E2 —
    // MfaChallengeGate'in fail-open gerekçesiyle aynı: faktörsüz kullanıcıyı
    // üretemeyeceği bir kodun ekranında mahsur bırakma).
    let aal: { currentLevel: string | null; nextLevel: string | null } | null = null;
    try {
      const sonuc = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!sonuc.error) aal = sonuc.data;
    } catch {
      aal = null;
    }
    if (aal?.currentLevel === 'aal1' && aal.nextLevel === 'aal2') {
      // Bayrak sorgusu ATILMAZ (aal1'de güvenilmez) ve `platformAdminSelfKey`e
      // YAZILMAZ: bu anahtar (['platform-admin','self',id]) dogrulama.tsx'in
      // `resetQueries(['user'])` kapsamı DIŞINDADIR — yanlışlıkla yazılan
      // `false` doğrulamadan sonra da kalır, RequirePlatformAdmin'i /'e
      // savururdu. Kod sonrası /auth/dogrulama `from`a (= hedef) döner;
      // RequirePlatformAdmin bayrağı aal2 JWT ile taze okur. Çıkış düğmesi
      // adminYoluMu(from) ile /admin/login'e döner (G44 final I1).
      // Turnstile token'ı signIn ile tüketildi ama navigate sayfayı unmount
      // eder (turnstile-widget.tsx cleanup) — captchaSifirla GEREKSİZ.
      navigate('/auth/dogrulama', { replace: true, state: { from: hedef } });
      return;
    }

```

- [ ] **Step 5: Testleri koş — 20/20 yeşil**

Run: `cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/admin-login.test.tsx`
Expected: **20 PASS**.

Ardından komşu dosyalar (mock çakışması / tip hatası yok mu):
Run: `cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/admin-login-turnstile.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx tests/routes/dogrulama.test.tsx tests/routes/mfa-gate.test.tsx tests/routes/guards.test.tsx`
Expected: tamamı PASS (turnstile dosyası mock'suz da yeşil kalır — gerçek istemci
oturumsuzken `{currentLevel:null,nextLevel:null}` döner; determinizm Görev 2'de gelir).

- [ ] **Step 6: Tip + lint**

Run: `cd e:/Proje/Kayıt/apps/web && npm run typecheck && npx eslint src/routes/auth/admin-login.tsx tests/routes/admin-login.test.tsx`
Expected: 0 hata.

- [ ] **Step 7: Commit**

```bash
cd e:/Proje/Kayıt && git add apps/web/src/routes/auth/admin-login.tsx apps/web/tests/routes/admin-login.test.tsx
git commit -m "fix(auth): G53 — /admin/login bayrak sorgusundan önce AAL'e bakar; 2FA'lı platform yöneticisi kod ekranına yönlendirilir

Şifre girişi sonrası JWT aal1'dir; doğrulanmış TOTP faktörü olan hesapta
mfa_aal2_kapisi profiles'ı da keser, bayrak sorgusu hata değil 0 satır
döner ve hesap \"bayraksız\" sanılıp signOut ediliyordu (G48 ile aynı kök
neden). Kapı artık getAuthenticatorAssuranceLevel'e (try/catch) bakar;
aal1→aal2 ise bayrak sorgusu atılmadan /auth/dogrulama'ya state.from=hedef
ile gider; önbelleğe yazmaz. K-G53-1 (kullanıcı kararı): faktörlü ama
bayraksız hesap kapıda elenmez, kod sonrası RequirePlatformAdmin /'e atar.
DB/EF/migration ve messages.ts değişmedi.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Turnstile testinde AAL mock'u + faktörlü senaryo (R2)

**Files:**
- Test: `apps/web/tests/routes/admin-login-turnstile.test.tsx` (mock bloğu :20-25; import :27-30; `kur()` :43-55; `beforeEach` :74-78; son `it` :156-171)

**Interfaces:**
- Consumes: Görev 1'in davranış sözleşmesi (aal1→aal2 → `/auth/dogrulama`, `state.from`).
- Produces: Turnstile AÇIK dünyada aynı sözleşme + "widget `reset` ÇAĞRILMAZ" kilidi.

- [ ] **Step 1: Mock + varsayılan ekle**

Satır 25'teki `vi.mock('../../src/hooks/use-platform-admin-self', …)` bloğunun ALTINA
(Görev 1'deki AYNI blok):

```ts
// G53 — AAL sorgusu mock'u (tests/routes/admin-login.test.tsx ile AYNI en dar kalıp).
vi.mock('../../src/lib/supabase', () => ({
  supabase: { auth: { mfa: { getAuthenticatorAssuranceLevel: vi.fn() } } },
}));
```

`import AdminLoginPage …` satırının ÜSTÜNE: `import { supabase } from '../../src/lib/supabase';`

`const mockedFetchFlag = …` satırının ALTINA:

```ts
const mockedGetAal = vi.mocked(supabase.auth.mfa.getAuthenticatorAssuranceLevel);

function aalDurumu(currentLevel: string, nextLevel: string) {
  return { data: { currentLevel, nextLevel, currentAuthenticationMethods: [] }, error: null };
}
```

`kur()` rota listesine, `{ path: '/admin', element: <p>platform paneli</p> },` satırının ÜSTÜNE:

```ts
      { path: '/auth/dogrulama', element: <p>kod ekranı</p> },
```

Dış `beforeEach` içinde `vi.clearAllMocks();` satırının ALTINA:

```ts
    mockedGetAal.mockResolvedValue(aalDurumu('aal1', 'aal1') as never);
```

- [ ] **Step 2: Yeni testi ekle (`VITE_TURNSTILE_SITE_KEY VAR` describe'ının SONUNA, 'bayraksız hesapta da …' testinden sonra)**

```ts
    // G53 — faktörlü hesap: token signIn ile tüketildi ama navigate sayfayı
    // unmount eder (widget cleanup) → reset ÇAĞRILMAZ; bayrak sorgusu YOK.
    it('faktörlü hesap (aal1→aal2): /auth/dogrulama\'ya gider; bayrak sorgusu ve widget reset ÇAĞRILMAZ', async () => {
      mockedGetAal.mockResolvedValue(aalDurumu('aal1', 'aal2') as never);
      mockedSignInPlatform.mockResolvedValue('u1');
      const renderMock = vi.fn<RenderFn>(() => 'widget-1');
      const resetMock = vi.fn<ResetFn>();
      const user = userEvent.setup();
      kur();
      await doldur(user);
      simulateScriptLoad(renderMock, vi.fn<RemoveFn>(), resetMock);
      renderMock.mock.calls[0][1].callback?.('cf-token-123');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeEnabled());
      await user.click(screen.getByRole('button', { name: 'Giriş Yap' }));
      await screen.findByText('kod ekranı');
      expect(mockedSignInPlatform).toHaveBeenCalledWith(
        { email: 'op@platform.test', password: 'x'.repeat(10) },
        'cf-token-123',
      );
      expect(mockedFetchFlag).not.toHaveBeenCalled();
      expect(resetMock).not.toHaveBeenCalled();
    });
```

- [ ] **Step 3: Koş**

Run: `cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/admin-login-turnstile.test.tsx`
Expected: **6 PASS** (5 eski + 1 yeni). Yeni test Görev 1 uygulanmış olduğu için doğrudan
geçer — kırmızı kanıtı için isteğe bağlı: `admin-login.tsx`'teki `if (aal?.currentLevel …)`
koşulunu geçici `if (false && …)` yapıp koş → yeni test `kod ekranı` bulamaz → FAIL; sonra
GERİ AL (commit'e girmez).

- [ ] **Step 4: Lint + commit**

Run: `cd e:/Proje/Kayıt/apps/web && npx eslint tests/routes/admin-login-turnstile.test.tsx`
Expected: 0 hata.

```bash
cd e:/Proje/Kayıt && git add apps/web/tests/routes/admin-login-turnstile.test.tsx
git commit -m "test(auth): G53 — admin-login Turnstile testinde AAL mock'u ve faktörlü hesap senaryosu

Dosya 4 testte submit ediyor ve lib/supabase'i mock'lamıyordu; gerçek
GoTrueClient kuruluyordu (oturumsuz {null,null} döndüğü için yeşil kalıyordu).
Mock determinizm için; yeni test aal1→aal2'de /auth/dogrulama'ya gidildiğini,
bayrak sorgusunun ve widget reset'inin çağrılmadığını kilitler.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Doküman senkronu (teknik-mimari + G44 spec + audit 48)

**Files:**
- Modify: `teknik-mimari.md` (:5508-5512 §5 madde 2 G48 revizyonu; §5.3 G44 paragrafı sonu ~:752-755; :5378 §11.1 satır 1a)
- Modify: `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` (§5 :116-130; §9 :199; §11 :230-241; §12 :243+)
- Modify: `docs/audit/48-onboarding-mfa-yarisi.md` (§3 sonu ~:116; §8(b) sonu ~:485)

**Interfaces:** yok (doc-only). Satır numaraları 2026-09-06 HEAD `dbacf58c`'ye göredir;
metin çıpasıyla bul, numaraya güvenme.

- [ ] **Step 1: `teknik-mimari.md` §5 madde 2 — G48 revizyon maddesinin (`- (REVİZYON 2026-09-05, G48) …` ile başlayıp `… (fail-closed ekran).` ile biten madde) HEMEN ALTINA kardeş madde:**

```markdown
- (REVİZYON 2026-09-06, G53) Aynı sıra `/admin/login` için de geçerlidir: bayrak sorgusu
  (`profiles.is_platform_admin`) da aal1'de 0 satır döner; bu yüzden platform kapısı
  şifre girişinden sonra ÖNCE AAL'e bakar ve gerekiyorsa bayrak sorgusunu ATMADAN
  `/auth/dogrulama`'ya (`state.from=hedef`) yollar (`routes/auth/admin-login.tsx`).
```

- [ ] **Step 2: `teknik-mimari.md` §5.3 G44 paragrafı — `… Bkz. \`docs/audit/42-giris-denetimi.md\` §9.5.` cümlesinin HEMEN ARDINA (aynı paragraf):**

```markdown
**G53 (2026-09-06):** giriş sonrası ÖNCE AAL — `aal1→aal2` gerekiyorsa bayrak sorgusu
ATILMADAN `/auth/dogrulama` (`state.from=hedef`); bayrak sorgusu aal1'de `mfa_aal2_kapisi`
yüzünden 0 satır dönüyor ve 2FA'lı platform yöneticisi kendi kapısından giremiyordu (G48 ile
aynı kök neden). `getAuthenticatorAssuranceLevel` try/catch içindedir (kilit zaman aşımı
fırlatabilir; hata → bayrak yolu, fail-open — bayrak kapısı zaten fail-closed); MFA dalında
`platformAdminSelfKey` YAZILMAZ (anahtar `['user']` reset kapsamı dışındadır). Bedeli
**K-G53-1** (kullanıcı kararı): 2FA'lı ama bayraksız hesap "yalnız platform ekibine
açıktır" mesajını GÖRMEZ ve oturumu bu kapıda kapatılmaz; eleme kod doğrulaması sonrası
`RequirePlatformAdmin`'de olur (sessizce `/`). Kapı mesajı yalnız faktörsüz hesaplarda —
bilinçli asimetri. Görev kartı `docs/gorev-kartlari/G53-admin-login-mfa.md`, rapor
`docs/audit/53-admin-login-mfa.md`.
```

- [ ] **Step 3: `teknik-mimari.md` §11.1 satır 1a — erişim sütununu güncelle**

Eski hücre: `herkes (yalnız \`is_platform_admin\` bayraklı hesap geçer)`
Yeni hücre: `herkes (yalnız \`is_platform_admin\` bayraklı hesap geçer; 2FA'lı hesapta eleme bayrak sorgusunda DEĞİL, \`/auth/dogrulama\` sonrası \`RequirePlatformAdmin\`'de — G53)`

- [ ] **Step 4: G44 spec §5 şeması — kod bloğunu şu hâle getir (eski 3 dalın ÜSTÜNE gAAL dalı):**

```
[bekliyor] --submit--> [kontrol] --signIn OK--> getAuthenticatorAssuranceLevel()   (G53)
                                                  ├─ aal1→aal2 → navigate('/auth/dogrulama', state.from=hedef)
                                                  │              (bayrak sorgusu ATILMAZ, önbellek YAZILMAZ)
                                                  └─ diğer/hata → fetchIsPlatformAdmin(user.id)
                                                                    ├─ true  → setQueryData(platformAdminSelfKey) → navigate(hedef)
                                                                    ├─ false → signOut() → [reddedildi: yetkisiz mesajı]
                                                                    └─ throw → signOut() → [reddedildi: doğrulanamadı mesajı]
                        └--signIn HATA--> [reddedildi] + mapAuthError (Turnstile reset; plan KK7/Ö1)
```

Kod bloğunun ALTINDAKİ madde listesinin BAŞINA yeni madde:

```markdown
- **G53 (2026-09-06):** bayrak sorgusu aal1'de `mfa_aal2_kapisi` yüzünden 0 satır dönerdi
  (2FA'lı platform yöneticisi kapıdan giremiyordu); kapı önce AAL'e bakar. K-G53-1: 2FA'lı
  bayraksız hesap kapıda elenmez, kod sonrası `RequirePlatformAdmin` `/`'e atar. Görev kartı
  `docs/gorev-kartlari/G53-admin-login-mfa.md`.
```

- [ ] **Step 5: G44 spec §9 tablosu — `tests/routes/admin-login.test.tsx` satırının senaryo hücresinin SONUNA ekle:**

```
 (10-15, G53) faktörlü hesap → `/auth/dogrulama` (`state.from` /admin ve /admin/audit), bayrak sorgusu/signOut/önbellek YOK; aal2/aal2, gAAL error, reject, `{data:null}` → bayrak yolu.
```

Aynı tablonun `tests/routes/admin-login-turnstile.test.tsx` satırının SONUNA:
` (G53) faktörlü hesap → `/auth/dogrulama`; widget reset ÇAĞRILMAZ.`

- [ ] **Step 6: G44 spec §11 devir listesine 8. madde; §12 risk tablosuna satır**

§11 sonuna:
```markdown
8. 2FA'lı platform yöneticisi `/admin/login`'de reddediliyordu (bayrak sorgusu aal1'de 0
   satır) — G53 ile kapandı (2026-09-06). Yeni devirler G53 kartında: `dogrulama.tsx:166`
   ters-guard `from` yerine `/`; `dogrulama.tsx:81` yalnız TOTP sayar.
```

§12 tablosunun sonuna:
```markdown
| Bu tasarım 2FA'lı hesabı hiç modellemedi; bayrak sorgusu aal1'de 0 satır döner | GERÇEKLEŞTİ (canlıda operatör kendi kapısından giremedi) → G53 AAL kapısı (2026-09-06) |
```

- [ ] **Step 7: audit 48 çapraz atıfları**

§3 "Kök neden zinciri" bölümünün son maddesinin (`8. Kullanıcı "Okulunu Kur" …`) ALTINA:
```markdown

> **G53 (2026-09-06):** aynı kök neden (aal1 → 0 satır → yanlış "yok" yorumu)
> `/admin/login`'in bayrak sorgusunda da vardı — `docs/audit/53-admin-login-mfa.md`.
```

§8(b) paragrafının (`… ama uygulamanın davranışında bir hata yok.`) HEMEN ARDINA:
```markdown
(G53 bu nüansı `routes/auth/admin-login.tsx` yorumunda birebir kullandı — "ağ yok" mutlak
ifadesi tekrarlanmadı.)
```

- [ ] **Step 8: Doğrula + commit**

Run: `cd e:/Proje/Kayıt && grep -n "G53" teknik-mimari.md docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md docs/audit/48-onboarding-mfa-yarisi.md | wc -l`
Expected: ≥ 8 satır (3 + 4 + 2 = 9 beklenir). Dosyalar UTF-8 kalmalı (Türkçe karakterler bozulmamış — `git diff` ile göz kontrolü).

```bash
cd e:/Proje/Kayıt && git add teknik-mimari.md docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md docs/audit/48-onboarding-mfa-yarisi.md
git commit -m "docs(auth): G53 — teknik-mimari §5/§5.3/§11.1, G44 spec §5/§9/§11/§12 ve audit 48 senkronu

/admin/login'in AAL-önce sırası, K-G53-1 kararı ve G48 ile ortak kök neden
dokümana işlendi; G44 spec şeması gAAL dalıyla güncellendi.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Kapanış doğrulaması + rapor `docs/audit/53-admin-login-mfa.md` + kart KAPANDI

**Files:**
- Create: `docs/audit/53-admin-login-mfa.md`
- Modify: `docs/gorev-kartlari/G53-admin-login-mfa.md` (Durum satırı)

- [ ] **Step 1: Tam doğrulama (çıktıları rapora koymak için sakla)**

Run (sırayla, `apps/web` içinde):
```bash
cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/admin-login.test.tsx tests/routes/admin-login-turnstile.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx
npm test
npm run lint
npm run build
npm run check:bundle
```
Expected: hedefli 3 dosya **42 PASS** (35 + 6 + 1); tam süit tamamı PASS (dosya/test sayısını
not et); lint 0; build temiz; bundle bütçesi geçer, entry gzip ≤ 260 KB ve önceki ölçümle
(G52: 242.12 KB) aynı ±0.1 KB (`check:bundle` yalnız entry + `modulepreload` chunk'larını ölçer,
lazy chunk'ları saymaz; `admin-login` lazy chunk'ının içerik hash'i değişince entry'deki
dinamik-import yolu/preload dizisi değişebilir — gzip sınır etkisi; ölçülen +0.10 KB, bkz. audit
53 §6).

- [ ] **Step 2: Raporu yaz — `docs/audit/53-admin-login-mfa.md`**

Başlık biçimi `docs/audit/47-lottery-applications-flake.md:1-11` ile aynı. Bölümler
(hepsi ZORUNLU, ölçülen sayılar yerine yer tutucu YAZILMAZ):

```markdown
# 53 — `/admin/login` 2FA'lı platform yöneticisi reddi Kapanış Raporu

**Tarih:** 2026-09-06 · **Dal:** `dev` (feature dalı AÇILMADI; kod + doküman aynı seri).
**Görev kartı:** `docs/gorev-kartlari/G53-admin-login-mfa.md`
**Öncül:** G52 kapsam dışı bulgusu (yerelde üretildi); G48 (`docs/audit/48-onboarding-mfa-yarisi.md`) aynı kök neden.
**Plan:** `docs/superpowers/plans/2026-09-06-g53-admin-login-mfa.md`
**Kanıt kaynakları:** kod okuması (dosya:satır aşağıda), `node_modules` kaynakları, pgTAP 66, üç Opus denetçi + sentez iş akışı (`wf_ac823a73-2bc`).

## §1 Belirti
(kartın Belirti bölümü — kısa)

## §2 Kanıt
(kartın kök neden zincirindeki 4 halka; her biri dosya:satır + tek satır alıntı;
`maybeSingle` kaynağı `postgrest-js/dist/index.mjs:403-415`; pgTAP `66_mfa_aal_politika.sql` Y1 + assert 11)

## §3 Kök neden zinciri
(numaralı 6-8 adım: signIn aal1 → fetchIsPlatformAdmin → politika FALSE → 0 satır → maybeSingle null → false → signOut+mesaj)

## §4 Elenen hipotezler
- "bayrak hesapta yok" — aynı hesap /login→/admin geçiyor.
- "hata/izin dalı" — belirti metni `adminGiris.yetkisiz`, `dogrulanamadi` değil.
- "RequireAuth yarışı: navigate anonymous görür" — auth-js `_notifyAllSubscribers` await; ayrıca bugünkü bayrak-true dalı aynı kalıp.
- "aal1 penceresinde platformAdminSelfKey'e false yazılır" — yazıcılar (`guards.tsx` RequireOrg/RequirePlatformAdmin) MfaChallengeGate çocuğu; `use-organization.tsx:104` yalnız okur.
- "captchaSifirla gerekli" — navigate unmount, widget cleanup.

## §5 Düzeltme
(Seçenek A; R1/R2/R3/R5; K-G53-1; reddedilen (b)/(c) tek cümle gerekçeyle; commit hash'leri)

## §6 Test kanıtı
### Hedefli vitest (3 dosya) — taban 35 → 42
### `npm test` (tam süit) — dosya/test sayısı, süre
### `npm run lint` — 0
### `npm run build` + `npm run check:bundle` — entry gzip KB (G52 242.12 ile karşılaştır)

## §7 Sevkiyat sonrası 🔒 kullanıcı adımları
1. 2FA'lı platform yöneticisiyle `/admin/login` → `/auth/dogrulama` → kod → `/admin`.
2. Faktörsüz platform yöneticisiyle `/admin/login` → `/admin` → MFA kurulum ekranı (mevcut G43 davranışı, gerileme değil).
3. 2FA'lı bayraksız hesapla `/admin/login` → kod → sessizce okul paneli (K-G53-1 beklenen).

## §8 Kapsam dışı bulgular
(kartın "Kapsam dışı bulgular" bölümü aynen + varsa uygulama sırasında görülenler)
```

- [ ] **Step 3: Kartı kapat**

`docs/gorev-kartlari/G53-admin-login-mfa.md` başlığındaki `**Durum:** AÇIK (…)` →
`**Durum:** KAPANDI (2026-09-06 — 4 commit: <hash1>..<hash4>; rapor docs/audit/53-admin-login-mfa.md; 🔒 canlı duman kullanıcıda)`.

- [ ] **Step 4: Commit**

```bash
cd e:/Proje/Kayıt && git add docs/audit/53-admin-login-mfa.md docs/gorev-kartlari/G53-admin-login-mfa.md
git commit -m "docs(audit): G53 — /admin/login 2FA reddi kapanış raporu + kart KAPANDI

Kanıt zinciri, elenen hipotezler, ölçülen test/lint/build/bundle sonuçları
ve sevkiyat sonrası kullanıcı duman adımları.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

Run: `cd e:/Proje/Kayıt && git status --short && git log --oneline -6`
Expected: çalışma ağacı TEMİZ; son 5 commit = docs(kart+plan) + fix + test + docs + docs(audit).

---

## Self-review (2026-09-06)

- **Kapsam ↔ kart:** kartın "Dokunulur" listesindeki 9 dosyanın her biri bir görevde
  (1: 2 dosya · 2: 1 · 3: 3 · 4: 2 · kart+plan bu commit'te). "Dokunulmaz" listesindeki
  hiçbir dosya hiçbir adımda yok.
- **R1/R2/R3/R5:** try/catch (T1 Step 4) · turnstile mock (T2) · "ağ yok" ifadesi yok (T1
  yorumu §8(b) atıflı) · önbellek yazımı yok + testte `toBeUndefined` (T1).
- **Tip tutarlılığı:** `aalDurumu(currentLevel, nextLevel)` iki test dosyasında aynı imza;
  `DogrulamaProbu` yalnız T1'de (T2 düz `<p>`); `mockedGetAal` adı iki dosyada aynı;
  `hedef` mevcut değişken (`adminGirisHedefi`), yeni tip yok.
- **Yer tutucu taraması:** ölçülecek sayılar (tam süit dosya/test sayısı, bundle KB, commit
  hash'leri) T4'te "ölçüp yaz" talimatıyla; başka TBD yok.
- **Kırmızı-yeşil:** T1 Step 3 en az 2 kesin FAIL; T2 yeni testi Görev 1 sonrası doğrudan
  yeşil (isteğe bağlı kırmızı kanıtı yazıldı).
