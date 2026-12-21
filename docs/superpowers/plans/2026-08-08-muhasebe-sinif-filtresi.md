# Muhasebede Sınıf Filtresi (G04) — Uygulama Planı

> **KAPANIŞ ŞERHİ 2026-08-21:** Bu belgedeki "G03" / "G04" adlandırması ve
> `feat/g03-muhasebe-rolu` / `feat/g04-muhasebe-sinif-filtresi` dal adları 2026-08-08 tarihli
> KENDİ iç numaralandırmasıdır — `docs/gorev-kartlari/G03-metin-envanteri.md` ve
> `G04-buton-envanteri.md` kartlarıyla İLGİSİZDİR (numara çakışması). İş UYGULANDI ve canlıdadır;
> dal adları 2026-08-20 dal politikasıyla artık tarihsel kayıttır. Gövde DEĞİŞMEDİ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aidatlar (/fees) sayfasındaki sınıf filtresinin açılır listesi muhasebe rolünde
roster RPC'sinden (`accounting_children_list`) türetilen seçeneklerle dolar; süzme
mekanizması (G03 Görev 13) zaten çalıştığından başka hiçbir şey değişmez.

**Architecture:** Saf bir yardımcı (`muhasebeSinifSecenekleri`) roster satırlarından tekil
sınıf listesi çıkarır; rota, rol accounting ise seçenek kaynağını bu yardımcıya çevirir ve
`classes` sorgusunu hiç atmaz. Veritabanı/migration DEĞİŞMEZ.

**Tech Stack:** React 19 + TanStack Query + Radix Select (components/ui) · vitest · Playwright.

**Spec:** `docs/superpowers/specs/2026-08-08-muhasebe-sinif-filtresi-design.md`

## Global Constraints

- Veritabanına DOKUNULMAZ: migration yok, RPC/RLS değişikliği yok, seed değişikliği yok.
- Diğer rollerin (owner/admin/teacher) davranışı BİREBİR korunur: seçenek kaynağı
  `fetchClasses`, `!inner` embed stratejisi, satır rozeti (`classById`) aynı kalır.
- Muhasebede satır rozeti GÖRÜNMEZ kalır (kullanıcı kararı — spec §0); `classById`
  muhasebede boş kalmaya devam eder.
- Yeni i18n metni YOK (mevcut `FEES_METIN.faturalar.filtre.sinif` = 'Sınıf' /
  `sinifTumu` = 'Tüm sınıflar' kullanılır). Ham/hardcoded UI metni yasak.
- Yeni bağımlılık YOK. Ham `<button>`/`<input>`/hex renk yasak (design-guard).
- Roster çağrısı MEVCUT queryKey `['muhasebe-ogrenciler', orgId]` üzerinden paylaşılır
  (`features/fees/api.ts:muhasebeRosterKey` ile aynı) — yeni bir key AÇILMAZ.
- Commit: Türkçe gövde, tip yalnız `feat|fix|docs|test|refactor|chore`, trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`. Push YOK.
- Kapsam: YALNIZ aşağıdaki dosyalar. `CLAUDE.md`, `docs/gorev-kartlari/` asla stage edilmez.

---

### Görev 1: `muhasebeSinifSecenekleri` yardımcısı + birim test

**Files:**
- Modify: `apps/web/src/features/children/muhasebe-api.ts`
- Test (create): `apps/web/tests/features/muhasebe-api.test.ts`

**Interfaces:**
- Consumes: mevcut `MuhasebeOgrenciSatiri` (bu görevde `class_id` alanı eklenir; RPC
  kolonu 20260808200000 migration'ından beri zaten dönüyor — yalnız TS tipi eksik).
- Produces: `muhasebeSinifSecenekleri(rows: MuhasebeOgrenciSatiri[]): { id: string; name: string }[]`
  — Görev 2 bu imzayı ve `useMuhasebeOgrencileri(orgId: string | undefined)`'ı kullanır.

- [ ] **Adım 1: Başarısız testi yaz**

`apps/web/tests/features/muhasebe-api.test.ts` (yeni dosya; `tests/features/classes-api.test.ts`
emsali — feature api modülü vitest'te doğrudan import edilebilir, supabase istemcisi
test setup'ında sorunsuz yüklenir; bu test yalnız SAF fonksiyonu çağırır, ağ yok):

```ts
import { describe, expect, it } from 'vitest';
import {
  muhasebeSinifSecenekleri,
  type MuhasebeOgrenciSatiri,
} from '../../src/features/children/muhasebe-api';

