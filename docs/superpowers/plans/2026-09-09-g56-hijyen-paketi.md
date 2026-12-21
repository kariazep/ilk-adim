# G56 · Hijyen ve Borç Temizliği — Uygulama Planı

> **For agentic workers:** Bu plan CLAUDE.md Orkestrasyon kuralıyla yürütülür — dağıtım
> aracı `fable-opus-sonnet` (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler, en fazla
> 2 düzeltme turu). SDD'nin kendi ajan dağıtımı KULLANILMAZ. Adımlar `- [ ]` ile izlenir.

**Goal:** Depo geneli envanterde (yol haritası Faz 1) kanıtlanmış, birbirinden bağımsız,
şema değiştirmeyen 9 küçük borcu kapatmak: e2e süitini yeniden çalışır hâle getirmek,
Edge Function tip kapısını CI'ya bağlamak, gömülü metin/ham buton borçlarını kalıcı
bekçiyle kapatmak, iç içe form hatasını gidermek, G55 §6 kalanlarını ve bayat yorum/doküman
kayıtlarını temizlemek.

**Architecture:** Üç dalga (dispatch); her dalgada iki ayrık dosya kümesi (Sonnet-A / Sonnet-B).
Dalga 1 = test altyapısı (e2e + deno CI). Dalga 2 = ürün kodu (i18n + bekçi ‖ iç içe form).
Dalga 3 = G55 kalanları ‖ yorum/doküman senkronu + audit-katalog bekçisi. Hiçbir dalga
`supabase/migrations/**`'a dokunmaz (geçmiş migration'lar append-only).

