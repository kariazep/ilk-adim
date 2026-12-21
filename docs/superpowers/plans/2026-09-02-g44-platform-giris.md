# G44 — Platform Yönetimi Ayrı Girişi Uygulama Planı (Revizyon 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Revizyon 1 (2026-09-02):** üç eksenli karşıt doğrulama (spec↔plan tutarlılık / kod gerçekliği / kural-güvenlik-bekçi; birleşik rapor **2 BLOKER · 5 ÖNEMLİ · 10 KÜÇÜK · 6 UYARI**, 5 ham bulgu çürütüldü) plana işlendi. Bulgu numaraları (B1-B2, Ö1-Ö5, K1-K10, U1-U6) ilgili yerlerde köşeli parantezle anılır. En önemlileri: kart-içi iskelet (`FullPageLoading` DEĞİL) [B1]; `mfa-zorunlu.tsx` çıkışı da `/admin/login`'e [B2]; signIn hata dalı `'reddedildi'`ye döner (KK7 ardılı mesaj yutması) [Ö1]; bütçe ölçümü build'den SONRA [Ö2]; spec deltaları 7 madde [Ö3]; Turnstile açık-dal testi [Ö4]; router kaynak bekçisi [Ö5].

**Goal:** Platform operatörü panele `/admin/login` adresindeki ayrı kapıdan girer; `/login` her zaman okul paneline götürür (K-G42-3 otomatik yönlendirmesi sökülür); `/login`'de sessiz bir "Platform Yönetimi girişi" bağlantısı bulunur; bayraksız hesap platform kapısından içeri alınmaz.

**Architecture:** Yeni lazy sayfa `routes/auth/admin-login.tsx`, mevcut `AuthLayout` kart kabuğu altında, `RedirectIfAuth`/`RequireAuth` DIŞINDA (oturum kontrolünü üç aşamalı kendi yapar — yarış korunması). Giriş sonrası `profiles.is_platform_admin` bayrağı `fetchIsPlatformAdmin` tek kaynağından okunur; true → önbellek öncelenir + `/admin` (ya da `/admin` altı `from`); false/hata → `signOut` + form içi mesaj (fail-closed). `RequireAuth` oturumsuz kullanıcıyı `/admin` altı hedeflerde `/admin/login`'e yollar; AdminShell ve gömülü MFA kurulum ekranının çıkışı `/admin/login`'e döner. DB/EF/migration SIFIR.

**Tech Stack:** React 19 + react-router 8.3 + TanStack Query v5 + react-hook-form + zod (`@shared/auth`) + Tailwind v4 token'ları · vitest 4 + Testing Library · Supabase auth-js (`signInWithPassword`, `signOut`).

**Spec:** `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` (K-G44-1..6 kullanıcı kararları, E1..E8 mimari kararlar; Görev 8'de bu planın KK sapmalarıyla güncellenir). Master doküman `teknik-mimari.md` §5.3 (giriş yönlendirme), §10.3 (dört durum), §10.5 (guard = kolaylık), §9.4 (kimlik pili accent), §11.1 (ekran envanteri), §19 (karar kaydı).

## Global Constraints

- Dal politikası: TÜM iş doğrudan `dev`'de; feature dalı AÇILMAZ; her görev kendi commit'iyle; yeni göreve TEMİZ çalışma ağacıyla başlanır; PUSH YOK (kullanıcı "şimdi push et" demeden).
- Commit: tip İngilizce (`feat|fix|docs|test|refactor|chore`), gövde Türkçe, `G44` öneki; trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. `git add` HER commit'te dosya-dosya yazılır, dizin-geneli `git add` YOK.
- Migration YOK, DB/EF/RLS/RPC DEĞİŞMEZ (spec E8). `supabase/` dizinine DOKUNULMAZ.
- i18n: ekranda görünen HER metin `features/auth/messages.ts` (`AUTH_METIN`) üzerinden; hardcoded string YASAK. `AUTH_METIN` `features/platform-admin/messages.ts`'i İTHAL ETMEZ (yaprak/bundle kuralı) — "Platform Yönetimi" pil metni `adminGiris.pil` olarak AYRI yuvada tutulur (spec §7).
- Tasarım sistemi §9: ham hex/rastgele px ölçü YASAK (design-guard), `dark:` öneki YASAK, ham `<button>/<input>` YASAK (yalnız `components/ui/`), kimlik pili accent (`bg-accent-purple-bg text-accent-purple`) — semantic Badge tone DEĞİL. Her ekranda 4 durum (yükleniyor/boş/hata/yetkisiz).
- Tek `<h1>`: `tests/h1-parite-guard.test.ts` `routes/**` altındaki ham `<h1`'i yasaklar; `/src/routes/auth/` öneki İSTİSNA listesindedir (`:36-42`) — yeni sayfa BU YÜZDEN `routes/auth/admin-login.tsx` konumundadır (KK1). Ayrıca `tests/routes/auth-h1-sozlesmesi.test.tsx` elle sayılı bir sözleşmedir (bugün 15 render noktası) — yeni auth ekranı oraya EKLENİR (Görev 4) [K2].
- Bundle: `npm run check:bundle` yalnız mevcut `dist/`'i okur, build TETİKLEMEZ (`scripts/check-bundle-budget.mjs:21,31-33`) — HER ZAMAN `npm run build` çıktısından SONRA koşulur [Ö2]. Entry ≤ 260 KB (bugün 240.86). Yeni sayfa LAZY; `login.tsx` (EAGER) yalnız 1 `<Link>` büyür, 1 import + 1 çağrı küçülür.
- Bekçiler her görevde yeşil: `appshell-lazy-guard.test.ts`, `design-guard.test.ts`, `h1-parite-guard.test.ts`, `auth-h1-sozlesmesi.test.tsx`, Görev 4'te eklenen `router-admin-login-guard.test.ts`.
- Plandaki satır numaraları YAKLAŞIKTIR — dosyaya dokunmadan önce `grep -n` ile teyit edilir; kod bloklarındaki içerik bağlayıcıdır.
- Kapsam: görev kartının Files bölümü dışına ÇIKILMAZ; ilgisiz hata görülürse "Kapsam dışı bulgular" başlığında raporlanır. Yeni npm paketi YOK. **Silinen dosyalar (kullanıcı onayı ALINMIŞTIR, K-G44-6):** `apps/web/src/features/auth/use-giris-admin-yonlendirme.ts`, `apps/web/tests/routes/require-org-admin-yonlendirme.test.tsx` (Görev 5).
- Her görevin sonunda: ilgili vitest dosyaları (`npx vitest run <dosya>`), `npm run lint`; kaynak (`src/`) dosyasına dokunan görevlerde `npm run build` (= `tsc --noEmit && vite build`), yalnız tip yüzeyi büyüyen Görev 1-3'te `npm run typecheck` yeterli [K9]. Son görevde tam süit (`npm run test`).
- Komutlar `apps/web` içinde koşar (kökte package.json YOK): `cd e:/Proje/Kayıt/apps/web`.
- Test dili: `describe`/`it` adları Türkçe, mevcut dosya kalıbı; `vi.mock` yolları test dosyasına göreli (`../../src/...`). Mevcut bir dosyaya ekleme yaparken AYNI modülden ikinci `import` satırı AÇILMAZ — mevcut import satırı genişletilir [K7].
- Kapsam dışı bulgu (rapor U1, DOKUNULMAZ): `teknik-mimari.md:4996-4999`'daki "47 rota" ölçüm komutu (`awk 'NR>=386 && NR<=524'`) G44 ÖNCESİNDE zaten bayat (bugün 44 döner); sayının kendisi (`RequireStaff` çocukları) G44'ten etkilenmez. Kapanış raporunda "Kapsam dışı bulgular" başlığında anılır.

---

## Kilit kararlar (KK)

| # | Karar | Gerekçe |
|---|---|---|
| KK1 | Sayfa dosyası `src/routes/auth/admin-login.tsx` (spec'teki `routes/admin/login.tsx` DEĞİL). | `h1-parite-guard` `/src/routes/auth/` önekini istisna sayar; `/src/routes/admin/` altındaki ham `<h1>` bekçiyi kırar. Auth ekranı olduğu için semantik de doğru. |
| KK2 | Rota, `router.tsx`'teki mevcut "oturum durumundan bağımsız" `AuthLayout` bloğuna eklenir (`/reset-password`, `/verify-email`, `/invite/:token` kardeşi). | O blok zaten `RedirectIfAuth` ve `RequireAuth` DIŞINDA (spec E1); yeni blok açmak gereksiz. Kaynak bekçisi (Görev 4) bunu kilitler [Ö5]. |
| KK3 | `api.ts`'e `signInPlatform(input, captchaToken?) : Promise<string>` (user id döner) eklenir; mevcut `signIn` DEĞİŞMEZ. Bayrak kontrolü + `signOut` SAYFADA (routes/) yapılır. | `signIn`'in dönüş tipini değiştirmek `login.test.tsx`'teki `mockResolvedValue(undefined)` çağrılarını tsc'de kırar. `api.ts` `hooks/`ü ithal etmez; sayfa zaten `guards.tsx` gibi hem `features/auth/api` hem `hooks/use-platform-admin-self` tüketir. |
| KK4 | Yardımcılar `routes/yonlendirme.ts`'e: `adminYoluMu(yol)` + `adminGirisHedefi(from)`. `RequireAuth` ve sayfa AYNI yardımcıyı kullanır. | Tek sözleşme (G42 O11/O12 kalıbı); `/admin?x`/`/admin#y` gibi biçimler regex'le kapsanır. |
| KK5 | Turnstile widget'ı sayfada STATİK import edilir (`login.tsx`'teki `lazy()` sarmalı DEĞİL). | `login.tsx` EAGER olduğu için lazy sarmalıyordu; bu sayfa zaten kendi lazy chunk'ında — ikinci bir lazy sınırı gereksiz. Env-gate (`VITE_TURNSTILE_SITE_KEY` yoksa render YOK) AYNEN; açık dal ayrı test dosyasıyla kanıtlanır [Ö4]. |
| KK6 | Submit metni `'Giriş Yap'` (`/login` ile AYNI büyük harf kullanımı). | Arayüz sözlüğü tutarlı: aynı eylem her yerde aynı ad. |
| KK7 | `signOut` hatası YUTULUR (sayfada `try/catch`), mesaj yine gösterilir. **Ardılı [Ö1]:** oturum tarayıcıda kalabileceğinden signIn HATA dalı da `'reddedildi'` aşamasına döner (`'bekliyor'` DEĞİL) — mount-yönlendirme dalı yalnız `'bekliyor'`da çalışır, aksi hâlde ikinci denemedeki hata mesajı `/admin`'e Navigate ile yutulurdu. | Spec §5: sunucu kapıları asıl savunma; `/admin`'e giderse `RequirePlatformAdmin` `/`'e atar. |
| KK8 | `RequireOrg`'daki üyeliksiz-bayraklı → `/admin` dalı (`guards.tsx:143-145`) DOKUNULMAZ; yalnız K-G42-3 işaret dalı sökülür. | Spec E3 (destek oturumu dönüş yolu). |
| KK9 | `admin-shell.test.tsx`'te `/login` yer tutucu rotası `/admin/login`'e çevrilir; metin `'Platform giriş sayfası'`; test ADI da güncellenir [K4]. | Çıkış hedefi değişti; test yalnız hedefi doğrular. |
| KK10 | E-posta alanı `autoComplete="username"` (`login.tsx:207` ile AYNI; spec §4'teki `"email"` yanlış, Görev 8'de düzeltilir) [Ö3c]. | Tarayıcı şifre yöneticileri kullanıcı adı alanını `username` ile eşler; repo kalıbı. |
| KK11 | Sayfanın mount-yönlendirme dalı da `adminGirisHedefi(state.from)` kullanır (`/admin` sabiti DEĞİL) [K5]. | Başka sekmede oturum açıp dönen kullanıcının derin bağlantısı (Görev 6 `RequireAuth` `from` taşır) kaybolmasın; yardımcı güvensiz/`/admin` dışı değerleri zaten `/admin`'e indirir. |
| KK12 | "Yükleniyor" durumu `AuthLayout` kartının İÇİNDE yerel `Skeleton` üçlüsüdür (`reset-password.tsx:44-52` birebiri, `role="status"` + `aria-label={ROTA_METIN.yukleniyor}`); `FullPageLoading` (`min-h-dvh` tam-sayfa blok) İTHAL EDİLMEZ [B1]. | Aynı kabuktaki tek emsal (`reset-password.tsx:17-19`) bunu açıkça yasaklamış; kart içine tam-sayfa blok gömmek düzeni bozar. Yan kazanç: `routes/auth → routes/guards` çapraz bağı doğmaz. |
| KK13 | Platform-admin'e ÖZEL ikinci çıkış noktası `routes/mfa-zorunlu.tsx` (RequirePlatformAdmin'in gömülü kurulum ekranı, tek tüketici `guards.tsx:386`) de `/admin/login`'e döner [B2]. `routes/auth/dogrulama.tsx:127,139`'un `/login` dönüşü okul kullanıcılarıyla PAYLAŞIMLI olduğundan DEĞİŞMEZ — spec §11'e bilinçli devir yazılır. | İlk gerçek operatörün ilk girişinde faktör yoktur; tam bu ekrandan çıkarsa okul kapısına savrulur, kapı modeli ilk turda kırılırdı. |
| KK14 | `/login`'deki platform bağlantısı KALICI alt çizgili (`underline underline-offset-4`), kapsayıcı `text-caption text-natural-text-muted` [K6]. | "Sessiz" ≠ "görünmez": `MarkaPaneli`'nin sessiz bağlantı emsali (`login.tsx:407`) kalıcı alt çizgi taşır; hover-only alt çizgi düz metinden ayırt edilemezdi. |