// G04 — muhasebede sınıf filtresi seçenekleri roster'dan türetilir (spec §2.1).
function satir(classId: string | null, className: string | null): MuhasebeOgrenciSatiri {
  return {
    child_id: `cocuk-${Math.random().toString(36).slice(2)}`,
    full_name: 'Deneme Öğrenci',
    class_id: classId,
    class_name: className,
    guardian_name: null,
    guardian_phone: null,
    guardian_email: null,
  };
}

describe('muhasebeSinifSecenekleri', () => {
  it('tekilleştirir, sınıfsız satırı ayıklar, Türkçe alfabeye göre sıralar', () => {
    const rows = [
      satir('sinif-2', 'Lale'),
      satir('sinif-1', 'Çınar'), // naif sortta Ç (U+00C7) L'den SONRA gelirdi — locale kanıtı
      satir('sinif-2', 'Lale'),
      satir(null, null),
    ];
    expect(muhasebeSinifSecenekleri(rows)).toEqual([
      { id: 'sinif-1', name: 'Çınar' },
      { id: 'sinif-2', name: 'Lale' },
    ]);
  });

  it('class_id dolu ama class_name null ise satırı atlar', () => {
    expect(muhasebeSinifSecenekleri([satir('sinif-3', null)])).toEqual([]);
  });

  it('boş girdi ile boş dizi döner', () => {
    expect(muhasebeSinifSecenekleri([])).toEqual([]);
  });
});
```

- [ ] **Adım 2: Testin BAŞARISIZ olduğunu gör**

Çalıştır (apps/web içinde): `npm run test -- tests/features/muhasebe-api.test.ts`
Beklenen: FAIL — `muhasebeSinifSecenekleri` export edilmiyor (ve `class_id` tipte yok).

- [ ] **Adım 3: Uygula**

`apps/web/src/features/children/muhasebe-api.ts`:

(a) `MuhasebeOgrenciSatiri` arayüzüne, `full_name` satırının ALTINA ekle:

```ts
  class_id: string | null;
