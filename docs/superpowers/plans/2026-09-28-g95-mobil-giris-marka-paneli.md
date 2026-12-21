# G95 — Mobil giriş ekranı: marka şeridi + tanıtım paneli (`/login`, 1024 px altı) — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, tek koşu. Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run`. Yeni e2e spec'ini Sonnet KOŞMAZ (spec yeni arayüzü ölçer; `dist/` Sonnet yazarken eskidir) — spec'i denetimde Opus, kendi build'inden sonra koşar (§5). Commit Fable'ındır. Doküman (teknik-mimari.md, `docs/audit/`, hafıza) Fable'ın işidir — Sonnet dokunmaz.
>
> **ONAY (kullanıcı, 2026-09-28):** düzen sorusuna yanıt "Şerit + form + altta tanıtım"; plan onayı sorusuna yanıt birebir "Onayla, koşuyu başlat". Kod yazımı için kullanıcı onayı VARDIR — "onay yok" gerekçesiyle durmak bulgudur.

## 0. Kök neden (Fable, systematic-debugging — kanıtlı)

- **Belirti (kullanıcı, 2026-09-28):** telefonda `/login` açıldığında web'deki sol panel (ürün tanıtımı + "Nasıl çalışır?") görünmüyor; ekran web ile aynı görsel kimliği taşımıyor.
- **Kök neden:** `apps/web/src/routes/auth/login.tsx:361` — `MarkaPaneli`'nin `<aside>` öğesi `hidden … lg:flex` taşır; 1024 px (`lg`) altında `display: none`. Hata değil, G30 Faz 1 (B2) tasarım kararı (`login.tsx:348` yorumu). Mobilde yerine yalnız `login.tsx:149` küçük başlığı (logo + ürün adı + tema düğmesi) çizilir.
- **Canlı ölçüm (ilkadimportal.netlify.app/login, 2026-09-28):** 390×844 → `getComputedStyle(aside).display === 'none'`, `matchMedia('(min-width: 64rem)').matches === false`; 1280×800 → panel görünür. Görüntüler: `.playwright-mcp/login-mobil-390.png`, `.playwright-mcp/login-masaustu-1280.png` (git dışı).
- **Emsal:** G42 K4 aynı kökten doğan "ön kayıt bağlantısı mobilde kayıp" bulgusunu form sütununa kopya bağlantıyla kapattı (`login.tsx:324`); tanıtım ve "Nasıl çalışır?" için telafi yapılmadı.
- **"Tema farkı":** kullanıcı yanıtı "Yeşil panel yok" — koyu/açık tema mantığı (`lib/theme.ts`, `public/theme-init.js`) kapsam DIŞI, dokunulmaz.
- **Neden vitest yakalamadı:** jsdom medya sorgusu uygulamaz; `hidden`/`lg:flex` sınıfları testte etkisizdir. Regresyon kapısı gerçek tarayıcıda (Playwright, mobil görünüm alanı) kurulmalıdır — depodaki e2e yalnız `Desktop Chrome` koşar (`e2e/playwright.config.ts:86`).

## 1. Kullanıcı kararı (2026-09-28)

"Şerit + form + altta tanıtım": 1024 px altında üstte yeşil marka şeridi, ortada giriş formu, altında tanıtım metni ve "Nasıl çalışır?" adımları. Form ilk ekranda kalır. 1024 px ve üstü görünüm DEĞİŞMEZ.

## 2. Tasarım