---

## Dosya haritası

| Dosya | İşlem | Görev |
|---|---|---|
| `apps/web/src/routes/yonlendirme.ts` | `adminYoluMu`, `adminGirisHedefi` eklenir | 1 |
| `apps/web/tests/routes/yonlendirme.test.ts` | 2 yeni `describe` (import satırı genişletilir) | 1 |
| `apps/web/src/features/auth/messages.ts` | `login.platformGirisi` + `adminGiris` grubu | 2 |
| `apps/web/tests/features/auth-messages.test.ts` | `adminGiris` describe'ı | 2 |
| `apps/web/src/features/auth/api.ts` | `signInPlatform` | 3 |
| `apps/web/tests/features/auth-api-platform.test.ts` | YENİ | 3 |
| `apps/web/src/routes/auth/admin-login.tsx` | YENİ sayfa | 4 |
| `apps/web/src/routes/router.tsx` | lazy tanım + rota | 4 |
| `apps/web/tests/routes/admin-login.test.tsx` | YENİ (14 senaryo) | 4 |
| `apps/web/tests/routes/admin-login-turnstile.test.tsx` | YENİ (Turnstile iki dünya) [Ö4] | 4 |
| `apps/web/tests/routes/router-admin-login-guard.test.ts` | YENİ (router.tsx kaynak bekçisi) [Ö5] | 4 |
| `apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx` | +1 render noktası (15→16) [K2] | 4 |
| `apps/web/src/routes/auth/login.tsx` | bağlantı + işaret sökümü | 5 |
| `apps/web/src/routes/guards.tsx` | `RequireOrg` işaret dalı sökümü + bayat yorum | 5 |
| `apps/web/src/hooks/use-session.tsx` | işaret anahtarı sökümü | 5 |
| `apps/web/src/features/auth/use-giris-admin-yonlendirme.ts` | SİLİNİR | 5 |
| `apps/web/tests/routes/require-org-admin-yonlendirme.test.tsx` | SİLİNİR | 5 |
| `apps/web/tests/routes/login.test.tsx` | 2 yeni test | 5 |
| `apps/web/tests/hooks/use-session-signout.test.tsx` | 1 test daraltılır | 5 |
| `apps/web/tests/routes/guards.test.tsx` | bayat yorum (`:336`) [K1] | 5 |
| `apps/web/src/routes/guards.tsx` | `RequireAuth` hedef ayrımı | 6 |
| `apps/web/tests/routes/guards.test.tsx` | `renderTree` + 3 test | 6 |
| `apps/web/src/components/layout/admin-shell.tsx` | çıkış hedefi | 7 |
| `apps/web/src/routes/mfa-zorunlu.tsx` | çıkış hedefi [B2] | 7 |
| `apps/web/tests/components/admin-shell.test.tsx` | rota + metin + test adı | 7 |
| `apps/web/tests/routes/mfa-zorunlu-cikis.test.tsx` | YENİ [B2] | 7 |
| `teknik-mimari.md` §5.3, §11.1, §19 | doküman | 8 |
| `docs/audit/42-giris-denetimi.md` §9.4 + §9.5 | K-G42-3 geri alma notu | 8 |
| `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` | KK deltaları (7 madde) [Ö3] | 8 |

---

### Task 1: Yönlendirme yardımcıları (`adminYoluMu`, `adminGirisHedefi`)

**Files:**
- Modify: `apps/web/src/routes/yonlendirme.ts` (dosya sonu)
- Test: `apps/web/tests/routes/yonlendirme.test.ts` (import satırı `:2` + dosya sonu)

**Interfaces:**
- Consumes: mevcut `guvenliFrom(deger: unknown): string | null`.
- Produces: `adminYoluMu(yol: string): boolean` · `adminGirisHedefi(from: unknown): string` (her zaman `/admin` ile başlayan bir yol döner; asla `/admin/login`).

- [ ] **Step 1: Başarısız testleri yaz**

`apps/web/tests/routes/yonlendirme.test.ts` — `:2`'deki mevcut import satırını GENİŞLET (ikinci import satırı AÇMA) [K7a]:

```ts
import { guvenliFrom, tamYol, adminYoluMu, adminGirisHedefi } from '../../src/routes/yonlendirme';
```

Dosyanın SONUNA ekle:

```ts
// G44 (spec E4) — kapı modeli derin bağlantıda da tutar: `/admin` altı
// hedefler platform kapısına, gerisi okul kapısına.
describe('adminYoluMu (G44 E4)', () => {
  it.each(['/admin', '/admin/', '/admin/audit', '/admin?x=1', '/admin#ust', '/admin/organizations/abc?sekme=uyeler'])(
    '/admin altı sayılır: %s',
    (yol) => expect(adminYoluMu(yol)).toBe(true),
  );
  it.each(['/', '/administrator', '/adminx', '/children', '/settings/admin', '/login'])(
    '/admin altı DEĞİL: %s',
    (yol) => expect(adminYoluMu(yol)).toBe(false),
  );
});

describe('adminGirisHedefi (G44 E4)', () => {
  it.each(['/admin/audit', '/admin', '/admin/organizations/abc?sekme=uyeler#ust'])(
    'güvenli ve /admin altı from AYNEN döner: %s',
    (from) => expect(adminGirisHedefi(from)).toBe(from),
  );
  it.each(['/children', '/', '//kotu.example', 'https://kotu.example', '', undefined, null, 42, '/admin/login', '/admin/login?x=1'])(
    'aksi hâlde /admin: %j',
    (from) => expect(adminGirisHedefi(from)).toBe('/admin'),
  );
});
```

- [ ] **Step 2: Testin kırmızı olduğunu gör**

Run: `cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/yonlendirme.test.ts`
Expected: FAIL — `adminYoluMu is not a function` / export bulunamadı.

- [ ] **Step 3: Yardımcıları yaz**

`apps/web/src/routes/yonlendirme.ts` dosyasının SONUNA ekle:

```ts
// G44 (spec E4, K-G44-1) — kapı modeli: `/admin` ve altındaki her yol
// platform kapısına aittir. Sorgu/hash ekleri (`/admin?x`, `/admin#y`)
// da kapsanır; `/administrator` gibi önek-benzerleri KAPSANMAZ.
export function adminYoluMu(yol: string): boolean {
  return /^\/admin(?:[/?#]|$)/.test(yol);
}

// `/admin/login`'in giriş sonrası (ve zaten-oturumlu mount) hedefi:
// `state.from` yalnız güvenli (guvenliFrom) VE `/admin` altındaysa
// kullanılır; `/admin/login`'in kendisi hedef olamaz (girişten sonra
// sayfaya geri dönmek anlamsız). Aksi her durumda panel kökü.
export function adminGirisHedefi(from: unknown): string {
  const yol = guvenliFrom(from);
  if (yol && adminYoluMu(yol) && !/^\/admin\/login(?:[/?#]|$)/.test(yol)) return yol;
  return '/admin';
}
```

- [ ] **Step 4: Testin yeşil olduğunu gör**

Run: `npx vitest run tests/routes/yonlendirme.test.ts`
Expected: PASS (tüm `it.each` satırları; dosya toplam 25 yeni `it`).

- [ ] **Step 5: Lint + typecheck + commit** [K9]

```bash
cd e:/Proje/Kayıt/apps/web && npm run lint && npm run typecheck
cd e:/Proje/Kayıt && git add apps/web/src/routes/yonlendirme.ts apps/web/tests/routes/yonlendirme.test.ts
git commit -m "feat(auth): G44 Görev 1 — adminYoluMu + adminGirisHedefi yönlendirme yardımcıları

Kapı modelinin derin bağlantı sözleşmesi (spec E4): /admin altı hedefler
platform kapısına aittir; /admin/login giriş sonrası hedef olamaz.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: i18n — `AUTH_METIN.adminGiris` + `login.platformGirisi`

**Files:**
- Modify: `apps/web/src/features/auth/messages.ts` (`login` grubu sonu ~:71; `rolSecimi` grubundan ÖNCE yeni grup)
- Test: `apps/web/tests/features/auth-messages.test.ts` (dosya sonu)

**Interfaces:**
- Produces: `AUTH_METIN.login.platformGirisi: string` · `AUTH_METIN.adminGiris.{pil, baslik, aciklama, epostaEtiket, sifreEtiket, submit, okulGirisi, sifreLink, yetkisiz, yetkisizOkulLink, dogrulanamadi}` (hepsi `string`, `as const`).

- [ ] **Step 1: Başarısız testi yaz**

`apps/web/tests/features/auth-messages.test.ts` dosyasının SONUNA ekle (`AUTH_METIN` `:12`'de zaten ithal):

```ts
// G44 — Platform Yönetimi ayrı girişi sözlüğü (spec §7). Metinler
// bağlayıcıdır: kullanıcı kararı K-G44-4 ("dürüst mesaj") ve KK6
// (submit = /login ile aynı 'Giriş Yap').
describe('AUTH_METIN.adminGiris (G44)', () => {
  it('login.platformGirisi bağlantı metni', () => {
    expect(AUTH_METIN.login.platformGirisi).toBe('Platform Yönetimi girişi');
  });

  it('adminGiris yuvası tam ve metinler spec ile aynı', () => {
    expect(AUTH_METIN.adminGiris).toEqual({
      pil: 'Platform Yönetimi',
      baslik: 'Platform Yönetimi Girişi',
      aciklama: 'Yalnız platform ekibi içindir.',
      epostaEtiket: 'E-posta',
      sifreEtiket: 'Şifre',
      submit: 'Giriş Yap',
      okulGirisi: 'Okul girişine dön',
      sifreLink: 'Şifremi unuttum',
      yetkisiz: 'Bu giriş yalnız platform ekibine açıktır.',
      yetkisizOkulLink: 'Okul girişini kullan',
      dogrulanamadi: 'Yetki doğrulanamadı. Tekrar dene.',
    });
  });
});
```

- [ ] **Step 2: Kırmızı**

Run: `npx vitest run tests/features/auth-messages.test.ts`
Expected: FAIL — `adminGiris` undefined.

- [ ] **Step 3: Sözlüğü yaz**

`apps/web/src/features/auth/messages.ts` — `login` grubunda `guvenSeridi: 'KVKK uyumlu · Kimlik verileri şifreli',` satırının HEMEN ALTINA (grup kapanış `},`'sinden önce):

```ts
    // G44 (K-G44-3) — güven şeridinin altındaki sessiz platform bağlantısı.
    platformGirisi: 'Platform Yönetimi girişi',
```

`login` grubu kapandıktan sonra, `// G14 — rol kartlı giriş.` yorumundan ÖNCE yeni grup:

```ts
  // G44 — /admin/login (routes/auth/admin-login.tsx). `pil` metni
  // platform-admin/messages.ts `kabuk.kimlikPili` ile AYNI dizedir ama
  // BİLEREK ayrı yuvadadır: bu sözlük platform-admin sözlüğünü İTHAL
  // ETMEZ (yaprak/bundle kuralı — o dosya lazy /admin/* chunk'ına aittir).
  // `yetkisiz` = K-G44-4 dürüst mesaj (hesap varlığını doğrular; K-G42-2
  // sapmasıyla tutarlı, spec §8).
  adminGiris: {
    pil: 'Platform Yönetimi',
    baslik: 'Platform Yönetimi Girişi',
    aciklama: 'Yalnız platform ekibi içindir.',
    epostaEtiket: 'E-posta',
    sifreEtiket: 'Şifre',
    submit: 'Giriş Yap',
    okulGirisi: 'Okul girişine dön',
    sifreLink: 'Şifremi unuttum',
    yetkisiz: 'Bu giriş yalnız platform ekibine açıktır.',
    yetkisizOkulLink: 'Okul girişini kullan',
    dogrulanamadi: 'Yetki doğrulanamadı. Tekrar dene.',
  },
```

- [ ] **Step 4: Yeşil**

Run: `npx vitest run tests/features/auth-messages.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint + typecheck + commit** [K9]

```bash
cd e:/Proje/Kayıt/apps/web && npm run lint && npm run typecheck
cd e:/Proje/Kayıt && git add apps/web/src/features/auth/messages.ts apps/web/tests/features/auth-messages.test.ts
git commit -m "feat(auth): G44 Görev 2 — adminGiris sözlük yuvası + login.platformGirisi

/admin/login ekranının tüm metinleri AUTH_METIN.adminGiris altında;
/login'deki sessiz bağlantı metni login.platformGirisi. Platform-admin
sözlüğü ithal edilmez (yaprak kuralı).

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: `signInPlatform` — kullanıcı kimliği döndüren giriş çağrısı

**Files:**
- Modify: `apps/web/src/features/auth/api.ts` (`signIn` fonksiyonunun HEMEN ALTINA)
- Test: `apps/web/tests/features/auth-api-platform.test.ts` (YENİ)

**Interfaces:**
- Produces: `signInPlatform(input: LoginInput, captchaToken?: string): Promise<string>` — başarıda `user.id`; Supabase hatasını AYNEN fırlatır (`mapAuthError` çevirir); `data.user` yoksa `Error('bilinmeyen')`.

- [ ] **Step 1: Başarısız testi yaz**

`apps/web/tests/features/auth-api-platform.test.ts` (YENİ):

```ts
// G44 Görev 3 — signInPlatform: signIn ile AYNI signInWithPassword gövdesi
// (captchaToken yalnız verilince `options`a girer), farkı yalnız user.id
// döndürmesi. Bayrak kontrolü BURADA DEĞİL (KK3) — sayfada.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: vi.fn() } },
}));

import { supabase } from '../../src/lib/supabase';
import { signInPlatform } from '../../src/features/auth/api';

const mockedSignInWithPassword = vi.mocked(supabase.auth.signInWithPassword);
const GIRDI = { email: 'op@platform.test', password: 'x'.repeat(10) };

describe('signInPlatform (G44)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('başarıda user.id döner; captcha yokken gövdede options YOK', async () => {
    mockedSignInWithPassword.mockResolvedValue({
      data: { user: { id: 'u-42' }, session: {} },
      error: null,
    } as never);
    await expect(signInPlatform(GIRDI)).resolves.toBe('u-42');
    expect(mockedSignInWithPassword).toHaveBeenCalledWith({ email: GIRDI.email, password: GIRDI.password });
  });

  it('captchaToken verilince options.captchaToken gönderilir', async () => {
    mockedSignInWithPassword.mockResolvedValue({
      data: { user: { id: 'u-42' }, session: {} },
      error: null,
    } as never);
    await signInPlatform(GIRDI, 'tok-1');
    expect(mockedSignInWithPassword).toHaveBeenCalledWith({
      email: GIRDI.email,
      password: GIRDI.password,
      options: { captchaToken: 'tok-1' },
    });
  });

  it('Supabase hatası AYNEN fırlatılır (mapAuthError çevirsin)', async () => {
    const hata = { __isAuthError: true, name: 'AuthApiError', message: 'x', status: 400, code: 'invalid_credentials' };
    mockedSignInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: hata } as never);
    await expect(signInPlatform(GIRDI)).rejects.toBe(hata);
  });

  it('hata yok ama user yoksa Error("bilinmeyen")', async () => {
    mockedSignInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error: null } as never);
    await expect(signInPlatform(GIRDI)).rejects.toThrow('bilinmeyen');
  });
});
```

- [ ] **Step 2: Kırmızı**

Run: `npx vitest run tests/features/auth-api-platform.test.ts`
Expected: FAIL — `signInPlatform` export yok.

- [ ] **Step 3: Fonksiyonu yaz**

`apps/web/src/features/auth/api.ts` — `signIn` fonksiyonunun kapanışından HEMEN SONRA:

```ts
// G44 (KK3) — /admin/login için giriş: `signIn` İLE AYNI gövde (captcha
// koşulu dahil), tek farkı `user.id` döndürmesi — sayfa bu kimlikle
// `fetchIsPlatformAdmin` sorgusunu atar (bayrak kontrolü ve gerekirse
// signOut SAYFADA, routes/auth/admin-login.tsx). `signIn`in dönüş tipi
// BİLEREK değiştirilmedi (login.test.tsx `mockResolvedValue(undefined)`).
export async function signInPlatform(input: LoginInput, captchaToken?: string): Promise<string> {
  const { data, error } = await supabase.auth.signInWithPassword({
    ...input,
    ...(captchaToken ? { options: { captchaToken } } : {}),
  });
  if (error) throw error;
  if (!data.user) throw new Error('bilinmeyen');
  return data.user.id;
}
```

- [ ] **Step 4: Yeşil**

Run: `npx vitest run tests/features/auth-api-platform.test.ts`
Expected: PASS (4/4).

- [ ] **Step 5: Lint + typecheck + commit**

```bash
cd e:/Proje/Kayıt/apps/web && npm run lint && npm run typecheck
cd e:/Proje/Kayıt && git add apps/web/src/features/auth/api.ts apps/web/tests/features/auth-api-platform.test.ts
git commit -m "feat(auth): G44 Görev 3 — signInPlatform (user.id döndüren giriş çağrısı)

signIn ile aynı signInWithPassword gövdesi; bayrak kontrolü sayfada
kalır (KK3). signIn'in imzası değişmedi.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: `/admin/login` sayfası + rota + bekçiler

**Files:**
- Create: `apps/web/src/routes/auth/admin-login.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy tanımlar bölümü — `const NoOrganizationPage = lazy(...)` satırının üstü; rota bloğu ~:310-319 "Oturum durumundan bağımsız" `AuthLayout` children)
- Test: `apps/web/tests/routes/admin-login.test.tsx` (YENİ, 14 senaryo)
- Test: `apps/web/tests/routes/admin-login-turnstile.test.tsx` (YENİ) [Ö4]
- Test: `apps/web/tests/routes/router-admin-login-guard.test.ts` (YENİ) [Ö5]
- Test: `apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx` (import + 1 `it`, başlık sayacı 15→16) [K2]

**Interfaces:**
- Consumes: `signInPlatform`, `signOut` (`features/auth/api`) · `fetchIsPlatformAdmin`, `platformAdminSelfKey` (`hooks/use-platform-admin-self`) · `adminGirisHedefi` (`routes/yonlendirme`) · `AUTH_METIN.adminGiris`, `AUTH_METIN.login.dogrulama*`, `mapAuthError` · `Skeleton` (`components/ui/skeleton`) · `ROTA_METIN.yukleniyor` (`routes/route-messages`) · `useSession`.
- Produces: default export `AdminLoginPage` (React bileşeni); rota `/admin/login`.

- [ ] **Step 1: Başarısız testleri yaz — ana dosya**

`apps/web/tests/routes/admin-login.test.tsx` (YENİ):

```tsx
// apps/web/tests/routes/admin-login.test.tsx — G44 Görev 4.
// /admin/login: AuthLayout kabuğu altında, RedirectIfAuth DIŞINDA (spec E1);
// giriş sonrası bayrak kapısı (spec §5), yarış korunması (E1), hedef
// kısıtı (E4/KK11), KK7 ardılı (Ö1). Turnstile AÇIK dünyası ayrı dosyada
// (admin-login-turnstile.test.tsx); burada env boş stub'lanır [U4].
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { SessionContextValue } from '../../src/hooks/use-session';
import { AuthLayout } from '../../src/components/layout/auth-layout';
import { createQueryClient } from '../../src/lib/query';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/features/auth/api');
// `platformAdminSelfKey` GERÇEK kalır (önbellek anahtarı sözleşmesi);
// yalnız ağ çağrısı mock'lanır.
vi.mock('../../src/hooks/use-platform-admin-self', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/hooks/use-platform-admin-self')>();
  return { ...actual, fetchIsPlatformAdmin: vi.fn() };
});

import { useSession } from '../../src/hooks/use-session';
import { signInPlatform, signOut } from '../../src/features/auth/api';
import { fetchIsPlatformAdmin, platformAdminSelfKey } from '../../src/hooks/use-platform-admin-self';
import AdminLoginPage from '../../src/routes/auth/admin-login';

const mockedSession = vi.mocked(useSession);
const mockedSignInPlatform = vi.mocked(signInPlatform);
const mockedSignOut = vi.mocked(signOut);
const mockedFetchFlag = vi.mocked(fetchIsPlatformAdmin);

function session(status: SessionContextValue['status']): SessionContextValue {
  return {
    status,
    session: status === 'authenticated' ? ({ user: { id: 'u1' } } as SessionContextValue['session']) : null,
  };
}

function fakeAuthApiError(code: string): unknown {
  return { __isAuthError: true, name: 'AuthApiError', message: 'gizli', status: 400, code };
}

// Prod QueryClient varsayılanları (staleTime 30sn) — E6 "ikinci istek
// atılmaz" iddiası bu varsayılana dayanır [U6a].
function kur(opts: { from?: string; queryClient?: QueryClient } = {}) {
  const queryClient = opts.queryClient ?? createQueryClient();
  const router = createMemoryRouter(
    [
      {
        element: <AuthLayout />,
        children: [{ path: '/admin/login', element: <AdminLoginPage /> }],
      },
      { path: '/admin', element: <p>platform paneli</p> },
      { path: '/admin/audit', element: <p>denetim kayıtları</p> },
      { path: '/login', element: <p>okul girişi</p> },
      { path: '/forgot-password', element: <p>şifremi unuttum sayfası</p> },
    ],
    { initialEntries: [opts.from ? { pathname: '/admin/login', state: { from: opts.from } } : '/admin/login'] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { queryClient };
}

async function doldurVeGonder(user: ReturnType<typeof userEvent.setup>, sifre = 'x'.repeat(10)) {
  await user.type(screen.getByLabelText('E-posta', { exact: false }), 'op@platform.test');
  if (sifre) await user.type(screen.getByLabelText('Şifre', { exact: false, selector: 'input' }), sifre);
  await user.click(screen.getByRole('button', { name: 'Giriş Yap' }));
}

describe('AdminLoginPage (G44)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
    mockedSession.mockReturnValue(session('anonymous'));
    mockedSignOut.mockResolvedValue(undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('oturum yüklenirken kart içi iskelet gösterir (role=status, KK12)', () => {
    mockedSession.mockReturnValue(session('loading'));
    kur();
    expect(screen.getByRole('status', { name: 'Yükleniyor' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('pil + tek h1 + form + iki bağlantı görünür; rol kartı / beni hatırla / kayıt bağlantısı YOK', () => {
    kur();
    expect(screen.getByText('Platform Yönetimi')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Platform Yönetimi Girişi' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText('Yalnız platform ekibi içindir.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-posta', { exact: false })).toHaveFocus();
    expect(screen.getByLabelText('Şifre', { exact: false, selector: 'input' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Okul girişine dön' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Şifremi unuttum' })).toHaveAttribute('href', '/forgot-password');
    expect(screen.queryByRole('button', { name: /Öğretmen/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Beni hatırla')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Okul hesabı aç' })).not.toBeInTheDocument();
    // Turnstile env boş → widget/bekleme metni yok, düğme aktif.
    expect(screen.queryByTestId('turnstile-widget')).not.toBeInTheDocument();
    expect(screen.queryByText('Güvenlik doğrulaması tamamlandığında düğme aktifleşir.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeEnabled();
  });

  it('bayraklı hesap: signInPlatform → bayrak true → önbellek öncelenir → /admin', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockResolvedValue('u1');
    mockedFetchFlag.mockResolvedValue(true);
    const { queryClient } = kur();
    await doldurVeGonder(user);
    expect(await screen.findByText('platform paneli')).toBeInTheDocument();
    expect(mockedSignInPlatform).toHaveBeenCalledWith({ email: 'op@platform.test', password: 'x'.repeat(10) });
    expect(mockedFetchFlag).toHaveBeenCalledWith('u1');
    expect(queryClient.getQueryData(platformAdminSelfKey('u1'))).toBe(true);
    expect(mockedSignOut).not.toHaveBeenCalled();
  });

  it('bayraksız hesap: signOut çağrılır, dürüst mesaj + okul girişi bağlantısı, sayfada KALIR, tek h1 (K-G44-4)', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockResolvedValue('u1');
    mockedFetchFlag.mockResolvedValue(false);
    kur();
    await doldurVeGonder(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu giriş yalnız platform ekibine açıktır.');
    expect(mockedSignOut).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Okul girişini kullan' })).toHaveAttribute('href', '/login');
    expect(screen.queryByText('platform paneli')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Platform Yönetimi Girişi' })).toBeInTheDocument();
  });

  it('bayrak sorgusu hata verirse fail-closed: signOut + "doğrulanamadı" (E2)', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockResolvedValue('u1');
    mockedFetchFlag.mockRejectedValue(new Error('bilinmeyen'));
    kur();
    await doldurVeGonder(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Yetki doğrulanamadı. Tekrar dene.');
    expect(mockedSignOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: 'Okul girişini kullan' })).not.toBeInTheDocument();
  });

  it('signOut hata verse de mesaj gösterilir (KK7)', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockResolvedValue('u1');
    mockedFetchFlag.mockResolvedValue(false);
    mockedSignOut.mockRejectedValue(new Error('ağ'));
    kur();
    await doldurVeGonder(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu giriş yalnız platform ekibine açıktır.');
  });

  // Ö1 — KK7 ardılı: signOut BAŞARISIZ (oturum authenticated kaldı), ikinci
  // denemede signIn hata verir → mesaj görünür, /admin'e SAVRULMAZ.
  it('signOut reddedilmiş oturumla ikinci denemede signIn hatası: mesaj görünür, yönlendirme YOK (Ö1)', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockResolvedValueOnce('u1');
    mockedFetchFlag.mockResolvedValue(false);
    mockedSignOut.mockRejectedValue(new Error('ağ'));
    kur();
    await doldurVeGonder(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu giriş yalnız platform ekibine açıktır.');
    // Gerçek dünyada SessionProvider oturumu hâlâ 'authenticated' görür.
    mockedSession.mockReturnValue(session('authenticated'));
    mockedSignInPlatform.mockRejectedValueOnce(fakeAuthApiError('invalid_credentials'));
    await user.clear(screen.getByLabelText('Şifre', { exact: false, selector: 'input' }));
    await user.type(screen.getByLabelText('Şifre', { exact: false, selector: 'input' }), 'y'.repeat(10));
    await user.click(screen.getByRole('button', { name: 'Giriş Yap' }));
    // Eski alert DOM'da kalabilir — findByRole ilk eşleşmeyi döndürür; yeni
    // metni bekle.
    expect(await screen.findByText('E-posta veya şifre hatalı.')).toBeInTheDocument();
    expect(screen.queryByText('Bu giriş yalnız platform ekibine açıktır.')).not.toBeInTheDocument();
    expect(screen.queryByText('platform paneli')).not.toBeInTheDocument();
  });

  // E1 — ara iddia (authenticated + 'kontrol') mock'un yeniden render
  // tetiklememesi nedeniyle boştadır; asıl mutasyon kanıtı 'reddedildi'
  // render'ındadır: koşul silinirse o render /admin'e Navigate eder ve
  // alert iddiası düşer [U3].
  it('kontrol sürerken oturum authenticated olsa da YÖNLENDİRME YOK (E1 yarış korunması)', async () => {
    const user = userEvent.setup();
    let bayragiCoz: (v: boolean) => void = () => {};
    mockedSignInPlatform.mockImplementation(async () => {
      mockedSession.mockReturnValue(session('authenticated'));
      return 'u1';
    });
    mockedFetchFlag.mockReturnValue(new Promise<boolean>((resolve) => { bayragiCoz = resolve; }));
    kur();
    await doldurVeGonder(user);
    await waitFor(() => expect(mockedFetchFlag).toHaveBeenCalled());
    expect(screen.queryByText('platform paneli')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Platform Yönetimi Girişi' })).toBeInTheDocument();
    bayragiCoz(false);
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu giriş yalnız platform ekibine açıktır.');
    expect(screen.queryByText('platform paneli')).not.toBeInTheDocument();
  });

  it('zaten oturumlu gelen kullanıcı doğrudan /admin\'e gider (guard bayraksızı /\'e atar)', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    kur();
    expect(screen.getByText('platform paneli')).toBeInTheDocument();
    expect(mockedSignInPlatform).not.toHaveBeenCalled();
  });

  // KK11 — mount dalı da derin bağlantıyı korur.
  it('zaten oturumlu + state.from /admin altında → oraya gider (KK11)', () => {
    mockedSession.mockReturnValue(session('authenticated'));
    kur({ from: '/admin/audit' });
    expect(screen.getByText('denetim kayıtları')).toBeInTheDocument();
  });

  it('state.from /admin altındaysa oraya, değilse /admin\'e döner (E4)', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockResolvedValue('u1');
    mockedFetchFlag.mockResolvedValue(true);
    kur({ from: '/admin/audit' });
    await doldurVeGonder(user);
    expect(await screen.findByText('denetim kayıtları')).toBeInTheDocument();
  });

  it('state.from okul yoluysa /admin\'e döner (E4)', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockResolvedValue('u1');
    mockedFetchFlag.mockResolvedValue(true);
    kur({ from: '/children' });
    await doldurVeGonder(user);
    expect(await screen.findByText('platform paneli')).toBeInTheDocument();
  });

  it('signIn hatası form içinde Türkçe kalıcı mesaj olarak görünür; bayrak sorgusu atılmaz', async () => {
    const user = userEvent.setup();
    mockedSignInPlatform.mockRejectedValue(fakeAuthApiError('invalid_credentials'));
    kur();
    await doldurVeGonder(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('E-posta veya şifre hatalı.');
    expect(mockedFetchFlag).not.toHaveBeenCalled();
    expect(mockedSignOut).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeEnabled();
  });

  // U6b — negatif iddia pozitif yan etkiden SONRA (zod mesajı görünür).
  it('boş şifreyle submit: "Şifre gerekli" görünür, signInPlatform hiç çağrılmaz', async () => {
    const user = userEvent.setup();
    kur();
    await doldurVeGonder(user, '');
    await screen.findByText('Şifre gerekli');
    expect(mockedSignInPlatform).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Başarısız testleri yaz — Turnstile iki dünya** [Ö4]

`apps/web/tests/routes/admin-login-turnstile.test.tsx` (YENİ) — `forgot-password-turnstile.test.tsx`'in kalıbı (window.turnstile simülasyonu):

```tsx
// apps/web/tests/routes/admin-login-turnstile.test.tsx — G44 Görev 4 (Ö4).
// KK5: TurnstileWidget bu sayfada STATİK import; env-gate AYNEN. Emsal:
// forgot-password-turnstile.test.tsx (window.turnstile manuel simülasyon,
// jsdom ağa çıkmaz). Sözleşme:
//   - VITE_TURNSTILE_SITE_KEY YOKSA: widget/script yok, signInPlatform TEK
//     argümanla çağrılır.
//   - VARSA: widget render, "Giriş Yap" token gelene kadar disabled, token
//     sonrası signInPlatform(values, token); signInPlatform reddinde
//     captchaToken sıfırlanır + widget reset; bayraksız dalda (signIn
//     BAŞARILI, token TÜKETİLDİ) da reset çağrılır.
import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthLayout } from '../../src/components/layout/auth-layout';
import { createQueryClient } from '../../src/lib/query';
import type { TurnstileRenderOptions } from '../../src/types/turnstile';

vi.mock('../../src/hooks/use-session', () => ({ useSession: vi.fn() }));
vi.mock('../../src/features/auth/api');
vi.mock('../../src/hooks/use-platform-admin-self', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/hooks/use-platform-admin-self')>();
  return { ...actual, fetchIsPlatformAdmin: vi.fn() };
});

import { useSession } from '../../src/hooks/use-session';
import { signInPlatform, signOut } from '../../src/features/auth/api';
import { fetchIsPlatformAdmin } from '../../src/hooks/use-platform-admin-self';
import AdminLoginPage from '../../src/routes/auth/admin-login';

const mockedSession = vi.mocked(useSession);
const mockedSignInPlatform = vi.mocked(signInPlatform);
const mockedSignOut = vi.mocked(signOut);
const mockedFetchFlag = vi.mocked(fetchIsPlatformAdmin);
const SCRIPT_ID = 'cf-turnstile-script';

type RenderFn = (container: HTMLElement, options: TurnstileRenderOptions) => string;
type RemoveFn = (widgetId: string) => void;
type ResetFn = (widgetId?: string) => void;

function kur() {
  const router = createMemoryRouter(
    [
      { element: <AuthLayout />, children: [{ path: '/admin/login', element: <AdminLoginPage /> }] },
      { path: '/admin', element: <p>platform paneli</p> },
      { path: '/login', element: <p>okul girişi</p> },
    ],
    { initialEntries: ['/admin/login'] },
  );
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function doldur(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('E-posta', { exact: false }), 'op@platform.test');
  await user.type(screen.getByLabelText('Şifre', { exact: false, selector: 'input' }), 'x'.repeat(10));
}

function simulateScriptLoad(
  render: Mock<RenderFn>,
  remove: Mock<RemoveFn>,
  reset: Mock<ResetFn> = vi.fn<ResetFn>(),
): void {
  window.turnstile = { render, remove, reset };
  const script = document.getElementById(SCRIPT_ID);
  script?.dispatchEvent(new Event('load'));
}

describe('AdminLoginPage + Turnstile (G44 KK5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedSession.mockReturnValue({ status: 'anonymous', session: null });
    mockedSignOut.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    delete window.turnstile;
    document.getElementById(SCRIPT_ID)?.remove();
  });

  describe('VITE_TURNSTILE_SITE_KEY YOK', () => {
    beforeEach(() => vi.stubEnv('VITE_TURNSTILE_SITE_KEY', ''));

    it('widget render edilmez, script enjekte edilmez, signInPlatform TEK argümanla çağrılır', async () => {
      mockedSignInPlatform.mockResolvedValue('u1');
      mockedFetchFlag.mockResolvedValue(true);
      const user = userEvent.setup();
      kur();
      expect(document.getElementById(SCRIPT_ID)).toBeNull();
      expect(screen.queryByTestId('turnstile-widget')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeEnabled();
      await doldur(user);
      await user.click(screen.getByRole('button', { name: 'Giriş Yap' }));
      await screen.findByText('platform paneli');
      expect(mockedSignInPlatform.mock.calls[0]).toHaveLength(1);
    });
  });

  describe('VITE_TURNSTILE_SITE_KEY VAR', () => {
    beforeEach(() => vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '1x00000000000000000000AA'));

    it('widget render edilir; token gelene kadar "Giriş Yap" disabled ve bekleme metni görünür', () => {
      const renderMock = vi.fn<RenderFn>(() => 'widget-1');
      kur();
      expect(screen.getByTestId('turnstile-widget')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeDisabled();
      expect(screen.getByText('Güvenlik doğrulaması tamamlandığında düğme aktifleşir.')).toBeInTheDocument();
      simulateScriptLoad(renderMock, vi.fn<RemoveFn>());
      expect(renderMock).toHaveBeenCalledTimes(1);
      expect(renderMock.mock.calls[0][1]).toMatchObject({ sitekey: '1x00000000000000000000AA' });
      expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeDisabled();
    });

    it('token geldikten sonra düğme aktif; signInPlatform (values, token) ile çağrılır', async () => {
      mockedSignInPlatform.mockResolvedValue('u1');
      mockedFetchFlag.mockResolvedValue(true);
      const renderMock = vi.fn<RenderFn>(() => 'widget-1');
      const user = userEvent.setup();
      kur();
      await doldur(user);
      simulateScriptLoad(renderMock, vi.fn<RemoveFn>());
      renderMock.mock.calls[0][1].callback?.('cf-token-123');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeEnabled());
      await user.click(screen.getByRole('button', { name: 'Giriş Yap' }));
      await screen.findByText('platform paneli');
      expect(mockedSignInPlatform).toHaveBeenCalledWith(
        { email: 'op@platform.test', password: 'x'.repeat(10) },
        'cf-token-123',
      );
    });

    it('signInPlatform reddedilince captchaToken sıfırlanır, widget reset edilir, düğme yeniden disabled', async () => {
      mockedSignInPlatform.mockRejectedValue(
        Object.assign(new Error('gizli'), { __isAuthError: true, name: 'AuthApiError', status: 400, code: 'captcha_failed' }),
      );
      const renderMock = vi.fn<RenderFn>(() => 'widget-1');
      const resetMock = vi.fn<ResetFn>();
      const user = userEvent.setup();
      kur();
      await doldur(user);
      simulateScriptLoad(renderMock, vi.fn<RemoveFn>(), resetMock);
      renderMock.mock.calls[0][1].callback?.('cf-token-123');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeEnabled());
      await user.click(screen.getByRole('button', { name: 'Giriş Yap' }));
      await screen.findByText('Robot doğrulaması reddedildi. Tekrar dene.');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeDisabled());
      expect(resetMock).toHaveBeenCalledWith('widget-1');
    });

    // Bayraksız dal: signIn BAŞARILI → token sunucuda TÜKETİLDİ → reset şart.
    it('bayraksız hesapta da (signIn başarılı, bayrak false) widget reset edilir ve düğme disabled kalır', async () => {
      mockedSignInPlatform.mockResolvedValue('u1');
      mockedFetchFlag.mockResolvedValue(false);
      const renderMock = vi.fn<RenderFn>(() => 'widget-1');
      const resetMock = vi.fn<ResetFn>();
      const user = userEvent.setup();
      kur();
      await doldur(user);
      simulateScriptLoad(renderMock, vi.fn<RemoveFn>(), resetMock);
      renderMock.mock.calls[0][1].callback?.('cf-token-123');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeEnabled());
      await user.click(screen.getByRole('button', { name: 'Giriş Yap' }));
      await screen.findByText('Bu giriş yalnız platform ekibine açıktır.');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Giriş Yap' })).toBeDisabled());
      expect(resetMock).toHaveBeenCalledWith('widget-1');
    });
  });
});
```

- [ ] **Step 3: Başarısız testleri yaz — router kaynak bekçisi** [Ö5]

`apps/web/tests/routes/router-admin-login-guard.test.ts` (YENİ; `appshell-lazy-guard.test.ts` kalıbı):

```ts
// apps/web/tests/routes/router-admin-login-guard.test.ts — G44 Görev 4 (Ö5).
// router.tsx KAYNAK METİN olarak taranır (appshell-lazy-guard.test.ts
// kalıbı): /admin/login rotasının gerçekten bağlı, lazy ve RedirectIfAuth/
// RequireAuth DIŞINDA olduğunu kalıcı sabitler — sayfa testleri kendi
// MemoryRouter'larını kurduğundan rota bağlanmasa da yeşil kalırdı.
import { describe, it, expect } from 'vitest';