**Tech Stack:** React 19 + Vite + Tailwind v4 (token'lar `app.css` @theme) · vitest + Testing
Library · Playwright (e2e, yerel Supabase) · Deno 2 (`npx -y deno@2.9.6 check`) · GitHub Actions.

**Spec:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` §Faz 1 (kabul
ölçütleri oradan taşındı; kaynak raporlar: `docs/audit/55` §6, `48` §8a, `41` §6, `42` §8,
`38` §6f, `26-erisim-logu` §7 #9, `20` §5 #9).

## Global Constraints

- Ham hex renk ve rastgele ölçü (`w-[347px]`) YASAK; `dark:` öneki YASAK (CLAUDE.md §Tasarım).
- Ekranda ham `<button>`/`<input>` yok — yalnız `components/ui/` (Radix + cva + forwardRef).
- Arayüzde görünen hiçbir metin koda gömülmez; tümü i18n kataloğundan (`*/messages.ts`).
- Yeni npm bağımlılığı YOK. `supabase/migrations/**` DEĞİŞMEZ.
- Sonnet `npm run build` koşmaz; yalnız hedefli `npx vitest run <dosya>` ve `npx tsc --noEmit`.
- Supabase CLI pinli: `npx -y supabase@2.116.0 …`; Deno pinli: `npx -y deno@2.9.6 …`.
- Commit yalnız Fable atar; tip `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Yorum düzeltmelerinde SQL/TS gövdesi DEĞİŞMEZ (`git diff` yalnız yorum satırı gösterir).

---

## Dalga 1 — Test altyapısı

### Task 1 (Sonnet-A): E2E süiti onarımı

**Files:**
- Create: `apps/web/e2e/helpers/giris.ts`
- Modify: `apps/web/e2e/helpers/kurulum.ts:478-535` (`cocukEkle` guardian payload'ı)
- Modify: `apps/web/e2e/davet-giris.spec.ts`, `iletisim.spec.ts`, `kura-kabul.spec.ts`,
  `muhasebe.spec.ts`, `temel-akis.spec.ts`, `ayarlar-yonlendirme.spec.ts` (yalnız ilgili satırlar)
- Test: spec'lerin kendisi (`npx playwright test --config e2e/playwright.config.ts`)

**Interfaces:**
- Produces: `uiGirisYap(page: Page, email: string, password: string): Promise<void>` —
  `/login`'e gider, e-posta + şifre doldurur, "Giriş Yap" düğmesine basar, `/dashboard`
  ya da rol portalına inişi BEKLEMEZ (çağıran spec kendi beklentisini yazar).
- Produces: `sifreAlani(scope: Page | Locator): Locator` — `scope.getByRole('textbox', { name: /^Şifre/ })`.
  Gerekçe: `Label required` erişilebilir adı "Şifre (zorunlu)" üretir (`label.tsx:24` sr-only),
  `getByLabel('Şifre', { exact: true })` bu yüzden eşleşmez; `ayarlar-yonlendirme.spec.ts:26`
  zaten doğru kalıbı kullanıyor.

- [ ] **Step 1: `cocukEkle` kök nedeni — `is_legal_representative` eksik**

`upsert_child_with_guardians` (G22 Faz 2) "en az 1 yasal temsilci" kapısıyla `gecersiz_girdi`
atıyor (`20260905110000_g45_ozel_egitim_riza_kapisi.sql:194`). `kurulum.ts:509-518`
guardians öğesine şu alanı ekle (mevcut `is_emergency_contact: true` satırının altına):

```ts
            is_emergency_contact: true,
            // G22 Faz 2 — RPC "en az 1 yasal temsilci" kapısı (G41 §6 #2'nin kök nedeni).
            is_legal_representative: true,
```

Ayrıca `child` nesnesindeki `blood_type/allergies/medical_notes/special_notes` alanları Dalga 3
ile `child_health_profiles`'a taşındı; RPC bunları yok sayar. SİLME (davranış değişmez) —
yalnız üstüne tek satır yorum: `// blood_type..special_notes: RPC yok sayar (sağlık verisi ayrı tablo, Dalga 3)`.

- [ ] **Step 2: `e2e/helpers/giris.ts` yaz**

```ts
// apps/web/e2e/helpers/giris.ts — G56 Dalga 1: UI giriş yardımcısı + şifre
// bulucusu TEK kaynağı. `Label required` erişilebilir adı "Şifre (zorunlu)"
// olduğundan `getByLabel('Şifre', { exact: true })` eşleşmez (docs/audit/55 §6 #1).
import type { Locator, Page } from '@playwright/test';

export function sifreAlani(scope: Page | Locator): Locator {
  return scope.getByRole('textbox', { name: /^Şifre/ });
}

export async function uiGirisYap(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(email);
  await sifreAlani(page).fill(password);
  await page.getByRole('button', { name: 'Giriş Yap' }).click();
}
```

Giriş düğmesinin gerçek metnini `apps/web/src/features/auth/messages.ts` `login.gonder`
(ya da eşdeğer anahtar) ile doğrula; farklıysa yardımcıdaki literal o metin olur.

- [ ] **Step 3: 13 `getByLabel('Şifre', { exact: true })` çağrısını değiştir**

`grep -rn "getByLabel('Şifre', { exact: true })" apps/web/e2e` listesindeki her satır:
- `/login` akışıysa (`goto('/login')` + e-posta + şifre + tıklama üçlüsü) → `await uiGirisYap(page, email, password)`; üçlü satır silinir.
- Kayıt/davet-kabul formuysa (`getByLabel('Ad Soyad')` ile birlikte) → `sifreAlani(teacherPage).fill(...)`.
- `kura-kabul.spec.ts:168-175` bloğundaki açıklama yorumu güncellenir ("getByLabel('Şifre', exact) ... " cümlesi → "sifreAlani() yardımcısı").

Sonuç: `grep -rn "getByLabel('Şifre'" apps/web/e2e` → 0 satır.

- [ ] **Step 4: `temel-akis.spec.ts:62` düğme metni**

```ts
  await page.getByRole('button', { name: 'Genel Durum’a git' }).click();
```

Metin `apps/web/src/features/onboarding/messages.ts:58` `basari.panelegit` ile birebir
(kesme işareti U+2019). Satırın üstüne yorum: `// ONBOARDING_METIN.basari.panelegit (G48 §8a).`

- [ ] **Step 5: `muhasebe.spec.ts:61-67` sidebar 7 link**

`MUHASEBE_KATEGORILER` = Genel Durum + Aidatlar/Hatırlatmalar/Gelir-Gider/Aidat Planları/
Dekont Onayları + Öğrenciler (`nav-items.ts:235-239, 304-311`). Adım başlığı ve sayaç:

```ts
  await test.step('Sidebar — TAM 7 link, izinsiz hiçbir öğe görünmez', async () => {
    const nav = page.getByRole('navigation', { name: 'Ana menü' });
    await expect(nav.getByRole('link')).toHaveCount(7);
    // ... mevcut 6 beklenti AYNEN ...
    await expect(nav.getByRole('link', { name: 'Dekont Onayları' })).toBeVisible();
```

Üstteki açıklama yorumuna tek cümle: "G30 Faz 5/B `/fees/receipts` (Dekont Onayları) eklendi → 7."

- [ ] **Step 6: Yerel Supabase + Playwright tam koşu**

```bash
cd apps/web
npx -y supabase@2.116.0 status || npx -y supabase@2.116.0 start
npx playwright test --config e2e/playwright.config.ts
```

Beklenen: tüm spec'ler yeşil. Kırmızı kalan varsa hata metni ve dosya:satır raporda
(`engeller` alanına), kök neden G56 dışıysa DOKUNULMAZ.

**Kabul:** (a) `grep -rn "getByLabel('Şifre'" apps/web/e2e` = 0; (b) `cocukEkle` guardian
payload'ında `is_legal_representative: true`; (c) `temel-akis` "Genel Durum’a git",
`muhasebe` `toHaveCount(7)` + "Dekont Onayları"; (d) Playwright tam koşu çıktısı (geçen/kalan
sayısı) kanıt olarak; (e) `npx tsc --noEmit -p apps/web/e2e/tsconfig.json` (varsa) ya da
`npx tsc --noEmit` temiz.

### Task 2 (Sonnet-B): `lottery-report` deno tip hatası + CI `deno check` adımı

**Files:**
- Modify: `supabase/functions/lottery-report/index.ts:68,570,611,745` (import + 3 parametre tipi)
- Modify: `.github/workflows/saas-ci.yml:45-48` (yeni adım)
- Test: `npx -y deno@2.9.6 check supabase/functions/*/index.ts`

**Interfaces:** yok (yalnız tip düzeltmesi + CI).

- [ ] **Step 1: Hata metnini doğrula**

```bash
cd supabase/functions && npx -y deno@2.9.6 check lottery-report/index.ts
```

Beklenen: `TS2345 ... SupabaseClient<any,"public",...> is not assignable to ... never` ×2
(`:1289`, `:1463`). Kök: `ReturnType<typeof createClient>` jenerik varsayılana çözümlenir.

- [ ] **Step 2: Tip düzeltmesi (ai-assistant emsali, `ai-assistant/index.ts:100,467`)**

```ts
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
```

`tryEmbedLogo`, satır ~611 ve ~745'teki fonksiyon imzalarında
`serviceClient: ReturnType<typeof createClient>` → `serviceClient: SupabaseClient`.
Gövde DEĞİŞMEZ.

- [ ] **Step 3: 21 EF'yi tek komutla doğrula**

```bash
cd supabase/functions && for d in */; do [ -f "$d/index.ts" ] && npx -y deno@2.9.6 check "$d/index.ts"; done
```

Beklenen: 21/21 "Check ..." çıktısı, `error` yok.

- [ ] **Step 4: CI adımı**

`saas-ci.yml`'de `- run: npm run typecheck` satırının hemen altına:

```yaml
      # G56 Dalga 1 — Edge Function tip kapısı (docs/audit/21 §7(e), 38 §6f):
      # deno yerelde kurulu olmayabilir, npm paketi üzerinden pinli koşar.
      - name: Edge Functions deno check
        working-directory: supabase/functions
        run: |
          for d in */; do
            if [ -f "$d/index.ts" ]; then npx -y deno@2.9.6 check "$d/index.ts"; fi
          done
```

Not: iş-seviyesi `defaults.run.working-directory: apps/web` var; adım kendi
`working-directory` değeriyle bunu ezer. YAML girintisi mevcut adımlarla aynı (6 boşluk).

**Kabul:** (a) yerel `deno check` 21/21 temiz (komut + çıktı özeti raporda); (b) `git diff`
`lottery-report/index.ts`'te yalnız import satırı + 3 tip ek açıklaması; (c) `saas-ci.yml`
adımı `npm run typecheck` ile `npm run test` arasında, pinli sürüm `deno@2.9.6`.

**Dalga 1 çıkış kapısı (Fable):** `npm run lint` · `npm run build` · commit
`test(g56): e2e süiti onarımı — ortak giriş yardımcısı, yasal temsilci fixture'ı, bayat metinler`
ve `fix(g56): lottery-report deno tipi + CI deno check adımı`.

---

## Dalga 2 — Ürün kodu

### Task 3 (Sonnet-A): Gömülü metin süpürmesi + ham buton bekçisi

**Files:**
- Create: `apps/web/src/components/ui/messages.ts`
- Modify: `apps/web/src/components/ui/confirm-dialog.tsx:53`, `button.tsx:60`, `label.tsx:24`
- Modify: `apps/web/src/features/prereg/components/sihirbaz-adimlari.tsx:150-157, 597`
- Modify: `apps/web/src/features/prereg/messages.ts` (yeni anahtar `sihirbaz.onay.kvkkBaslik`)
- Modify: `apps/web/src/routes/auth/login.tsx:174-186`
- Modify: `apps/web/tests/design-guard.test.ts` (yeni describe)
- Test: `apps/web/tests/ui/*.test.tsx` (confirm-dialog/button/label mevcut testleri),
  `tests/features/prereg-*.test.tsx`, `tests/routes/login*.test.tsx`

**Interfaces:**
- Produces: `UI_METIN` (`components/ui/messages.ts`, yaprak — import YOK):
  ```ts
  export const UI_METIN = {
    confirmDialog: { vazgec: 'Vazgeç' },
    button: { yukleniyor: 'Yükleniyor' },
    label: { zorunlu: '(zorunlu)' },
  } as const;
  ```
- Produces: `design-guard` yeni kural `RAW_BUTTON = /<button\b/` + `RAW_INPUT = /<input\b/`,
  allowlist'i `HAM_ETKILESIM_ISTISNALARI` (dosya + gerekçe), Task 4 ile paylaşılan dosya YOK.

- [ ] **Step 1: `UI_METIN` kataloğunu yaz** (yukarıdaki nesne, başına dosya yorumu: "components/ui
  kataloğu — yaprak modül, `features/` ithal etmez; §9.4 md.3").

- [ ] **Step 2: Üç bileşeni kataloğa bağla**

`confirm-dialog.tsx:53` → `<Button variant="secondary">{UI_METIN.confirmDialog.vazgec}</Button>`
`button.tsx:60` → `<span role="status" className="sr-only">{UI_METIN.button.yukleniyor}</span>`
`label.tsx:24` → `<span className="sr-only">{UI_METIN.label.zorunlu}</span>`

- [ ] **Step 3: Mevcut ui testlerini koş**

```bash
cd apps/web && npx vitest run tests/ui
```
Beklenen: yeşil (metinler değişmedi, yalnız kaynağı).

- [ ] **Step 4: Prereg sihirbazı — ham `<button>` → `Button`, gömülü başlık → katalog**

`sihirbaz-adimlari.tsx:150-157`:
```tsx
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                aria-label={`${item} ${PREREG_METIN.sihirbaz.saglik.listeSil}`}
              >
                <X size={12} aria-hidden />
              </Button>
```
`size="icon"` `button.tsx` cva'sında yoksa `size="sm"` + `className="h-auto p-0.5"` kullanılır
(rastgele px YOK; `p-0.5` token). Görsel: çip içinde 12px X ikonu, boyut değişmez.

`:597` → `<HukukiMetinBlok baslik={onay.kvkkBaslik} ... />`; `prereg/messages.ts`
`sihirbaz.onay` nesnesine `kvkkBaslik: 'KVKK Aydınlatma Metni'` eklenir.

- [ ] **Step 5: Login rol kartları — ham `<button>` → `Button`**

`login.tsx:174-186`: `<button ... className={cn(...)}>` → `<Button type="button" variant="ghost"
aria-pressed={secili} onClick={...} className={cn('hover-lift flex min-h-touch h-auto flex-col
items-start gap-2 rounded-xl border-2 p-3 text-left ...aynı sınıflar...')}>`. `Button`'un
kendi `inline-flex items-center justify-center` varsayılanı `flex-col items-start` ile ezilir
(`cn` sırası: varyant → className). Görsel fark olmamalı; `tests/routes/login*.test.tsx` rol
kartı testleri `getByRole('button', { pressed: true })` ile yeşil kalmalı.

- [ ] **Step 6: design-guard genişletmesi (öz-testli)**

`tests/design-guard.test.ts` sonuna:
```ts
// G56 Dalga 2 — ham etkileşim öğesi bekçisi (docs/audit/42 §8): src/** içinde
// `<button`/`<input` yalnız components/ui/ altında ya da gerekçeli istisnada.
const RAW_BUTTON = /<button\b/;
const RAW_INPUT = /<input\b/;
const HAM_ETKILESIM_ISTISNALARI: { file: string; reason: string }[] = [
  { file: '/src/components/layout/public-tema-dugmesi.tsx', reason: 'Tema düğmesi — ikon-only, Button cva dışı (mevcut)' },
  { file: '/src/components/layout/sidebar.tsx', reason: 'Kategori toggle (İlkadım klonu, §9.7)' },
  { file: '/src/components/layout/theme-toggle.tsx', reason: 'Tema düğmesi (mevcut)' },
  { file: '/src/features/announcements/components/sablon-kutuphanesi.tsx', reason: 'Şablon kartı seçim yüzeyi (mevcut)' },
  { file: '/src/features/auth/components/sifre-alani.tsx', reason: 'Input içi göster/gizle (mevcut)' },
  { file: '/src/features/bulletins/components/bulten-foto-bolumu.tsx', reason: 'Foto kaldır (mevcut)' },
  { file: '/src/features/bulletins/components/gunluk-akis-karti.tsx', reason: 'Foto önizleme (mevcut)' },
  { file: '/src/features/kura-public/components/sahne.tsx', reason: 'Sahne kontrolü (mevcut)' },
  { file: '/src/features/parent-portal/components/galeri-karti.tsx', reason: 'Galeri önizleme (mevcut)' },
  { file: '/src/features/settings/components/settings-shell.tsx', reason: 'Bölüm listesi (G55)' },
  { file: '/src/features/teacher-portal/components/konusma-listesi.tsx', reason: 'Konuşma satırı (mevcut)' },
  { file: '/src/routes/auth/invite.tsx', reason: 'Etkileşimsiz yardımcı alan (dosya içi yorum)' },
  { file: '/src/routes/auth/reset-password.tsx', reason: 'Etkileşimsiz yardımcı alan (dosya içi yorum)' },
];
function hamIhlal(rule: RegExp): string[] {
  return ALL_FILES.filter((f) => {
    if (f.startsWith('/src/components/ui/')) return false;
    if (HAM_ETKILESIM_ISTISNALARI.some((e) => e.file === f)) return false;
    // Yorumlardaki anmalar sayılmaz: blok yorumlar ({/* */} dahil) + satır yorumları sökülür.
    const kod = ALL_SOURCES[f].replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    return rule.test(kod);
  });
}
describe('ham etkileşim öğesi bekçisi (G56 — §9.4 "yalnız components/ui")', () => {
  it('ham <button> yok', () => { expect(hamIhlal(RAW_BUTTON)).toEqual([]); });
  it('ham <input> yok', () => { expect(hamIhlal(RAW_INPUT)).toEqual([]); });
  it('istisna listesi bayat değil (her istisna hâlâ ham öğe içeriyor)', () => {
    const bayat = HAM_ETKILESIM_ISTISNALARI.filter((e) => {
      const src = ALL_SOURCES[e.file];
      return !src || !(RAW_BUTTON.test(src) || RAW_INPUT.test(src));
    });
    expect(bayat).toEqual([]);
  });
});
```
İstisna listesi Sonnet tarafından **gerçek grep ile** doğrulanır: ilk koşuda kırmızı çıkan
dosya varsa ya düzeltilir (bu görevde yalnız `sihirbaz-adimlari`/`login`) ya da listeye
gerekçesiyle eklenir; listeye eklenen her dosyada mevcut bir gerekçe yorumu olmalı (yoksa
tek satır yorum eklenir — o dosyalar bu görevin kapsamına GİRMEZ, raporda `engeller`).

- [ ] **Step 7: Mutasyon kanıtı** — geçici olarak `login.tsx`'e `<button>` ekle → test kırmızı;
  geri al → yeşil. Komut + çıktı özeti raporda.

**Kabul:** (a) `grep -rn ">Vazgeç<\|>Yükleniyor<\|(zorunlu)</span>\|baslik=\"KVKK" apps/web/src` = 0;
(b) `tests/ui`, `tests/features/prereg*`, `tests/routes/login*` yeşil; (c) design-guard yeni 3 test
yeşil + mutasyon kanıtı; (d) `npx tsc --noEmit` temiz; (e) `sihirbaz-adimlari.tsx` ve `login.tsx`'te
`<button` = 0.

### Task 4 (Sonnet-B): İç içe `<form>` (ChildForm ⊃ HealthCardForm)

**Files:**
- Modify: `apps/web/src/features/children/components/health-card.tsx:254, 399-402`
- Test: `apps/web/tests/features/child-form.test.tsx` (yeni test), mevcut sağlık testleri

**Interfaces:** `HealthCard` prop imzası DEĞİŞMEZ (`{ childId }`).

- [ ] **Step 1: Kırmızı test — DOM'da iç içe form yok**

`child-form.test.tsx` sonuna:
```tsx
  it('Sağlık kartı çocuk formunun içinde ikinci bir <form> açmaz (G56 — validateDOMNesting)', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockedFetchHealthProfile.mockResolvedValue(EMPTY_HEALTH_PROFILE);
    mockedFetchChildConsents.mockResolvedValue([]);
    renderChildForm(
      <ChildForm
        classOptions={[]}
        submitLabel="Kaydet"
        submitting={false}
        onSubmit={vi.fn()}
        defaultValues={gecerliDegerler()}
        childId="child-1"
      />,
    );
    await screen.findByLabelText(HEALTH_METIN.alanlar.bloodType.etiket); // sağlık kartı monte oldu
    expect(document.querySelectorAll('form').length).toBe(1);
    expect(consoleError.mock.calls.some((c) => String(c[0]).includes('validateDOMNesting'))).toBe(false);
    consoleError.mockRestore();
  });
```
`renderChildForm`, `gecerliDegerler`, `mockedFetchHealthProfile`, `mockedFetchChildConsents` dosyada
zaten var (`:35-60`, `:297-330` describe'ı) — yeni test AYNI describe'a eklenir.

- [ ] **Step 2: Kırmızıyı gör** — `npx vitest run tests/features/child-form.test.tsx -t "ikinci bir"` → FAIL (2 form).

- [ ] **Step 3: `HealthCardForm` sarmalayıcısını `<form>`'dan `<div>`'e çevir**

`health-card.tsx:254`:
```tsx
    <div
      role="group"
      aria-label={HEALTH_METIN.baslik}
      className="flex flex-col gap-4"
      onKeyDown={(e) => {
        // Enter, dış ChildForm'u DEĞİL sağlık kartını kaydeder (eski <form> davranışı korunur).
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
          e.preventDefault();
          void handleSubmit();
        }
      }}
    >
```
`:399` → `<Button type="button" onClick={() => void handleSubmit()} disabled={!rizaVar}
loading={saveMutation.isPending} className="self-start">`; `:402` `</form>` → `</div>`.
`aria-label={HEALTH_METIN.baslik}` (`health/messages.ts:13` 'Sağlık Bilgileri') — yeni gömülü metin YOK.

- [ ] **Step 4: Yeşili gör + regresyon**

```bash
npx vitest run tests/features/child-form.test.tsx tests/features/health-api.test.ts
```
Beklenen: tümü yeşil; sağlık kaydet düğmesi testi (varsa) `type="button"` ile de çalışır.

**Kabul:** (a) yeni test yeşil, mutasyon (div→form geri) kırmızı; (b) `document.querySelectorAll('form')`
= 1; (c) sağlık kartı Kaydet düğmesi `saveHealthProfile`'ı çağırmaya devam eder (mevcut test);
(d) `npx tsc --noEmit` temiz; (e) dış çocuk formu submit'i sağlık RPC'sini TETİKLEMEZ (mevcut
`onSubmit` testleri yeşil).

**Dalga 2 çıkış kapısı (Fable):** lint · build · `check:bundle` · commit
`refactor(g56): ui kataloğu, ham buton bekçisi ve iç içe form düzeltmesi`.

---

## Dalga 3 — G55 kalanları ‖ yorum/doküman senkronu

### Task 5 (Sonnet-A): G55 §6 kalanları

**Files:**
- Modify: `apps/web/src/routes/settings/abonelik/destek.tsx:91-104`
- Modify: `apps/web/src/routes/settings/kayit/kvkk.tsx:141-146`
- Modify: `apps/web/tests/routes/settings-attendance-alerts.test.tsx:22`, `settings-privacy.test.tsx:19`
- Modify: `apps/web/src/components/layout/nav-items.ts:170-176` (yorum), `apps/web/src/features/privacy/api.ts:673`, `apps/web/src/features/privacy/messages.ts:338` (yorum)
- Modify: `supabase/tests/database/43_role_can.sql:36,39` (mesaj biçemi)
- Test: `tests/routes/settings-support.test.tsx`, `settings-privacy.test.tsx`, `settings-attendance-alerts.test.tsx`

- [ ] **Step 1: Destek başlık şeridi mobilde alt alta**

`destek.tsx:91`: `<CardHeader className="flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">`;
`:96` düğme sarmalayıcısı `className="flex flex-wrap items-center gap-2 sm:justify-end"`.
Kanıt: Playwright MCP ile `/settings/abonelik/destek` 375px görüntüsü (düğme metni tek satır,
taşma yok) — MCP yoksa `settings-support.test.tsx`'te sınıf assert'i (`toHaveClass('flex-col')`).

- [ ] **Step 2: KVKK "Bu sayfada" — tarihçe çıpası yalnız çocuk seçiliyken**

`kvkk.tsx:143-146` `useMemo` süzgecine ikinci koşul:
```ts
    () => KVKK_BU_SAYFADA_BOLUMLERI.filter(
      (b) => (b.id !== 'ayar-erisim-kayitlari' || denetimYetkili) && (b.id !== 'ayar-riza-tarihcesi' || Boolean(childId)),
    ),
    [denetimYetkili, childId],
```
`childId` state'i `:149`'da tanımlı — `useMemo` bu satırın ALTINA taşınır (hoisting yok).
Yorumdaki "yalnız bu tek id filtrelenir" cümlesi "iki id" olarak güncellenir.
Test: `settings-privacy.test.tsx`'e "çocuk seçilmeden Bu sayfada listesinde Tarihçe yok, seçilince var".

- [ ] **Step 3: `configure({ defaultHidden: true })` kaldır (2 test)**

İki dosyada satır silinir; kırmızıya düşen her `getByRole` için katlı bölüm önce açılır:
```ts
await user.click(screen.getByRole('button', { name: PRIVACY_METIN.tarihce.baslik, expanded: false }));
```
(`KatlanirBolum` başlık düğmesi `aria-expanded` taşır — `katlanir-bolum.tsx`). Alternatif
`{ hidden: true }` seçeneği yalnız gerçekten gizli-ama-DOM'da olması gereken öğeler için.

- [ ] **Step 4: Bayat yorumlar (3 dosya, yalnız yorum)**

- `nav-items.ts:172` "izinle süzülen SettingsTabs şeridinde" → "G55 ile beş grup rotası
  (`/settings/<grup>`), SettingsShell bölüm listesi (SettingsTabs G55 Dalga 2'de SİLİNDİ)".
- `privacy/api.ts:673` ve `privacy/messages.ts:338` "(yalnız owner, org.privacy)" →
  "(`org.audit` — yalnız owner; G55 KARAR-022)".

- [ ] **Step 5: pgTAP mesaj biçemi** — `43_role_can.sql:36` `GECER` → `geçer`, `:39`
  "- G55 KARAR-022" tutarlı Türkçe; `select plan(N)` DEĞİŞMEZ.
  `npx -y supabase@2.116.0 test db --file 43_role_can.sql` (ya da tam `test db`) yeşil.

**Kabul:** (a) `grep -n "defaultHidden" apps/web/tests` = 0; (b) üç test dosyası yeşil; (c) 375px
kanıtı ya da sınıf assert'i; (d) `grep -n "GECER" supabase/tests/database/43_role_can.sql` = 0 +
pgTAP yeşil; (e) yorum diff'leri gövde satırı içermez; (f) `npx tsc --noEmit` temiz.

### Task 6 (Sonnet-B): Bayat yorumlar + doküman senkronu + audit-katalog bekçisi

**Files:**
- Modify: `apps/web/src/components/layout/topbar.tsx:72-76` (yorum)
- Modify: `supabase/functions/lottery-verify/index.ts:244-245` (yorum)
- Modify: `teknik-mimari.md` §7.2c (1805-1832 katalog listesi), `:3096`, `:3153`, `:6296`, `:6299`, §7.2 sağlık RPC notu
- Create: `apps/web/tests/shared/audit-katalog-dokuman-paritesi.test.ts`
- Test: yeni test + `tests/shared/audit-actions.test.ts` (mevcut)

- [ ] **Step 1: `topbar.tsx:72-76`** — "Bundle marjı DAR (ölçüldü: 249.46/250 KB)" →
  "Bundle bütçesi 260 KB (§10.4b); bu yorum yazıldığında marj dardı (2026-08), ikon kararı
  korunuyor". Gövde değişmez.

- [ ] **Step 2: `lottery-verify/index.ts:244-245`** — "≥ 10" → "≥ RATE.takipFail.limit (30)",
  "(takipDeneme:{ip}, 240, 600)" → "(takipDeneme:{ip}, RATE.takipDeneme.limit = 600, pencere)".
  Gerçek değerler dosyadaki `RATE` sabitinden okunur; yorum o sabite atıf yapar.

- [ ] **Step 3: `teknik-mimari.md` üç düzeltme**
  - `:3096` ve `:3153` `/on-kayit/:kod` → `/on-kayit?kod=…` (gerçek rota `routes/router.tsx:638-639`; kod query-param).
  - `:6296` G29 satırı "denetim raporu HENÜZ YOK (P-7)" → "`docs/audit/29-toplu-entegrasyon-push.md`";
    `:6299` G32 → "`docs/audit/32-mfa-istege-bagli.md`" (ikisi de mevcut).
  - §7.2 sağlık RPC'si için tek not (mevcut `get_child_health_summary` anlatımının sonuna):
    "Kanonik tanım `20260822110000_g26_erisim_log_okuma.sql`; `20260805170000`/`20260808150000`/
    `20260812130000` içindeki eski gövdeler migration sırası gereği ezilir (append-only, dokunulmaz)."

- [ ] **Step 4: §7.2c katalogunu koda eşitle (33 eksik anahtar)**

Listeye (alfabetik değil, aile bazında sona) eklenecekler:
`attendance_alert.cancelled · attendance_alert_rules.updated · attendance_alert_template.updated ·
bulletin.saved · bulletin.published · bulletin.deleted · bulletin.photo_uploaded ·
bulletin.photo_deleted · bulletin_settings.updated · child_guardian.court_document_updated ·
document_catalog.updated · driver.saved · driver.status_changed · driver.photo_updated ·
driver.route_assigned · driver.route_unassigned · driver.national_id_viewed ·
driver_document.updated · health.viewed · income.saved · income.deleted ·
invitation.platform_resent · legal_text.published · member.2fa_reset ·
member.2fa_recovery_used · prereg.settings_saved · prereg.submitted · prereg.promoted ·
prereg.rejected · receipt.submitted · receipt.resolved · retention.policy_updated ·
security.password_reset_requested`.
`:1900-1910` "NOT (kapsam dışı bulgu … senkron OLMADIĞI)" paragrafı → "REVİZYON 2026-09-09 — G56:
liste `packages/shared/src/audit-actions.ts` ile eşitlendi; parite bekçisi
`apps/web/tests/shared/audit-katalog-dokuman-paritesi.test.ts`."

- [ ] **Step 5: Parite bekçisi (kırmızı → yeşil)**

```ts
// apps/web/tests/shared/audit-katalog-dokuman-paritesi.test.ts — G56 Dalga 3:
// teknik-mimari.md §7.2c metin kataloğu ↔ AUDIT_ACTIONS küme eşitliği.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { AUDIT_ACTIONS } from '@shared/audit-actions';

const DOKUMAN = fileURLToPath(new URL('../../../../teknik-mimari.md', import.meta.url));

function dokumanKatalogu(): Set<string> {
  const metin = readFileSync(DOKUMAN, 'utf8');
  const basla = metin.indexOf('### 7.2c');
  const bolum = metin.slice(basla, basla + 8000);
  const m = /Katalog:\s*`([\s\S]*?)`\s*—/.exec(bolum);
  if (!m) throw new Error('§7.2c "Katalog:" bloğu bulunamadı');
  return new Set(m[1].split('·').map((s) => s.replace(/\s+/g, '')).filter(Boolean));
}

describe('audit kataloğu ↔ teknik-mimari §7.2c paritesi', () => {
  it('kodda olup dokümanda olmayan anahtar yok', () => {
    const dok = dokumanKatalogu();
    expect([...AUDIT_ACTIONS].filter((a) => !dok.has(a))).toEqual([]);
  });
  it('dokümanda olup kodda olmayan anahtar yok', () => {
    const kod = new Set<string>(AUDIT_ACTIONS);
    expect([...dokumanKatalogu()].filter((a) => !kod.has(a))).toEqual([]);
  });
});
```
Önce Step 4 YAPILMADAN koş → 33 eksik ile kırmızı (kanıt); Step 4 sonrası yeşil.
`tests/shared/` dizini yoksa mevcut `audit-actions.test.ts`'in yanına konur (yolu raporda).

**Kabul:** (a) yeni bekçi yeşil + Step-4-öncesi kırmızı çıktısı raporda; (b) `grep -n "on-kayit/:kod"
teknik-mimari.md` = 0; (c) `grep -n "HENÜZ YOK (P-7)" teknik-mimari.md` = 0; (d) `git diff`
`topbar.tsx`/`lottery-verify/index.ts` yalnız yorum satırları; (e) `npx vitest run tests/shared`
yeşil; (f) `npx -y deno@2.9.6 check supabase/functions/lottery-verify/index.ts` temiz.

**Dalga 3 çıkış kapısı (Fable):** lint · build · pgTAP 43 · commit
`docs(g56): G55 kalanları, bayat yorumlar, §7.2c audit kataloğu paritesi`.

---

## Kapanış (Fable)

- [ ] `npm run test` tam süit · `npm run build` · `check:bundle` · `npm run lint` · pgTAP tam.
- [ ] Kök artıkları (`--match/`, `80_g30/`, `773`) — kullanıcı onayı sonrası silinir (Write/Edit
  aracı değil, `Remove-Item`; öncesi `ls -la` kanıtı).
- [ ] `docs/audit/56-hijyen-paketi.md` kapanış raporu + yol haritası Faz 1 satırı "KAPANDI".
- [ ] Hafıza: `kalan-isler-yol-haritasi.md` Faz 1 durumu.

## Self-review notu

- Spec kapsamı: yol haritası Faz 1'in 1.1-1.8 maddeleri Task 1-6'ya eşlendi; 1.6'nın
  `katlanir-bolum.tsx` yorumu incelemede DOĞRU bulundu (yorum "localStorage YOK" diyor) — plana
  alınmadı; 1.7'nin migration dosyalarına yorum ekleme fikri append-only kuralı gereği
  `teknik-mimari.md` notuna çevrildi; 1.9/1.10 Fable'ın işi.
- Tip tutarlılığı: `uiGirisYap`/`sifreAlani` (Task 1) yalnız e2e'de; `UI_METIN` (Task 3) yalnız
  `components/ui` içinde; `HAM_ETKILESIM_ISTISNALARI` Task 3'e özel. Dalga içi dosya kümeleri
  ayrık: D1 (e2e ‖ functions+workflow), D2 (ui+prereg+login+design-guard ‖ children/health-card
  +child-form.test), D3 (destek/kvkk/2 test/nav-items/privacy yorum/43_role_can ‖ topbar/
  lottery-verify/teknik-mimari/yeni test).