```

(b) Dosya sonuna ekle:

```ts
// G04 — /fees sınıf filtresinin muhasebe seçenek kaynağı (spec §2.1):
// accounting `classes` tablosunu RLS gereği OKUYAMAZ; tekil sınıf listesi
// roster satırlarından türetilir. class_id VEYA class_name null ise satır
// atlanır (sınıfsız öğrenci seçenek üretmez — faturaları "Tümü"nde görünür,
// yönetici davranışıyla aynı). İlk görülen ad kazanır; Türkçe locale sırası.
export function muhasebeSinifSecenekleri(
  rows: MuhasebeOgrenciSatiri[],
): { id: string; name: string }[] {
  const tekil = new Map<string, string>();
  for (const row of rows) {
    if (row.class_id === null || row.class_name === null) continue;
    if (!tekil.has(row.class_id)) tekil.set(row.class_id, row.class_name);
  }
  return [...tekil.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}
```

- [ ] **Adım 4: Testin GEÇTİĞİNİ gör**

Çalıştır: `npm run test -- tests/features/muhasebe-api.test.ts`
Beklenen: PASS (3 test).

- [ ] **Adım 5: Commit**

```bash
git add apps/web/src/features/children/muhasebe-api.ts apps/web/tests/features/muhasebe-api.test.ts
git commit  # mesaj: "feat(muhasebe): sınıf-seçenekleri yardımcısı — roster-türevi tekil liste" + Türkçe gövde + trailer
```

---

### Görev 2: /fees rota bağlaması + E2E doğrulama

**Files:**
- Modify: `apps/web/src/routes/fees/index.tsx`
- Modify: `apps/web/e2e/muhasebe.spec.ts` (mevcut `/fees` adımının HEMEN ARKASINA yeni step)

**Interfaces:**
- Consumes: Görev 1'in `muhasebeSinifSecenekleri` + mevcut `useMuhasebeOgrencileri(orgId: string | undefined)`
  (`enabled: Boolean(orgId)` — undefined verilince sorgu HİÇ çalışmaz).
- Produces: yok (yaprak değişiklik).

- [ ] **Adım 1: Rotayı bağla**

`apps/web/src/routes/fees/index.tsx`:

(a) Import bloğuna (`classKeys, fetchClasses` satırının altına) ekle:

```ts
import { muhasebeSinifSecenekleri, useMuhasebeOgrencileri } from '../../features/children/muhasebe-api';
```

(b) `classesQuery`'nin `enabled` satırını değiştir (muhasebede boşuna istek atılmasın):

```ts
    enabled: yetkili && Boolean(orgId) && ozellikVar && !isAccounting,
```

(c) `const classById = ...` satırının ALTINA ekle (hook koşulsuz çağrılır — koşul
yalnız argümanda; queryKey fetchInvoicesPage'in roster'ıyla AYNI olduğundan önbellek
paylaşılır, ek istek doğmaz):

```ts
  // G04 (spec §2.2) — muhasebede seçenek kaynağı roster; classById BİLEREK
  // boş kalır (rozet görünmez — kullanıcı kararı, spec §0).
  const rosterQuery = useMuhasebeOgrencileri(yetkili && ozellikVar && isAccounting ? orgId : undefined);
  const sinifSecenekleri = isAccounting
    ? muhasebeSinifSecenekleri(rosterQuery.data ?? [])
    : classes.map((sinif) => ({ id: sinif.id, name: sinif.name }));
```

(d) Select seçenek döngüsünü değiştir — `{classes.map((sinif) => (` yerine:

```tsx
              {sinifSecenekleri.map((sinif) => (
```

(Döngü gövdesi `sinif.id`/`sinif.name` kullandığından İÇERİĞİ DEĞİŞMEZ.)

- [ ] **Adım 2: Birim + build doğrulaması**

Çalıştır (apps/web): `npm run test` → tüm suite PASS (fees-plans/sidebar dahil regresyon yok);
`npm run build` → exit 0; `npm run lint` → temiz.

- [ ] **Adım 3: E2E adımını ekle**

`apps/web/e2e/muhasebe.spec.ts` — mevcut `'/fees — fatura tablosu veriyle …'` step'inin
KAPANIŞINDAN hemen sonra yeni step (seed kanıtı: sınıflar Papatya=Elif+Can, Lale=Zeynep;
faturalar YALNIZ Elif'te, 3 adet — bu yüzden Papatya→3 satır, Lale→boş-durum deterministik):

```ts
  await test.step('/fees — sınıf filtresi muhasebede işlevsel (G04)', async () => {
    // Seçenekler roster-türevi (classes tablosu accounting'e RLS-kapalı) —
    // Türkçe sırayla Lale, Papatya. Trigger aria-label = 'Sınıf' (FEES_METIN).
    await page.getByLabel('Sınıf').click();
    await expect(page.getByRole('option', { name: 'Lale' })).toBeVisible();
    await page.getByRole('option', { name: 'Papatya' }).click();
    await expect(page.locator('table').locator('tr', { hasText: 'Elif Demir' })).toHaveCount(3);

    // Lale'de fatura yok → boş-durum (EmptyState) — süzme gerçekten çalışıyor kanıtı.
    await page.getByLabel('Sınıf').click();
    await page.getByRole('option', { name: 'Lale' }).click();
    await expect(page.getByText('Henüz fatura yok')).toBeVisible();
    await expect(page.locator('table')).toHaveCount(0);

    // Sonraki step'ler filtresiz duruma güvenmesin diye geri al.
    await page.getByLabel('Sınıf').click();
    await page.getByRole('option', { name: 'Tüm sınıflar' }).click();
    await expect(page.locator('table').locator('tr', { hasText: 'Elif Demir' })).toHaveCount(3);
  });
```

- [ ] **Adım 4: E2E'yi çalıştır**

Önce yerel Supabase ayakta ve seed yüklü olmalı (repo kökünde `npx supabase db reset`;
zaten ayaktaysa reset yeter). Sonra (apps/web): `npm run test:e2e -- muhasebe.spec.ts`
Beklenen: PASS (spec'teki TÜM step'ler — yeni step dahil).

- [ ] **Adım 5: Commit**

```bash
git add apps/web/src/routes/fees/index.tsx apps/web/e2e/muhasebe.spec.ts
git commit  # mesaj: "feat(muhasebe): /fees sınıf filtresi muhasebede işlevsel — roster-türevi seçenekler" + Türkçe gövde + trailer
```