const ROUTER_SOURCE = import.meta.glob('../../src/routes/router.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const kaynak = Object.values(ROUTER_SOURCE)[0] ?? '';

describe('router-admin-login-guard (G44)', () => {
  it('router.tsx kaynağı bulunuyor', () => {
    expect(kaynak.length).toBeGreaterThan(500);
  });

  it('AdminLoginPage lazy tanımlı (./auth/admin-login)', () => {
    expect(/const AdminLoginPage = lazy\(\s*\(\)\s*=>\s*import\(\s*['"]\.\/auth\/admin-login['"]\s*\)\s*\)/.test(kaynak)).toBe(true);
  });

  it("'/admin/login' rotası suspended(<AdminLoginPage />) ile bağlı", () => {
    expect(kaynak.includes("path: '/admin/login', element: suspended(<AdminLoginPage />)")).toBe(true);
  });

  it("'/admin/login' satırı RedirectIfAuth bloğunun İÇİNDE DEĞİL (dosya sırası kanıtı)", () => {
    const redirectBasi = kaynak.indexOf('element: <RedirectIfAuth />');
    const requireAuthBasi = kaynak.indexOf('element: <RequireAuth />');
    const adminLogin = kaynak.indexOf("path: '/admin/login'");
    expect(redirectBasi).toBeGreaterThan(-1);
    expect(requireAuthBasi).toBeGreaterThan(-1);
    expect(adminLogin).toBeGreaterThan(-1);
    // RedirectIfAuth bloğu dosyada RequireAuth bloğundan ÖNCE biter;
    // /admin/login "oturum durumundan bağımsız" bloktadır: RedirectIfAuth'tan
    // SONRA, RequireAuth'tan ÖNCE.
    expect(adminLogin).toBeGreaterThan(redirectBasi);
    expect(adminLogin).toBeLessThan(requireAuthBasi);
  });
});
```

Not: `import.meta.glob` göreli yolu bu dosyanın konumuna göredir (`tests/routes/` → `../../src/routes/router.tsx`); `appshell-lazy-guard.test.ts` `tests/` kökünde olduğu için `../src/...` kullanır.

- [ ] **Step 4: Başarısız testi yaz — auth-h1 sözleşmesi** [K2]

`apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx`:
- `import { MfaZorunluEkrani } from '../../src/routes/mfa-zorunlu';` satırının ALTINA: `import AdminLoginPage from '../../src/routes/auth/admin-login';`
- Başlık yorumundaki sayaca cümle ekle: `// G44 (2026-09-02) — admin-login.tsx (platform kapısı — form dalı) EKLENDİ (15→16); 'reddedildi' dalının h1'i sayfanın kendi testinde (admin-login.test.tsx) sayılır.`
- `describe` bloğunun SONUNA (mfa-zorunlu testinden sonra):

```tsx
  // G44 (+1 → 16) — admin-login.tsx: AuthLayout kabuğu, form dalı.
  it('admin-login.tsx (platform kapısı — form dalı)', () => {
    mockedUseSession.mockReturnValue(session('anonymous'));
    renderRoute('/admin/login', <AdminLoginPage />);
    tekH1Bekle();
  });
```

(`renderRoute` `createQueryClient` + `AuthLayout` sarar; dosya `features/auth/api`'yi zaten automock'lar, `use-session` mock'lu.)

- [ ] **Step 5: Kırmızı**

Run: `npx vitest run tests/routes/admin-login.test.tsx tests/routes/admin-login-turnstile.test.tsx tests/routes/router-admin-login-guard.test.ts tests/routes/auth-h1-sozlesmesi.test.tsx`
Expected: FAIL — `../../src/routes/auth/admin-login` modülü yok; kaynak bekçisi 3 iddia düşer.

- [ ] **Step 6: Sayfayı yaz**

`apps/web/src/routes/auth/admin-login.tsx` (YENİ):

```tsx
// routes/auth/admin-login.tsx — G44: Platform Yönetimi ayrı girişi
// (spec docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md).
//
// Kapı modeli (K-G44-1): bu sayfa HER ZAMAN /admin (ya da /admin altı
// derin bağlantı) hedefine götürür; /login her zaman okul paneline. Aynı
// Supabase oturumu — "ayrı giriş" ayrı oturum DEĞİLDİR (spec §8).
//
// E1 — RedirectIfAuth ile SARILMAZ: o guard oturum açılır açılmaz
// yönlendirir; bayrak kontrolü bitmeden sayfa unmount olur ve K-G44-4
// mesajı hiç görünmezdi. Oturum kontrolü burada üç aşamalıdır:
//   'bekliyor'   → mount'ta oturum varsa hedefe (guard bayraksızı /'e atar)
//   'kontrol'    → signIn + bayrak sorgusu uçuşta; authenticated olsa da
//                  YÖNLENDİRME YOK
//   'reddedildi' → bayrak false/hata YA DA signIn hatası; mesaj gösteriliyor.
//                  signIn hatası da BURAYA döner (plan KK7/Ö1): signOut
//                  yutulmuş bir önceki denemeden oturum kalmış olabilir,
//                  'bekliyor'a dönülse mount dalı mesajı /admin'e
//                  Navigate ile yutardı.
// E2 — fail-closed: bayrak OKUNAMAZSA da oturum kapatılır.
// KK7 — signOut hatası yutulur; sunucu kapıları (DEFINER RPC + STRICT aal2 +
// EF) asıl savunmadır (§10.5) — kullanıcı /admin'e giderse
// RequirePlatformAdmin zaten /'e atar.
// KK5 — TurnstileWidget STATİK import: bu sayfa zaten lazy chunk'ta
// (router.tsx), login.tsx'in eager-bütçe gerekçesi burada yok. Env-gate
// AYNEN: VITE_TURNSTILE_SITE_KEY yoksa widget hiç render edilmez.
// KK12 — "yükleniyor" kart İÇİ yerel iskelet (reset-password.tsx:44-52
// birebiri); FullPageLoading (min-h-dvh tam sayfa) kart içine GÖMÜLMEZ.
// KK1 — dosya routes/auth/ altındadır: h1-parite-guard bu öneki istisna
// sayar (auth ekranları PageContainer taşımaz, kendi <h1>'ini yazar).
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { loginSchema, type LoginInput } from '@shared/auth';
import { FormField } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { signInPlatform, signOut } from '../../features/auth/api';
import { AUTH_METIN, mapAuthError } from '../../features/auth/messages';
import { FormHata } from '../../features/auth/components/form-hata';
import { SifreAlani } from '../../features/auth/components/sifre-alani';
import { TurnstileWidget, type TurnstileWidgetHandle } from '../../features/auth/components/turnstile-widget';
import { useSession } from '../../hooks/use-session';
import { fetchIsPlatformAdmin, platformAdminSelfKey } from '../../hooks/use-platform-admin-self';
import { ROTA_METIN } from '../route-messages';
import { adminGirisHedefi } from '../yonlendirme';

type Asama = 'bekliyor' | 'kontrol' | 'reddedildi';
type Hata = { mesaj: string; okulLinki: boolean } | null;

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { status } = useSession();
  const { adminGiris, login: loginMetin } = AUTH_METIN;
  // E4/KK11 — hem giriş sonrası hem zaten-oturumlu mount dalı AYNI hedef
  // sözleşmesini kullanır (routes/yonlendirme.ts adminGirisHedefi).
  const hedef = adminGirisHedefi((location.state as { from?: string } | null)?.from);

  const [asama, setAsama] = useState<Asama>('bekliyor');
  const [hata, setHata] = useState<Hata>(null);
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // Turnstile üç durumu — login.tsx / register.tsx ile AYNI ayrım
  // ("widget yüklendi ama reddetti" ≠ "script hiç yüklenemedi").
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaHata, setCaptchaHata] = useState(false);
  const [captchaYuklenemedi, setCaptchaYuklenemedi] = useState(false);
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const captchaRequired = Boolean(turnstileSiteKey);
  const canSubmit = !captchaRequired || captchaToken !== null;

  // Turnstile token'ları TEK KULLANIMLIK: signIn reddetse de (token
  // tüketildi) bayraksız dalda başarılı olsa da (token tüketildi) reset.
  const captchaSifirla = () => {
    if (!captchaRequired) return;
    setCaptchaToken(null);
    turnstileRef.current?.reset();
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setHata(null);
    setAsama('kontrol');

    let userId: string;
    try {
      userId = captchaToken ? await signInPlatform(values, captchaToken) : await signInPlatform(values);
    } catch (error) {
      setAsama('reddedildi');
      setHata({ mesaj: mapAuthError(error), okulLinki: false });
      captchaSifirla();
      return;
    }

    // Bayrak kapısı (spec §5). null = okunamadı (E2 fail-closed).
    let bayrak: boolean | null;
    try {
      bayrak = await fetchIsPlatformAdmin(userId);
    } catch {
      bayrak = null;
    }

    if (bayrak === true) {
      // RequirePlatformAdmin aynı anahtarı okur — panele geçişte ikinci
      // istek atılmaz (E6; lib/query.ts staleTime 30sn).
      queryClient.setQueryData(platformAdminSelfKey(userId), true);
      navigate(hedef, { replace: true });
      return;
    }

    try {
      await signOut();
    } catch {
      /* KK7 — sunucu kapıları asıl savunma; mesaj yine gösterilir */
    }
    captchaSifirla();
    setHata(
      bayrak === false
        ? { mesaj: adminGiris.yetkisiz, okulLinki: true }
        : { mesaj: adminGiris.dogrulanamadi, okulLinki: false },
    );
    setAsama('reddedildi');
  });

  if (status === 'loading') {
    return (
      <div role="status" aria-label={ROTA_METIN.yukleniyor} className="flex flex-col gap-3">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    );
  }
  // Yalnız 'bekliyor' aşamasında: kullanıcı zaten oturumluysa hedefe.
  // 'kontrol'/'reddedildi' aşamalarında bu dal ÇALIŞMAZ (E1 + Ö1).
  if (status === 'authenticated' && asama === 'bekliyor') return <Navigate to={hedef} replace />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start gap-3">
        {/* Kimlik pili — AdminShell topbar'daki pilin sınıf birebiri (§9.4:
            kimlik = accent, semantic tone DEĞİL). */}
        <span className="rounded-full bg-accent-purple-bg px-3 py-1 text-caption font-semibold text-accent-purple">
          {adminGiris.pil}
        </span>
        <div>
          <h1 className="text-title font-semibold text-natural-text">{adminGiris.baslik}</h1>
          <p className="mt-1 text-body text-natural-text-secondary">{adminGiris.aciklama}</p>
        </div>
      </div>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-5">
        <FormField control={form.control} name="email" label={adminGiris.epostaEtiket} required>
          {(field, meta) => (
            <Input
              {...field}
              id={meta.id}
              type="email"
              autoComplete="username"
              autoFocus
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>
        <FormField control={form.control} name="password" label={adminGiris.sifreEtiket} required>
          {(field, meta) => (
            <SifreAlani
              {...field}
              id={meta.id}
              autoComplete="current-password"
              enterKeyHint="go"
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        {turnstileSiteKey ? (
          <div className="flex flex-col gap-1.5">
            <TurnstileWidget
              ref={turnstileRef}
              siteKey={turnstileSiteKey}
              onVerify={(token) => {
                setCaptchaToken(token);
                setCaptchaHata(false);
                setCaptchaYuklenemedi(false);
              }}
              onExpire={() => {
                setCaptchaToken(null);
                setCaptchaHata(true);
              }}
              onError={() => {
                setCaptchaToken(null);
                setCaptchaHata(true);
              }}
              onLoadError={() => {
                setCaptchaToken(null);
                setCaptchaYuklenemedi(true);
              }}
            />
            {captchaYuklenemedi ? (
              <p role="alert" className="text-caption text-semantic-danger">{loginMetin.dogrulamaYuklenemedi}</p>
            ) : captchaHata ? (
              <p role="alert" className="text-caption text-semantic-danger">{loginMetin.dogrulamaBasarisiz}</p>
            ) : !captchaToken ? (
              <p aria-live="polite" className="text-caption text-natural-text-muted">{loginMetin.dogrulamaBekleniyor}</p>
            ) : null}
          </div>
        ) : null}

        <FormHata mesaj={hata?.mesaj ?? null} />
        {hata?.okulLinki ? (
          <p className="text-body text-natural-text-secondary">
            <Link to="/login" className="text-natural-accent underline-offset-4 hover:underline">
              {adminGiris.yetkisizOkulLink}
            </Link>
          </p>
        ) : null}

        <Button type="submit" loading={asama === 'kontrol'} disabled={!canSubmit} className="w-full">
          {adminGiris.submit}
        </Button>
      </form>

      <div className="flex flex-col gap-2 text-body">
        <Link to="/login" className="text-natural-accent underline-offset-4 hover:underline">
          {adminGiris.okulGirisi}
        </Link>
        <Link to="/forgot-password" className="text-natural-accent underline-offset-4 hover:underline">
          {adminGiris.sifreLink}
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Rotayı bağla**

`apps/web/src/routes/router.tsx` — `const NoOrganizationPage = lazy(() => import('./no-organization'));` satırının HEMEN ÜSTÜNE:

```ts
// G44 — Platform Yönetimi ayrı girişi (spec E7): kendi lazy chunk'ı;
// AuthLayout eager kabuk. Rota aşağıda "oturum durumundan bağımsız"
// AuthLayout bloğundadır (RedirectIfAuth/RequireAuth DIŞI — E1); kaynak
// bekçisi tests/routes/router-admin-login-guard.test.ts.
const AdminLoginPage = lazy(() => import('./auth/admin-login'));
```

Aynı dosyada "Oturum durumundan bağımsız erişilebilir auth sayfaları" yorumlu `AuthLayout` bloğuna (`/reset-password`, `/verify-email`, `/invite/:token` children'ının SONUNA) — kaynak bekçisi bu satırı BİREBİR arar:

```tsx
      // G44 (KK2) — /admin/login: RedirectIfAuth ile SARILMAZ (oturum
      // açılır açılmaz yönlendirirdi, bayrak kontrolü ekrandan uçardı —
      // spec E1); RequireAuth ile de sarılmaz (giriş sayfası). Sayfa
      // oturum kontrolünü kendi yapar (routes/auth/admin-login.tsx).
      { path: '/admin/login', element: suspended(<AdminLoginPage />) },
```

Bloğun başlık yorumuna bir satır ekle: `// G44: /admin/login (platform kapısı — kendi oturum kontrolü).`

- [ ] **Step 8: Yeşil + bekçiler**

Run: `npx vitest run tests/routes/admin-login.test.tsx tests/routes/admin-login-turnstile.test.tsx tests/routes/router-admin-login-guard.test.ts tests/routes/auth-h1-sozlesmesi.test.tsx tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/appshell-lazy-guard.test.ts`
Expected: PASS (admin-login 14/14 · turnstile 5/5 · router bekçisi 4/4 · auth-h1 16/16 · üç bekçi).

Not: `getByRole('status', { name: 'Yükleniyor' })` `ROTA_METIN.yukleniyor` aria-label'ıdır (`routes/route-messages.ts:31`). `screen.getByText('Platform Yönetimi')` pil metnini bulur — h1 metni `'Platform Yönetimi Girişi'` farklı olduğu için tek eşleşme.

- [ ] **Step 9: Lint + build + commit**

```bash
cd e:/Proje/Kayıt/apps/web && npm run lint && npm run build
cd e:/Proje/Kayıt && git add apps/web/src/routes/auth/admin-login.tsx apps/web/src/routes/router.tsx apps/web/tests/routes/admin-login.test.tsx apps/web/tests/routes/admin-login-turnstile.test.tsx apps/web/tests/routes/router-admin-login-guard.test.ts apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx
git commit -m "feat(auth): G44 Görev 4 — /admin/login Platform Yönetimi giriş sayfası

AuthLayout kabuğu, lazy chunk, RedirectIfAuth dışı üç aşamalı oturum
kontrolü (yarış korunması), giriş sonrası fail-closed bayrak kapısı:
true → önbellek + hedef; false/hata → signOut + form içi dürüst mesaj.
Kart içi iskelet (KK12), Turnstile env-gate /login ile aynı (iki-dünya
testi), router kaynak bekçisi, auth-h1 sözleşmesi 15→16.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: `/login` bağlantısı + K-G42-3 otomatik yönlendirme sökümü

**Files:**
- Modify: `apps/web/src/routes/auth/login.tsx` (import ~:29; onSubmit ~:102-107; güven şeridi ~:326)
- Modify: `apps/web/src/routes/guards.tsx` (`RequireOrg` ~:110-114 ve ~:166-169; `useGirisAdminYonlendirme` import satırı; bayat yorum `:154-155`)
- Modify: `apps/web/src/hooks/use-session.tsx` (~:33-38)
- Modify: `apps/web/tests/routes/guards.test.tsx` (bayat yorum `:336`) [K1]
- Delete: `apps/web/src/features/auth/use-giris-admin-yonlendirme.ts`
- Delete: `apps/web/tests/routes/require-org-admin-yonlendirme.test.tsx`
- Test: `apps/web/tests/routes/login.test.tsx` (dış `describe('LoginPage')` bloğunun içine, dosyanın en son `});` satırından hemen önce — 2 yeni test) [K7c]
- Test: `apps/web/tests/hooks/use-session-signout.test.tsx` (~:52-63, daraltma)

**Interfaces:**
- Consumes: `AUTH_METIN.login.platformGirisi` (Görev 2).
- Produces: `/login`'de `href="/admin/login"` bağlantısı; `sessionStorage` `anaokulu.giris-admin-yonlendirme` anahtarı ARTIK HİÇ yazılmaz/okunmaz.

- [ ] **Step 1: Başarısız testleri yaz**

`apps/web/tests/routes/login.test.tsx` — dış `describe('LoginPage', …)` bloğunun İÇİNE, dosyanın EN SON `});` satırından (`:359` civarı) hemen ÖNCE:

```tsx
  // G44 (K-G44-3, KK14) — güven şeridinin altında sessiz platform bağlantısı.
  it('güven şeridinin altında "Platform Yönetimi girişi" bağlantısı /admin/login\'e gider (G44)', () => {
    renderLogin();
    expect(screen.getByRole('link', { name: 'Platform Yönetimi girişi' })).toHaveAttribute('href', '/admin/login');
  });

  // G44 (K-G44-1) — K-G42-3 sökümü: giriş başarısı artık admin işareti
  // BIRAKMAZ; /login her zaman okul paneline götürür.
  it('başarılı girişte admin yönlendirme işareti BIRAKILMAZ (K-G42-3 geri alındı, G44)', async () => {
    const user = userEvent.setup();
    mockedSignIn.mockResolvedValue(undefined);
    renderLogin();
    await doldurVeGonder(user);
    await waitFor(() => expect(screen.getByText('panel')).toBeInTheDocument());
    expect(sessionStorage.getItem('anaokulu.giris-admin-yonlendirme')).toBeNull();
  });
```

`apps/web/tests/hooks/use-session-signout.test.tsx` — `'SIGNED_OUT olayında tek-seferlik giriş işaretleri de sessionStorage\'dan silinir'` testini şu hâle getir (admin işareti satırları KALKAR, rol-kontrol işareti KALIR):

```tsx
  it('SIGNED_OUT olayında tek-seferlik giriş rol-kontrol işareti de sessionStorage\'dan silinir', async () => {
    const queryClient = new QueryClient();
    sessionStorage.setItem('anaokulu.giris-rol-kontrol', 'owner');
    kur(queryClient);
    await waitFor(() => expect(authCallbacks.length).toBeGreaterThan(0));
    authCallbacks.forEach((cb) => cb('SIGNED_OUT', null));
    await waitFor(() => {
      expect(sessionStorage.getItem('anaokulu.giris-rol-kontrol')).toBeNull();
    });
  });
```

Testin üstündeki yorumda "işaretler" → "işaret" ve `// G44 — admin işareti söküldü (K-G42-3 geri alındı).` satırı.

- [ ] **Step 2: Kırmızı**

Run: `npx vitest run tests/routes/login.test.tsx`
Expected: FAIL — bağlantı testi (link yok); işaret testi (sessionStorage'da `'1'` var).

- [ ] **Step 3: login.tsx**

(a) `import { isaretleAdminYonlendirme } from '../../features/auth/use-giris-admin-yonlendirme';` satırını SİL.

(b) `onSubmit` içindeki şu bloğu SİL (`from` değişkeni `navigate(from ?? '/')` için KULLANILMAYA DEVAM EDER — silme):

```ts
      // G42 Task 6 (K-G42-3) — deep-link YOKSA (derin bağlantı önceliklidir)
      // tek-seferlik işaret bırakılır; RequireOrg bunu tüketip platform_admin
      // bayrağı doğruysa /admin'e döner (bkz. use-giris-admin-yonlendirme.ts).
      if (!from) isaretleAdminYonlendirme();
```

Yerine tek yorum satırı:

```ts
      // G44 (K-G44-1) — K-G42-3'ün admin işareti SÖKÜLDÜ: /login her zaman
      // okul paneline götürür; platform kapısı /admin/login (kapı hedefi belirler).
```

(c) Güven şeridi `<p className="text-center text-caption text-natural-text-muted">{AUTH_METIN.login.guvenSeridi}</p>` satırının HEMEN ALTINA [KK14]:

```tsx
          {/* G44 (K-G44-3, KK14) — sessiz platform bağlantısı: caption, muted,
              KALICI alt çizgi (MarkaPaneli'nin sessiz bağlantı emsali).
              Okul kullanıcısının dikkatini çekmez; operatör bulur. Sunucu
              kapıları değişmedi (§10.5). */}
          <p className="text-center text-caption text-natural-text-muted">
            <Link to="/admin/login" className="underline underline-offset-4">
              {AUTH_METIN.login.platformGirisi}
            </Link>
          </p>
```

- [ ] **Step 4: guards.tsx — RequireOrg işaret dalı**

(a) `useGirisAdminYonlendirme` import satırını SİL (`grep -n "use-giris-admin-yonlendirme" src/routes/guards.tsx`).

(b) `RequireOrg` içindeki şu bloğu SİL:

```ts
  // G42 Task 6 (K-G42-3) — platform_admin bayraklı hesap girişte /admin'e
  // otomatik açılır. Hook KOŞULSUZ çağrılır (React kuralı); işaret yoksa
  // (normal navigasyon) kendi içindeki usePlatformAdminSelf(null) ile SIFIR
  // ek istek atar (bkz. use-giris-admin-yonlendirme.ts).
  const adminYonlendir = useGirisAdminYonlendirme(userId ?? null);
```

(c) `RequireOrg` sonundaki şu bloğu SİL:

```ts
  // G42 Task 6 (K-G42-3) — üyelikli platform_admin: girişte bırakılan
  // tek-seferlik işaret + bayrak TRUE ise /admin'e döner (render'ı BLOKLAMAZ:
  // isPending beklenmez, bkz. use-giris-admin-yonlendirme.ts).
  if (adminYonlendir) return <Navigate to="/admin" replace />;
```

Yerine tek yorum:

```ts
  // G44 (K-G44-1) — K-G42-3'ün üyelikli-admin işaret dalı SÖKÜLDÜ; üyelikli
  // bayraklı hesap /login'den OKUL paneline girer. Yukarıdaki üyeliksiz-
  // bayraklı → /admin dalı (bosMu) AYNEN durur: destek oturumu bittiğinde
  // operatörü panele geri taşıyan yol (spec E3, KK8).
```

(d) [K1] `guards.tsx:154-155` (`suspendedQuery.fetchStatus === 'fetching'` kararının gerekçe bloğu; `bosMu` dalında DEĞİL) şu cümleyi:

```
    // deterministik: `useGirisAdminYonlendirme` platformAdminSelf önbelleğini
    // ÖNCEDEN doldurduğundan `adminPending` penceresi de araya girmiyor).
```

→

```
    // deterministik: G44 öncesinde `useGirisAdminYonlendirme` platformAdminSelf
    // önbelleğini ÖNCEDEN dolduruyordu; G44 sonrası o hook yok, ama
    // `adminPending` penceresi yine güvenilmez — düzeltme AYNEN geçerli).
```

`RequireOrg` başlık yorumunda (`:78-97`) `useGirisAdminYonlendirme` atfı YOKTUR — dokunulmaz (kontrol edildi).

(e) [K1] `apps/web/tests/routes/guards.test.tsx:336` yorum cümlesi `olduğundan (\`useGirisAdminYonlendirme\`) \`adminPending\` penceresi` → `olduğundan (G44 öncesi \`useGirisAdminYonlendirme\`, artık yok) \`adminPending\` penceresi`.

- [ ] **Step 5: use-session.tsx**

`SIGNED_OUT` bloğunda:

```ts
        try {
          sessionStorage.removeItem('anaokulu.giris-admin-yonlendirme');
          sessionStorage.removeItem('anaokulu.giris-rol-kontrol');
        } catch { /* depo erişilemezse sessizce geç */ }
```

→

```ts
        // G44 — 'anaokulu.giris-admin-yonlendirme' anahtarı söküldü (K-G42-3
        // geri alındı); yalnız rol-kontrol işareti kaldı.
        try {
          sessionStorage.removeItem('anaokulu.giris-rol-kontrol');
        } catch { /* depo erişilemezse sessizce geç */ }
```

Üstteki "tek-seferlik giriş işaretleri de düşer" yorumunda "işaretler" → "işaret" (tekil) düzelt.

- [ ] **Step 6: Dosyaları sil + kalıntı taraması**

```bash
cd e:/Proje/Kayıt && git rm apps/web/src/features/auth/use-giris-admin-yonlendirme.ts apps/web/tests/routes/require-org-admin-yonlendirme.test.tsx
grep -rn "use-giris-admin-yonlendirme\|isaretleAdminYonlendirme\|useGirisAdminYonlendirme\|giris-admin-yonlendirme" apps/web/src apps/web/tests
```

Beklenen eşleşmeler YALNIZ şunlar (hepsi yorum): `src/routes/guards.tsx` (Adım 4(c)/(d) yorumları), `src/hooks/use-session.tsx` (Adım 5 yorumu), `tests/routes/guards.test.tsx:336` (Adım 4(e) yorumu), `tests/hooks/use-session-signout.test.tsx` (Adım 1 yorumu), `tests/routes/login.test.tsx` (Adım 1 test adı/assert'i — `sessionStorage.getItem('anaokulu.giris-admin-yonlendirme')` null iddiası BİLİNÇLİ). Import/çağrı SIFIR. `docs/` altındaki tarihsel atıflar (G42 raporu, plan) DOKUNULMAZ (Görev 8 yalnız K-G42-3 satırına not düşer).

- [ ] **Step 7: Yeşil + build + bütçe** [Ö2, K8]

```bash
cd e:/Proje/Kayıt/apps/web && npx vitest run tests/routes/login.test.tsx tests/routes/login-turnstile.test.tsx tests/routes/admin-login.test.tsx tests/hooks/use-session-signout.test.tsx tests/routes/guards.test.tsx tests/appshell-lazy-guard.test.ts && npm run lint && npm run build && npm run check:bundle
```

Expected: PASS; build temiz; entry ≤ 260 KB (240.86 ± birkaç yüz bayt — login.tsx'e 1 Link eklendi, 1 modül düştü). Bütçe ölçümü build'den SONRA olduğu için bu görevin değişikliğini içerir.

- [ ] **Step 8: Commit**

```bash
cd e:/Proje/Kayıt && git add apps/web/src/routes/auth/login.tsx apps/web/src/routes/guards.tsx apps/web/src/hooks/use-session.tsx apps/web/tests/routes/login.test.tsx apps/web/tests/hooks/use-session-signout.test.tsx apps/web/tests/routes/guards.test.tsx
git commit -m "feat(auth): G44 Görev 5 — /login'de platform bağlantısı + K-G42-3 otomatik /admin yönlendirmesi söküldü

Kapı hedefi belirler (K-G44-1): giriş işareti, RequireOrg işaret dalı ve
çıkış temizliği söküldü; use-giris-admin-yonlendirme.ts + testi silindi
(kullanıcı onayı K-G44-6). Üyeliksiz-bayraklı → /admin dalı aynen (E3).
Güven şeridi altına sessiz 'Platform Yönetimi girişi' bağlantısı (K-G44-3).

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

(`git rm` ile silinen iki dosya zaten indekste; commit onları da kapsar.)

---

### Task 6: `RequireAuth` — `/admin` altı hedefte `/admin/login`

**Files:**
- Modify: `apps/web/src/routes/guards.tsx` (`RequireAuth` ~:56-64; `yonlendirme` import satırı)
- Test: `apps/web/tests/routes/guards.test.tsx` (`:4` react-router import satırı; `renderTree` ~:155-176; `'rota korumaları'` describe'ına 3 test)

**Interfaces:**
- Consumes: `adminYoluMu` (Görev 1).
- Produces: oturumsuz `/admin*` isteği → `<Navigate to="/admin/login" state={{ from }} />`; diğerleri `/login` (değişmez).

- [ ] **Step 1: Başarısız testleri yaz**

`apps/web/tests/routes/guards.test.tsx:4` import satırını GENİŞLET (ikinci import satırı AÇMA) [K7b]:

```ts
import { createMemoryRouter, RouterProvider, Outlet, useLocation } from 'react-router';
```

`const mockedSession = vi.mocked(useSession);` satırının ÜSTÜNE yardımcı bileşen:

```tsx
// G44 — RequireAuth'un bıraktığı state.from'u okuyan yer tutucu.
function FromGoster() {
  const location = useLocation();
  return <span data-testid="from">{(location.state as { from?: string } | null)?.from ?? ''}</span>;
}
```

`renderTree`'nin rota dizisini şu hâle getir (guarded çocuklara `/admin/korunan` eklenir, `/admin/login` yer tutucu eklenir):

```tsx
  const router = createMemoryRouter(
    [
      {
        element: guarded,
        children: [
          { path: '/korunan', element: <p>korunan içerik</p> },
          // G44 — RequireAuth'un /admin altı hedef ayrımı için.
          { path: '/admin/korunan', element: <p>korunan admin içerik</p> },
        ],
      },
      { path: '/login', element: <p>login sayfası</p> },
      { path: '/admin/login', element: <p>platform login sayfası</p> },
      { path: '/', element: <p>panel</p> },
      { path: '/no-organization', element: <p>okul yok</p> },
      { path: '/organization-suspended', element: <p>okul askida</p> },
      { path: '/admin', element: <p>platform admin paneli</p> },
      { path: '/korunan-disi', element: <Outlet /> },
    ],
    { initialEntries: [initialPath] },
  );
```

`'rota korumaları'` describe'ında `'RequireAuth: oturumlu içerik render eder'` testinden SONRA:

```tsx
  // G44 (spec E4) — kapı modeli derin bağlantıda: /admin altı hedef
  // platform kapısına, from korunur.
  it('RequireAuth: anonim /admin altı hedefte /admin/login\'e yönlendirir (G44 E4)', () => {
    mockedSession.mockReturnValue(session('anonymous'));
    renderTree('auth', '/admin/korunan?sekme=x');
    expect(screen.getByText('platform login sayfası')).toBeInTheDocument();
  });

  it('RequireAuth: anonim okul hedefinde /login\'e yönlendirir (değişmedi)', () => {
    mockedSession.mockReturnValue(session('anonymous'));
    renderTree('auth', '/korunan');
    expect(screen.getByText('login sayfası')).toBeInTheDocument();
  });

  it('RequireAuth: /admin/login yönlendirmesi state.from taşır (G44 E4)', () => {
    mockedSession.mockReturnValue(session('anonymous'));
    const router = createMemoryRouter(
      [
        { element: <RequireAuth />, children: [{ path: '/admin/audit', element: <p>x</p> }] },
        { path: '/admin/login', element: <FromGoster /> },
      ],
      { initialEntries: ['/admin/audit?durum=hata#ust'] },
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('from')).toHaveTextContent('/admin/audit?durum=hata#ust');
  });
```

- [ ] **Step 2: Kırmızı**

Run: `npx vitest run tests/routes/guards.test.tsx -t "G44"`
Expected: 2 FAIL (`/admin/korunan` → `login sayfası` render olur; `FromGoster` `/admin/login`e ulaşmaz); "değişmedi" testi geçer.

- [ ] **Step 3: RequireAuth**

`apps/web/src/routes/guards.tsx` — `yonlendirme` import satırını genişlet: `import { guvenliFrom, tamYol, adminYoluMu } from './yonlendirme';` (mevcut adlar korunur, `adminYoluMu` eklenir).

`RequireAuth`:

```tsx
export function RequireAuth() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <FullPageLoading />;
  if (status === 'anonymous') {
    // G44 (spec E4, K-G44-1) — kapı hedefi belirler: /admin altı hedefler
    // platform kapısına (/admin/login), gerisi okul kapısına (/login).
    // `from` her iki kapıda da taşınır; /admin/login yalnız /admin altı
    // from'u kabul eder (routes/yonlendirme.ts adminGirisHedefi).
    const kapi = adminYoluMu(location.pathname) ? '/admin/login' : '/login';
    return <Navigate to={kapi} replace state={{ from: tamYol(location) }} />;
  }
  return <Outlet />;
}
```

- [ ] **Step 4: Yeşil**

Run: `npx vitest run tests/routes/guards.test.tsx`
Expected: PASS (tüm dosya; mevcut `RequireAuth: anonim /login yönlendirir` testi aynen geçer).

- [ ] **Step 5: Lint + build + commit**

```bash
cd e:/Proje/Kayıt/apps/web && npm run lint && npm run build
cd e:/Proje/Kayıt && git add apps/web/src/routes/guards.tsx apps/web/tests/routes/guards.test.tsx
git commit -m "feat(auth): G44 Görev 6 — RequireAuth /admin altı hedefte /admin/login'e yönlendirir

Kapı modeli derin bağlantıda da tutar (spec E4); state.from aynen taşınır.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Platform-admin çıkışları `/admin/login`'e (AdminShell + gömülü MFA kurulum ekranı)

**Files:**
- Modify: `apps/web/src/components/layout/admin-shell.tsx` (`cikisYap` ~:222)
- Modify: `apps/web/src/routes/mfa-zorunlu.tsx` (`cikis` ~:47-57) [B2]
- Test: `apps/web/tests/components/admin-shell.test.tsx` (`renderShell` rota ~:111; çıkış testi `:213-218` adı + metin)
- Test: `apps/web/tests/routes/mfa-zorunlu-cikis.test.tsx` (YENİ) [B2]

**Interfaces:**
- Produces: AdminShell "Çıkış yap" → `navigate('/admin/login', { replace: true })`; `MfaZorunluEkrani` "Çıkış Yap" → `navigate('/admin/login', { replace: true })`.

- [ ] **Step 1: Testleri güncelle/yaz (kırmızı)**

(a) `apps/web/tests/components/admin-shell.test.tsx`: `renderShell` içinde `{ path: '/login', element: <div>Giriş sayfası</div> }` → `{ path: '/admin/login', element: <div>Platform giriş sayfası</div> }`. `:213` `it('çıkış: signOut çağrılır ve /login sayfasına gider', …)` → `it('çıkış: signOut çağrılır ve /admin/login sayfasına gider (G44 E5)', …)` [K4]; `:218` `findByText('Giriş sayfası')` → `findByText('Platform giriş sayfası')`. Testin üstüne yorum: `// G44 (spec E5) — kabuk-bazlı çıkış: platform kapısına döner.`

(b) `apps/web/tests/routes/mfa-zorunlu-cikis.test.tsx` (YENİ; `auth-h1-sozlesmesi.test.tsx:298-311`'in bespoke MemoryRouter kalıbı + `listFactors` hiç çözülmeyen promise):

```tsx
// apps/web/tests/routes/mfa-zorunlu-cikis.test.tsx — G44 Görev 7 (B2).
// RequirePlatformAdmin'in gömülü kurulum ekranı platform-admin'e ÖZELDİR
// (tek tüketici guards.tsx RequirePlatformAdmin 'kurulum' dalı); çıkışı
// okul kapısına değil platform kapısına döner (spec E5, KK13). Gömülü
// KurulumSihirbazi'nin iç akışı bu dosyanın konusu DEĞİL — `listFactors`
// hiç çözülmeyen promise'e sabitlenir (auth-h1-sozlesmesi.test.tsx kalıbı).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../../src/lib/query';

vi.mock('../../src/features/auth/api');
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(),
    auth: {
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn(),
        listFactors: vi.fn(),
        enroll: vi.fn(),
        unenroll: vi.fn(),
        challengeAndVerify: vi.fn(),
      },
    },
  },
}));

import { signOut } from '../../src/features/auth/api';
import { supabase } from '../../src/lib/supabase';
import { MfaZorunluEkrani } from '../../src/routes/mfa-zorunlu';

const mockedSignOut = vi.mocked(signOut);
const mockedListFactors = vi.mocked(supabase.auth.mfa.listFactors);

function kur() {
  const router = createMemoryRouter(
    [
      { path: '/admin', element: <MfaZorunluEkrani onKurulumTamam={() => {}} /> },
      { path: '/admin/login', element: <p>platform giriş sayfası</p> },
      { path: '/login', element: <p>okul giriş sayfası</p> },
    ],
    { initialEntries: ['/admin'] },
  );
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('MfaZorunluEkrani çıkışı (G44 E5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedListFactors.mockReturnValue(new Promise(() => {}));
  });

  it('"Çıkış Yap": signOut çağrılır ve /admin/login\'e gider (okul kapısına DEĞİL)', async () => {
    mockedSignOut.mockResolvedValue(undefined);
    const user = userEvent.setup();
    kur();
    await user.click(screen.getByRole('button', { name: 'Çıkış Yap' }));
    expect(await screen.findByText('platform giriş sayfası')).toBeInTheDocument();
    expect(mockedSignOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('okul giriş sayfası')).not.toBeInTheDocument();
  });
});
```

Run: `npx vitest run tests/components/admin-shell.test.tsx tests/routes/mfa-zorunlu-cikis.test.tsx`
Expected: admin-shell çıkış testi FAIL (`/login`e gidiyor, rota yok); mfa-zorunlu testi FAIL (`okul giriş sayfası` render olur).

Not: `MfaZorunluEkrani` düğme metni `AUTH_METIN.mfaZorunlu.cikis = 'Çıkış Yap'` (`messages.ts:278`). Ekran gömülü `KurulumSihirbazi`'nin `enroll` vb. zincirini mount'ta tetikleyebilir — `listFactors` çözülmediğinden sihirbaz 'hazirlaniyor' iskeletinde kalır; `Çıkış Yap` düğmesi ekranın kendi Card'ında, sihirbazdan bağımsızdır (`mfa-zorunlu.tsx:59+`). Düğme sihirbazın içindeyse `getByRole` yine bulur.

- [ ] **Step 2: admin-shell.tsx**

`cikisYap` içinde `navigate('/login', { replace: true });` →

```ts
      // G44 (spec E5) — kabuk-bazlı çıkış: operatör çıktığı kapıya döner.
      navigate('/admin/login', { replace: true });
```

- [ ] **Step 3: mfa-zorunlu.tsx** [B2]

`cikis` içinde `navigate('/login', { replace: true });` →

```ts
      // G44 (spec E5, KK13) — bu ekran platform-admin'e ÖZEL (tek tüketici
      // RequirePlatformAdmin 'kurulum' dalı): çıkış platform kapısına döner.
      navigate('/admin/login', { replace: true });
```

- [ ] **Step 4: Yeşil**

Run: `npx vitest run tests/components/admin-shell.test.tsx tests/routes/mfa-zorunlu-cikis.test.tsx tests/routes/guards.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx`
Expected: PASS (guards/auth-h1 mfa-zorunlu'yu mount eden testler etkilenmez — çıkışa basmazlar).

- [ ] **Step 5: Lint + build + commit**

```bash
cd e:/Proje/Kayıt/apps/web && npm run lint && npm run build
cd e:/Proje/Kayıt && git add apps/web/src/components/layout/admin-shell.tsx apps/web/src/routes/mfa-zorunlu.tsx apps/web/tests/components/admin-shell.test.tsx apps/web/tests/routes/mfa-zorunlu-cikis.test.tsx
git commit -m "fix(admin): G44 Görev 7 — platform-admin çıkışları /admin/login'e döner

AdminShell ve gömülü MFA kurulum ekranı (RequirePlatformAdmin) çıkışta
platform kapısına döner (spec E5); okul kabuğu ve paylaşımlı
/auth/dogrulama /login'e dönmeye devam eder (KK13).

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Doküman + spec deltaları + tam süit

**Files:**
- Modify: `teknik-mimari.md` (§5.3 "Girişte otomatik yönlendirme (K-G42-3…)" paragrafı ~:722-726; §11.1 tablo satır 1 sonrası ~:4913; §19 tablo sonu ~:6127)
- Modify: `docs/audit/42-giris-denetimi.md` (§9.4 madde 3 ~:256-257; §9.5 "Karar kayıtları özeti" K-G42-3 satırı ~:273-274) [K10]
- Modify: `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` (7 delta) [Ö3]
- Test: tam süit + lint + build + bundle.

- [ ] **Step 1: teknik-mimari.md §5.3**

Şu paragrafı (`:722-726`, birebir):

```
**Girişte otomatik yönlendirme (K-G42-3, G42 Task 6):** bayraklı (`is_platform_admin`)
hesap girişte `/admin`'e otomatik açılır — tek-seferlik `sessionStorage` işareti (login
başarısında bırakılır, sonraki okumada tüketilir); derin bağlantı (deep-link) ÖNCELİKLİDİR
— varsa işaret hiç bırakılmaz.
```

şununla DEĞİŞTİR:

```
**Platform Yönetimi ayrı girişi (G44, K-G44-1..6 — 2026-09-02; K-G42-3'ü GERİ ALDI):**
kapı hedefi belirler — `/login` her zaman okul paneline, `/admin/login` her zaman platform
paneline götürür. `/admin/login` (`routes/auth/admin-login.tsx`, lazy, `AuthLayout` kabuğu)
`RedirectIfAuth`/`RequireAuth` DIŞINDADIR ve oturum kontrolünü üç aşamalı kendi yapar
(bekliyor/kontrol/reddedildi — `RedirectIfAuth` bayrak kontrolü bitmeden yönlendirirdi;
signIn hatası da `reddedildi`ye döner, aksi hâlde yutulmuş bir signOut sonrası ikinci
denemenin mesajı kaybolurdu). Giriş sonrası `profiles.is_platform_admin`
`fetchIsPlatformAdmin` tek kaynağından okunur: true → `platformAdminSelfKey` önbelleği
öncelenir + hedef (`adminGirisHedefi`: `state.from` yalnız `/admin` altındaysa ve
`/admin/login` değilse, aksi `/admin`; zaten-oturumlu mount dalı da aynı hedefi kullanır);
false → `signOut` + "Bu giriş yalnız platform ekibine açıktır." (dürüst mesaj; hesap
varlığını doğrular — K-G42-2 sapmasıyla tutarlı); okunamadı → `signOut` + "Yetki
doğrulanamadı" (fail-closed). Bayraksız hesap bu kapıda kısa süreliğine GERÇEK bir oturum
açar (`OrganizationProvider` üyelik sorgusunu atar; ekranda sızıntı yok, `SIGNED_OUT`
önbelleği temizler); kapatma best-effort'tur (signOut hatası yutulur) — bu pencerede okul
paneli erişimi mümkündür, gerçek kapı sunucu tarafındadır (§10.5). `/login`'de güven
şeridinin altında sessiz "Platform Yönetimi girişi" bağlantısı (kalıcı alt çizgi).
`RequireAuth` oturumsuz kullanıcıyı `/admin` altı hedeflerde `/admin/login`'e yollar
(`adminYoluMu`); AdminShell ve gömülü MFA kurulum ekranı (`routes/mfa-zorunlu.tsx`) çıkışta
`/admin/login`'e, okul kabuğu ve paylaşımlı `/auth/dogrulama` `/login`'e döner. **Tek
istisna (E3):** okulu olmayan bayraklı hesap `/login`'den girerse `RequireOrg`'un
üyeliksiz-bayraklı dalıyla yine `/admin`'e düşer — bu dal destek oturumu bittiğinde
operatörü panele geri taşıyan yoldur, sökülmez. Oturumlu bir OKUL kullanıcısı `/login`'deki
bağlantıya basarsa `/admin/login` → `/admin` → `RequirePlatformAdmin` → `/` zinciriyle sessizce
paneline döner ("hesap değiştir" yolu YOK — bilinçli, spec §12). "Ayrı giriş" ayrı oturum
DEĞİLDİR: aynı tarayıcıda tek Supabase oturumu; frontend guard kolaylıktır, gerçek kapı
DEFINER RPC bayrak kontrolü + STRICT aal2 + EF'tir (§10.5). Turnstile `/login` ile aynı
env-gate. DB/EF/migration değişikliği YOK. K-G42-3'ün tek-seferlik `sessionStorage` işareti
ve `use-giris-admin-yonlendirme.ts` SÖKÜLDÜ. Bkz. `docs/audit/42-giris-denetimi.md` §9.5.
```

- [ ] **Step 2: teknik-mimari.md §11.1**

`| 1 | Giriş | `/login` | herkes | ✅ |` satırının ALTINA:

```
| 1a | **Platform Yönetimi girişi** (G44 — ayrı kapı; `AuthLayout` kabuğu, lazy; bayraksız hesap içeri alınmaz, §5.3) | `/admin/login` | herkes (yalnız `is_platform_admin` bayraklı hesap geçer) | ✅ G44 |
```

- [ ] **Step 3: teknik-mimari.md §19**

Tablonun SONUNA (G41 satırından sonra):

```
| 2026-09-02 | **G44 — Platform Yönetimi girişi AYRI kapıya taşındı; K-G42-3 (girişte otomatik `/admin`) GERİ ALINDI** (§5.3, §11.1 #1a). Kullanıcı kararları K-G44-1..6: kapı hedefi belirler · adres `/admin/login` · `/login`'de güven şeridi altında sessiz bağlantı · bayraksız hesap platform kapısından `signOut` + dürüst mesaj · yaklaşım A (ayrı lazy sayfa, ortak form çekirdeği ÇIKARILMADI) · Turnstile aynı env-gate + K-G42-3 dosyaları silindi. Mimari E1..E8 + plan KK1..KK14: `RedirectIfAuth` dışı üç aşamalı oturum kontrolü (yarış; signIn hatası da `reddedildi`), fail-closed bayrak, üyeliksiz-bayraklı → `/admin` dalı KORUNDU (destek oturumu dönüş yolu), `RequireAuth` `/admin` altı hedefte `/admin/login`, kabuk-bazlı çıkış (AdminShell + `mfa-zorunlu.tsx`), tek-kaynak bayrak sorgusu + önbellek önceleme, lazy chunk, kart-içi iskelet, DB/EF sıfır. Kaynak bekçisi `tests/routes/router-admin-login-guard.test.ts`. | `/admin` canlıda hiç açılmamıştı (prod'da bayraklı hesap 0); operatör kapısının okul girişinden ayrışması istendi. Spec `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md`, plan `docs/superpowers/plans/2026-09-02-g44-platform-giris.md` (Revizyon 1: 3 eksenli karşıt doğrulama 2B/5Ö/10K/6U). |
```

- [ ] **Step 4: docs/audit/42-giris-denetimi.md**

§9.4 madde 3'ü (`:256-257`, birebir):

```
3. **K-G42-3 canlı davranış teyidi** — `platform_admin` girişinin gerçekten `/admin`'e
   otomatik açıldığı (T6) prod hesabıyla bir kez denenmeli.
```

→

```
3. ~~**K-G42-3 canlı davranış teyidi**~~ — DÜŞTÜ: K-G42-3 2026-09-02'de G44 ile GERİ ALINDI
   (kapı hedefi belirler; platform girişi `/admin/login`). Canlı duman artık G44'ün
   listesindedir (spec §9).
```

§9.5 "Karar kayıtları özeti"ndeki K-G42-3 satırını (`:273-274`, birebir):

```
- **K-G42-3** (platform_admin girişte otomatik `/admin`) — uygulandı, T6; canlı teyidi
  §9.4 madde 3'te 🔒.
```

→

```
- **K-G42-3** (platform_admin girişte otomatik `/admin`) — uygulandı (T6), **2026-09-02'de
  G44 ile GERİ ALINDI** (kullanıcı kararı K-G44-1 "kapı hedefi belirler"; mekanizma dosyaları
  silindi). Bkz. teknik-mimari.md §5.3 ve §19.
```

- [ ] **Step 5: Spec deltaları** [Ö3, K5, U5]

`docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md`:
1. Üst bilgiye: `**Plan:** docs/superpowers/plans/2026-09-02-g44-platform-giris.md (Revizyon 1)`.
2. §3: `AdminLoginPage` = `routes/admin/login.tsx` → `routes/auth/admin-login.tsx` + gerekçe "(`h1-parite-guard` `/src/routes/auth/` önekini istisna sayar — plan KK1)".
3. §4 madde 3: `autoComplete="email"` → `autoComplete="username"` (`login.tsx:207` ile aynı — plan KK10); "Turnstile: `VITE_TURNSTILE_SITE_KEY` varsa lazy `TurnstileWidget`" → "statik import; env-gate aynı (plan KK5 — sayfa zaten lazy chunk'ta)"; "Gönder: `Button` "Giriş yap"" → "Giriş Yap" (plan KK6).
4. §4 madde 4: "iki sessiz bağlantı (caption, `text-natural-accent`)" → "iki bağlantı (`text-body`, `text-natural-accent`, alt çizgi hover'da — `/login` bağlantı dili)".
5. §4 "Dört durum": "yükleniyor = … `FullPageLoading`" → "yükleniyor = kart içi `Skeleton` üçlüsü, `role=status` + `aria-label` `ROTA_METIN.yukleniyor` (`reset-password.tsx` kalıbı; plan KK12 — `FullPageLoading` kart içine gömülmez)".
6. §5: akış şemasındaki "signIn HATA → [bekliyor] + mapAuthError" → "[reddedildi] + mapAuthError (plan KK7/Ö1)"; "mount'ta `status==='authenticated'` … → `<Navigate to="/admin" replace />`" → "`<Navigate to={adminGirisHedefi(state.from)} />`" (plan KK11); hedef cümlesine "`/admin/login`'in kendisi hedef olamaz" kısıtı.
7. §6 tablosuna iki satır: `features/auth/api.ts` → `signInPlatform(input, captchaToken?) : Promise<string>` eklenir (plan KK3); `routes/yonlendirme.ts` → `adminYoluMu` + `adminGirisHedefi` eklenir (plan KK4). Ayrıca satır: `routes/mfa-zorunlu.tsx` → çıkış `/admin/login` (plan KK13, B2).
8. §7 `submit: 'Giriş yap'` → `'Giriş Yap'`.
9. §9 tablosuna: `tests/routes/admin-login-turnstile.test.tsx` (iki dünya), `tests/routes/router-admin-login-guard.test.ts` (kaynak bekçisi), `tests/routes/auth-h1-sozlesmesi.test.tsx` (+1), `tests/routes/mfa-zorunlu-cikis.test.tsx`.
10. §10 madde 2: "§10.3 rota sayımı" → "§11.1 ekran envanteri (satır 1a); §10.3'teki 47 sayımı `RequireStaff` çocuklarını ölçer, dokunulmaz".
11. §11 devirlere: "`routes/auth/dogrulama.tsx:127,139` çıkışı `/login`'e döner — okul kullanıcılarıyla paylaşımlı, DEĞİŞMEDİ (plan KK13)"; "`teknik-mimari.md:4996-4999` 47-rota ölçüm komutu bayat (bugün 44; G44 öncesi kusur)".
12. §12 risk tablosuna: "Oturumlu OKUL kullanıcısı `/login`'deki bağlantıya basarsa `/admin/login` → `/admin` → `/` zinciriyle sessizce paneline döner; 'hesap değiştir' yolu yok — bilinçli (YAGNI), canlı duman listesine eklendi" [U5]; "Bayraksız hesap için signIn↔signOut arası gerçek oturum penceresi (`fetchMemberships` atılır); signOut hatasında oturum kalır — sunucu kapıları asıl savunma (§5.3'e yazıldı)" [U2].

- [ ] **Step 6: Tam süit + kanıt**

```bash
cd e:/Proje/Kayıt/apps/web && npm run test && npm run lint && npm run build && npm run check:bundle
```

Expected: vitest tamamı PASS — taban 5020; yeni: Görev 1 = 25 · Görev 2 = 2 · Görev 3 = 4 · Görev 4 = 14 + 5 + 4 + 1 · Görev 5 = 2 · Görev 6 = 3 · Görev 7 = 1 → **+61**; silinen 3 (`require-org-admin-yonlendirme.test.tsx`) → hedef **≈5078** [K3]. Lint 0 hata; build temiz; entry ≤ 260 KB (build'den SONRA ölçüldü). Çıktı özetleri (dosya/test sayısı, bundle KB) kapanış raporuna yazılır.

- [ ] **Step 7: Commit**

```bash
cd e:/Proje/Kayıt && git add teknik-mimari.md docs/audit/42-giris-denetimi.md docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md
git commit -m "docs(auth): G44 Görev 8 — teknik-mimari §5.3/§11.1/§19, denetim raporu K-G42-3 geri alma notu, spec deltaları

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## Kapanış (uygulama dışı — Fable)

- Final dal incelemesi (Opus): 8 commit, spec kapsam matrisi (K-G44-1..6, E1..E8, KK1..KK14 → görev).
- Kullanıcıya rapor: değişen davranış listesi (4 madde: `/login` artık admin'i okul paneline götürür; `/admin/login` yeni kapı; AdminShell + MFA kurulum ekranı çıkışı `/admin/login`; oturumsuz `/admin/...` → `/admin/login`), kanıt sayıları, kapsam dışı bulgular (47-rota ölçüm komutu bayat), 🔒 canlı duman listesi (spec §9 + U5): bayraklı hesapla `/admin/login` → MFA kurulum → panel; MFA kurulum ekranından çıkış → `/admin/login`; bayraksız hesapla yetkisiz mesajı; `/login` bağlantısı; AdminShell çıkışı → `/admin/login`; oturumsuz `/admin/audit` → `/admin/login` → giriş → `/admin/audit`; oturumlu okul kullanıcısıyla `/login` bağlantısı → paneline döner.
- Push/PR/deploy: kullanıcı kararı (dal politikası).