```
1024 px altı (tek sütun)                1024 px ve üstü (değişmez)
┌────────────────────────────┐          ┌──────────────┬───────────────┐
│ (o) İLK ADIM PORTAL   [☀]  │ şerit    │ marka paneli │ [☀]           │
│     OKUL YÖNETİM SİSTEMİ   │ yeşil    │ logo satırı  │ Giriş Yap     │
├────────────────────────────┤          │ başlık       │ rol kartları  │
│ Giriş Yap                  │          │ gövde        │ form          │
│ rol kartları (2×2)         │ form     │ Nasıl çalışır│ bağlantılar   │
│ e-posta · şifre · gönder   │          │ ön kayıt     │ hukuk altbilgi│
│ ön kayıt · kayıt · hukuk   │          └──────────────┴───────────────┘
├────────────────────────────┤
│ 2026–2027 … [Kayıtlar açık]│ panel
│ Kayıttan kuraya, …         │ yeşil
│ gövde 1 · gövde 2          │
│ NASIL ÇALIŞIR? 01 … 04     │
└────────────────────────────┘
```

İlkeler:

- Yeni metin YOK, yeni token YOK, yeni bileşen YOK, yeni npm paketi YOK. Tüm metinler `AUTH_METIN.marka` + `lib/brand`'de zaten var.
- Şerit ve panel masaüstü paneliyle AYNI yüzey: `bg-sidebar marka-doku text-sidebar-foreground`.
- **DOM sırası = görsel sıra (mobil):** şerit → form sütunu → panel. Masaüstünde panel `lg:order-first` ile sola alınır. Böylece klavye odağı ve ekran okuyucu önce forma, sonra panele gider; başlık sırası `h1` → `h2` olur.
- Ön kayıt bağlantısı her genişlikte TAM 1 kez görünür: form sütunundaki kopya `lg:hidden` (mevcut), paneldeki bağlantı `hidden lg:inline` (yeni).

## 3. Görevler

### A1 — `login.tsx`: şerit + panel görünürlüğü + DOM sırası

Dosya: `apps/web/src/routes/auth/login.tsx`

1. Kök grid'in çocuk sırası: **(1) mobil marka şeridi, (2) form sütunu, (3) `<MarkaPaneli />`**. Bugün `<MarkaPaneli />` ilk çocuktur — sona taşınır.
2. Mobil marka şeridi (grid'in doğrudan çocuğu; form sütununun dolgusunun DIŞINDA, tam genişlik):

```tsx
<div
  data-testid="giris-marka-seridi"
  className="marka-doku flex items-center justify-between gap-3 bg-sidebar px-6 py-4 text-sidebar-foreground sm:px-10 lg:hidden"
>
  <span className="flex min-w-0 items-center gap-3">
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sidebar-foreground">
      <Logo size={24} />
    </span>
    <span className="min-w-0">
      <span className="block truncate text-subtitle font-display font-bold">{URUN_ADI}</span>
      <span className="block truncate text-caption font-semibold tracking-widest uppercase">
        {URUN_ALT_BASLIK}
      </span>
    </span>
  </span>
  <PublicTemaDugmesi />
</div>
```

3. Form sütunundaki eski mobil başlık (`login.tsx:149-155`, `flex items-center justify-between lg:hidden` bloğu) KALDIRILIR — yerini şerit aldı. Masaüstü tema düğmesi satırı (`hidden justify-end lg:flex`) AYNEN kalır.
4. `MarkaPaneli` `<aside>` sınıfı:
   - eski: `marka-doku relative hidden flex-col overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex xl:p-14`
   - yeni: `marka-doku relative flex flex-col overflow-hidden bg-sidebar p-6 text-sidebar-foreground sm:p-10 lg:order-first lg:p-12 xl:p-14`
5. Panel iç kapsayıcısı `gap-12` → `gap-8 lg:gap-12`; hero + patika sarmalayıcısı `gap-12` → `gap-8 lg:gap-12`.
6. Panel içi logo satırı (`flex items-center gap-3 animate-fade-in-up`) → `hidden items-center gap-3 animate-fade-in-up lg:flex` (mobilde şerit aynı bilgiyi taşır; çift logo olmaz).
7. Panel içi ön kayıt `<Link>` sınıfına `hidden lg:inline` eklenir.
8. Yorumlar güncellenir: `MarkaPaneli` üst yorumu (G30 B2 "`lg:` altında gizlenir" → G95 sözleşmesi), G42 K4 yorumu (form sütunu kopyası artık "panel mobilde sayfanın altında; bağlantı formun yanında kalsın" gerekçesiyle durur). Dosyanın yorum yoğunluğu ve dili korunur.
9. DOKUNULMAYACAKLAR: form mantığı, `signIn`, Turnstile, rol kartları, `autoFocus`, `HukukAltbilgi`, dekoratif dev logo, `animate-*` sınıfları, `lg` ve üstü sınıf değerleri.

### A2 — `login.test.tsx`: vitest kapıları

Dosya: `apps/web/tests/routes/login.test.tsx`. Önce testler yazılır ve KIRMIZI koşulur (A1'den önce), sonra A1 ile YEŞİL.

Yeni testler (mevcut `describe('LoginPage')` içinde; `within` `@testing-library/react`'ten, `URUN_ADI`/`URUN_ALT_BASLIK` `../../src/lib/brand`'den içe aktarılır):

```tsx
it('marka paneli küçük ekranda gizlenmez; lg ve üstünde sola alınır (G95)', () => {
  renderLogin();
  const panel = screen.getByRole('complementary');
  const siniflar = panel.className.split(/\s+/);
  expect(siniflar).not.toContain('hidden');
  expect(siniflar).toContain('flex');
  expect(siniflar).toContain('lg:order-first');
  expect(siniflar).toContain('marka-doku');
  expect(within(panel).getByText('Nasıl çalışır?')).toBeInTheDocument();
  expect(within(panel).getAllByRole('listitem')).toHaveLength(4);
});

it('form alanı DOM sırasında panelden önce gelir — odak sırası görsel sırayla aynı (G95)', () => {
  renderLogin();
  const eposta = screen.getByLabelText('E-posta', { exact: false });
  const panel = screen.getByRole('complementary');
  const konum = eposta.compareDocumentPosition(panel);
  expect(Boolean(konum & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
});

it('mobil marka şeridi ürün adını ve tema düğmesini taşır; lg ve üstünde gizlenir (G95)', () => {
  renderLogin();
  const serit = screen.getByTestId('giris-marka-seridi');
  const siniflar = serit.className.split(/\s+/);
  for (const sinif of ['lg:hidden', 'bg-sidebar', 'marka-doku', 'text-sidebar-foreground']) {
    expect(siniflar).toContain(sinif);
  }
  expect(within(serit).getByText(URUN_ADI)).toBeInTheDocument();
  expect(within(serit).getByText(URUN_ALT_BASLIK)).toBeInTheDocument();
  expect(within(serit).getByRole('button', { name: 'Temayı değiştir' })).toBeInTheDocument();
});
```

Mevcut "ön-kayıt bağlantısı hem panelde hem form sütununda bulunur" testi (`login.test.tsx:370`): sayı (2) ve `href` iddiaları AYNEN kalır; yorum G95'e göre güncellenir ve şu iki iddia EKLENİR:

```tsx
const panel = screen.getByRole('complementary');
const panelBaglantisi = linkler.find((l) => panel.contains(l));
const formBaglantisi = linkler.find((l) => !panel.contains(l));
expect(panelBaglantisi?.className.split(/\s+/)).toEqual(expect.arrayContaining(['hidden', 'lg:inline']));
expect(formBaglantisi?.closest('p')?.className.split(/\s+/)).toContain('lg:hidden');
```

Mevcut diğer testler GEVŞETİLMEZ, silinmez.

### B1 — `e2e/giris-mobil.spec.ts` (YENİ): gerçek tarayıcı regresyon kapısı

Dosya: `apps/web/e2e/giris-mobil.spec.ts`. Kimliksiz; fikstür, okul kurulumu, servis rolü YOK. Locator'lar kapsayıcı üzerinden (`getByTestId`, `getByRole('complementary')`); çıplak `page.getByText` YASAK.

```ts
// apps/web/e2e/giris-mobil.spec.ts — G95: /login marka paneli lg altında da görünür.
// jsdom medya sorgusu uygulamadığından (vitest) kırılım davranışı yalnız burada ölçülür.
import { expect, test } from '@playwright/test';

const ON_KAYIT = 'Henüz kayıtlı öğrenciniz yok mu? Ön kayıt başvurunuzu buradan yapabilirsiniz.';

async function yatayTasmaVar(page: import('@playwright/test').Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

test.describe('giriş ekranı — telefon (390×844)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('şerit üstte, form ilk ekranda, tanıtım paneli altta', async ({ page }) => {
    await page.goto('/login');
    const serit = page.getByTestId('giris-marka-seridi');
    const eposta = page.getByLabel('E-posta');
    const panel = page.getByRole('complementary');

    await expect(serit).toBeVisible();
    await expect(eposta).toBeInViewport();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('heading', { level: 2 })).toBeVisible();
    await expect(panel.getByText('Nasıl çalışır?', { exact: true })).toBeVisible();
    await expect(panel.getByRole('listitem')).toHaveCount(4);

    const seritKutu = await serit.boundingBox();
    const epostaKutu = await eposta.boundingBox();
    const panelKutu = await panel.boundingBox();
    if (!seritKutu || !epostaKutu || !panelKutu) throw new Error('ölçülecek kutu yok');
    expect(seritKutu.y).toBeLessThan(epostaKutu.y);
    expect(epostaKutu.y).toBeLessThan(panelKutu.y);

    await expect(page.getByRole('link', { name: ON_KAYIT })).toHaveCount(1);
    expect(await yatayTasmaVar(page)).toBe(false);
  });
});

test.describe('giriş ekranı — küçük telefon (320×568)', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('yatay taşma yok, şerit ve panel görünür', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByTestId('giris-marka-seridi')).toBeVisible();
    await expect(page.getByRole('complementary')).toBeVisible();
    expect(await yatayTasmaVar(page)).toBe(false);
  });
});

test.describe('giriş ekranı — masaüstü (1280×800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('iki sütun korunur: panel solda, şerit gizli', async ({ page }) => {
    await page.goto('/login');
    const panel = page.getByRole('complementary');
    const eposta = page.getByLabel('E-posta');

    await expect(page.getByTestId('giris-marka-seridi')).toBeHidden();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link', { name: ON_KAYIT })).toBeVisible();
    await expect(page.getByRole('link', { name: ON_KAYIT })).toHaveCount(1);

    const panelKutu = await panel.boundingBox();
    const epostaKutu = await eposta.boundingBox();
    if (!panelKutu || !epostaKutu) throw new Error('ölçülecek kutu yok');
    expect(panelKutu.x).toBeLessThan(epostaKutu.x);
  });
});
```

Spec sahibi Sonnet spec'i KOŞMAZ; `npx tsc --noEmit` ile tip denetimi + `npx eslint e2e/giris-mobil.spec.ts` yeterlidir. Arayüz sözleşmesi (A1 ↔ B1): `data-testid="giris-marka-seridi"`, panel `role="complementary"` (`<aside>`), adımlar `<ol>` içinde 4 `<li>`, başlık `<h2>`.

## 4. Kabul Ölçütleri

1. `login.tsx` `<aside>` sınıfında çıplak `hidden` YOK, `flex` ve `lg:order-first` VAR; `<MarkaPaneli />` kök grid'in SON çocuğu (vitest: G95 panel + DOM sırası testleri yeşil).
2. `data-testid="giris-marka-seridi"` öğesi `lg:hidden bg-sidebar marka-doku text-sidebar-foreground` taşır; içinde `URUN_ADI`, `URUN_ALT_BASLIK` ve tema düğmesi var (vitest yeşil).
3. Ön kayıt bağlantısı DOM'da TAM 2; paneldeki `hidden lg:inline`, form sütunundaki `lg:hidden` kapsayıcıda (vitest yeşil). Gerçek tarayıcıda 390 px ve 1280 px'te görünür bağlantı TAM 1 (e2e).
4. Kırmızı-önce kanıtı: A2'nin üç yeni testi A1 uygulanmadan koşulduğunda KIRMIZI (komut + çıktı özeti raporda), A1 sonrası YEŞİL.
5. `npx vitest run tests/routes/login.test.tsx tests/routes/login-turnstile.test.tsx tests/ui/auth-split-layout.test.tsx tests/design-guard.test.ts tests/h1-parite-guard.test.ts tests/legal-lazy-guard.test.ts` → hepsi yeşil; mevcut testlerden hiçbiri silinmedi ya da gevşetilmedi.
6. `e2e/giris-mobil.spec.ts` 3 test yeşil (Opus koşusu, §5).
7. `apps/web/src/features/auth/messages.ts` DEĞİŞMEDİ; yeni i18n metni, yeni token, yeni npm paketi YOK.
8. `npx tsc --noEmit` 0 hata; `npx eslint` değişen dosyalarda 0; `git diff --name-only` yalnız §6 kapsamı.

## 5. Opus denetim kapısı (e2e)

Denetimde, iki Sonnet bittikten SONRA (paralel build riski yok):

1. 4173 portunu kontrol et; eski `vite preview` ayaktaysa kapat (eski `dist/` tuzağı — rapor 94 §ders 3).
2. `cd apps/web && npm run build`
3. `cd apps/web && npx playwright test --config=e2e/playwright.config.ts e2e/giris-mobil.spec.ts` → 3 geçti.
4. Koşu sonunda 4173'te açık kalan önizleme sunucusunu kapat.

"Onay yok" gerekçesiyle durmak bulgudur — kullanıcı onayı bu kartın başında kayıtlıdır.

## 6. Kapsam

- `apps/web/src/routes/auth/login.tsx`
- `apps/web/tests/routes/login.test.tsx`
- `apps/web/e2e/giris-mobil.spec.ts` (yeni)

## 7. Yasaklar

`messages.ts`, `app.css`, `lib/theme.ts`, `public/theme-init.js`, `auth-split-layout.tsx`, `auth-layout.tsx`, `components/ui/**`, `e2e/playwright.config.ts`, `e2e/helpers/**`; yeni npm paketi; ham hex, rastgele ölçü (`[NNpx]`), `dark:` öneki, ham `<button>`/`<input>`; koda gömülü arayüz metni; mevcut testleri gevşetmek ya da silmek; çıplak `page.getByText`; Sonnet için `npm run build`, e2e koşusu, commit, doküman dosyası.

## 8. Gözden geçirme odağı (testlerin ölçmediği, elle bakılacak)

1. Koyu tema, 390 px: şerit ve panel zemini/metni okunur mu (token `.dark` karşılıkları).
2. Tablet dikey (768×1024): tek sütun, form ve panel `max-w-md` ortalı, boşluklar dengeli mi.
3. Telefon yatay (844×390): şerit + form başlığı ilk ekranda mı.
4. Klavye gezinme: Tab sırası şerit tema düğmesi → rol kartları → form → bağlantılar → panel.
5. Panelin sağ-alt dekoratif dev logosu 390 px'te adım kartının okunurluğunu bozuyor mu.

## 9. Fable kapısı (koşu sonrası)

`npm run build` + `npm run lint` + tam `npx vitest run` + `npm run check:bundle` (giriş eager — bütçe 260 KB gzip) → `db reset` → `test db` → tüm e2e spec'leri → Playwright ile görsel tur (320 / 390 / 768 / 1024 / 1280 px × açık + koyu) → commit `feat(giris): G95 — …` → teknik-mimari.md giriş ekranı kaydı + `docs/audit/95-…md` + hafıza.
