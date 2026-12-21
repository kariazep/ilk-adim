# SaaS Aşama 0–2: Kurulum + Veri Modeli Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Çok kiracılı SaaS ürününün monorepo iskeletini, CI/CD hattını ve TAM veri modelini (platform + domain + aidat + kura; RLS + kiracı izolasyon testleriyle) kurmak — teknik-mimari.md Aşama 0, 1, 2.

**Architecture:** Aynı repoda monorepo: `apps/web` (React 19 + Vite + Tailwind v4 SPA), `packages/shared` (ortak TS modülleri, alias ile tüketilir), `supabase/` (migrations + pgTAP testleri). Eski uygulama repo kökünde DONDURULMUŞ — kök dosyalarına DOKUNULMAZ. Tüm geliştirme lokal Supabase stack'iyle (Docker); bulut hesapları yalnız aşama-kapanış deploy'u için gerekir.

**Tech Stack:** TypeScript strict · React 19 + Vite · Tailwind v4 · Vitest · Supabase CLI (npx) · Postgres RLS · pgTAP (`supabase test db`) · GitHub Actions · Netlify (yeni site)

## Global Constraints

- **Kaynak spec:** `teknik-mimari.md` (repo kökü) — çelişkide spec kazanır. Karar kaydı: `docs/superpowers/specs/2026-07-27-saas-pivot-design.md`.
- **ESKİ UYGULAMAYA DOKUNMA:** kök `src/`, `server.ts`, kök `package.json`, kök config'ler, `docs/arsiv/eski-uygulama/STYLE_GUIDE.md` vb. DEĞİŞTİRİLMEZ (tek istisna: kök `.gitignore`'a satır EKLEME serbest; `CLAUDE.md` yalnız Görev 11'de). npm workspaces KULLANILMAZ (kök package.json'a dokunmamak için) — `packages/shared` tsconfig/vite alias ile tüketilir.
- **Push politikası:** aşama içinde YALNIZ yerel commit; push/PR yalnız Görev 12'de (kontrolör). `main`/`dev`'e direkt push yok.
- **Dal:** çalışma dalı `feat/asama-0-2` (Görev 1'de `main`'den açılan `dev`'den türetilir).
- **Commit:** Türkçe, Conventional Commits (`feat:`, `test:`, `chore:`, `docs:`) + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- **TypeScript `strict: true`; `any` yasak.**
- **Her domain tablosunda:** ilk kolon `organization_id uuid not null references organizations(id) on delete cascade` + RLS AÇIK + `organization_id` index + kiracı izolasyon pgTAP testi. RLS'i kapalı tablo görev-bitmiş sayılmaz.
- **Yetki matrisi çakışma kararı:** teknik-mimari.md §4.3'teki `children_insert` ÖRNEĞİ teacher içerir ama §5.2 matrisi teacher'a çocuk ekleme/düzenleme vermez — **§5.2 matrisi bağlayıcıdır** (children yazma: yalnız owner/admin). Aidat + kura + davet + üyelik yazmaları client'a KAPALI (Edge Function'lar sonraki aşamalarda; şimdilik yazma policy'si tanımlanmaz).
- **Ham stil yasağı:** iskelet aşamasında `apps/web`'de ham hex renk / rastgele ölçü yazılmaz (token'lar Aşama 4'te gelecek; şimdilik stil minimal tutulur).
- **SQL üslubu:** küçük harf; para `numeric(12,2)`; zaman `timestamptz`; soft delete `deleted_at`.
- 🔒 işaretli adımlar KULLANICI adımıdır — ajan yapamaz; Görev 12 kontrol listesinde toplanır.

## Dosya Yapısı (bu planın ürettiği)

```
apps/web/                      # yeni ürün iskeleti
  package.json  vite.config.ts  tsconfig.json  eslint.config.js
  netlify.toml  index.html
  src/main.tsx  src/App.tsx  src/styles/app.css
  tests/shared-alias.test.ts
packages/shared/src/roles.ts   # ilk gerçek ortak modül
supabase/
  config.toml                  # supabase init çıktısı
  migrations/<ts>_platform.sql
  migrations/<ts>_domain_core.sql
  migrations/<ts>_operations.sql
  migrations/<ts>_fees.sql
  migrations/<ts>_lottery.sql
  seed.sql
  tests/database/01_platform.sql … 05_lottery.sql
.github/workflows/ci.yml  deploy.yml
CLAUDE.md                      # yeniden yazım (Görev 11)
docs/superpowers/checklists/2026-07-27-asama0-kullanici-adimlari.md
```

---

### Görev 1: Git zemini + monorepo iskeleti (apps/web "Merhaba")

**Files:**
- Create: `apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/tsconfig.json`, `apps/web/index.html`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/styles/app.css`, `apps/web/eslint.config.js`, `apps/web/netlify.toml`
- Modify: kök `.gitignore` (yalnız satır ekleme)

**Interfaces:**
- Produces: `apps/web` içinde çalışan `npm run dev/build/typecheck/lint`; `@shared/*` alias'ı (Görev 2 tüketir); `dev` ve `feat/asama-0-2` dalları (tüm görevler bu dalda çalışır).

- [ ] **Step 1: Dalları aç**

`dev`, `main`'den DEĞİL mevcut daldan (`claude/preschool-security-audit-oo0pkj`) türetilir —
pivot dokümanları (teknik-mimari.md, spec, bu plan) yalnız bu dalda yerel commit'li; main'de
henüz yok. (Bu dal = main + 3 doküman commit'i; kod farkı yok.)

```bash
cd /e/Proje/Kayıt
git checkout claude/preschool-security-audit-oo0pkj
git checkout -b dev
git checkout -b feat/asama-0-2
```
Beklenti: `git branch --show-current` → `feat/asama-0-2`; `git log --oneline -1` teknik-mimari
plan commit'ini (veya sonrasını) gösterir. PUSH YOK.

- [ ] **Step 2: Klasörler + package.json**

`apps/web/package.json`:
```json
{
  "name": "@anaokulu/web",
  "private": true,
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "test": "vitest run"
  }
}
```

- [ ] **Step 3: Bağımlılıkları kur** (sürümleri lockfile sabitler)

```bash
cd apps/web
npm install react react-dom
npm install -D typescript vite @vitejs/plugin-react tailwindcss @tailwindcss/vite \
  eslint @eslint/js typescript-eslint vitest @types/react @types/react-dom
```

- [ ] **Step 4: Config dosyaları**

`apps/web/vite.config.ts`:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@shared': path.resolve(__dirname, '../../packages/shared/src') },
  },
});
```

`apps/web/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["vite/client"],
    "baseUrl": ".",
    "paths": { "@shared/*": ["../../packages/shared/src/*"] }
  },
  "include": ["src", "tests", "../../packages/shared/src"]
}
```

`apps/web/eslint.config.js`:
```js
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } }
);
```

`apps/web/index.html`:
```html
<!doctype html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Anaokulu Yönetim Platformu</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`apps/web/src/styles/app.css`:
```css
@import "tailwindcss";
/* Token'lar Aşama 4'te teknik-mimari.md §9.2'ye göre eklenecek — buraya ham renk YAZMA. */
```

`apps/web/src/main.tsx`:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

`apps/web/src/App.tsx`:
```tsx
export default function App() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">Merhaba</h1>
      <p>Anaokulu Yönetim Platformu — iskelet (Aşama 0).</p>
    </main>
  );
}
```

`apps/web/netlify.toml`:
```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

- [ ] **Step 5: Kök .gitignore ekleri** — dosyanın SONUNA ekle (mevcut satırlara dokunma):

```
# --- SaaS monorepo (Aşama 0) ---
apps/web/node_modules/
apps/web/dist/
supabase/.temp/
supabase/.branches/
```

- [ ] **Step 6: Doğrula**

Çalıştır (apps/web içinde): `npm run lint && npm run typecheck && npm run build`
Beklenti: üçü de temiz; `dist/index.html` üretildi.

- [ ] **Step 7: Commit**

```bash
git add apps/web .gitignore
git commit -m "feat: apps/web iskeleti — Vite+React19+Tailwind v4, lint/typecheck/build yeşil"
```
(Trailer'ı ekle — Global Constraints.)

---

### Görev 2: packages/shared ilk modül + Vitest ile alias doğrulama

**Files:**
- Create: `packages/shared/src/roles.ts`, `apps/web/tests/shared-alias.test.ts`

**Interfaces:**
- Produces: `Role` tipi ve `ROLES` sabiti — `import { ROLES, type Role } from '@shared/roles'`. Sonraki aşamalarda usePermission/RLS testleri bu isimleri kullanır.

- [ ] **Step 1: Failing test yaz** — `apps/web/tests/shared-alias.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ROLES, type Role } from '@shared/roles';

describe('packages/shared alias', () => {
  it('rol listesi teknik-mimari.md §5.1 ile birebir', () => {
    expect(ROLES).toEqual(['owner', 'admin', 'teacher', 'parent']);
    const r: Role = 'owner';
    expect(r).toBe('owner');
  });
});
```

- [ ] **Step 2: Testi koş, FAIL gör** — `cd apps/web && npm run test`
Beklenti: FAIL — `Cannot find module '@shared/roles'` (vitest alias'ı henüz bilmiyor + dosya yok).

- [ ] **Step 3: Modülü yaz** — `packages/shared/src/roles.ts`:

```ts
// teknik-mimari.md §5.1 — okul içi roller (platform_admin bir rol DEĞİL, profiles bayrağıdır)
export const ROLES = ['owner', 'admin', 'teacher', 'parent'] as const;
export type Role = (typeof ROLES)[number];
```

Vitest alias'ı: `apps/web/vite.config.ts` zaten `resolve.alias` içeriyor ve vitest bunu okur; `test` bloğu ekle (aynı dosyada `defineConfig` içine):
```ts
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
```
(`import { defineConfig } from 'vitest/config';` olarak import'u değiştir — vitest'in config tipi `test` alanını tanır.)

- [ ] **Step 4: Testi koş, PASS gör** — `npm run test` → 1 passed.

- [ ] **Step 5: Commit**

```bash
git add packages/shared apps/web/tests apps/web/vite.config.ts
git commit -m "feat: packages/shared ilk modül (roles) + @shared alias'ı Vitest ile doğrulandı"
```

---

### Görev 3: CI/CD workflow'ları

**Files:**
- Create: `.github/workflows/saas-ci.yml`, `.github/workflows/saas-deploy.yml`

(DÜZELTME 2026-07-27: `.github/workflows/ci.yml` ESKİ uygulamanın CI'ıdır [main + `claude/**` tetikleyicili, Firestore testleri] — frozen-root gereği DOKUNULMAZ; yeni workflow'lar `saas-` önekiyle eklenir. İçlerindeki workflow/job adı `ci`/`deploy` kalır → branch-protection status check adı (`ci`) değişmez. Bilinen yan etki: dev→main PR/merge'lerinde eski CI de tetiklenir [değişmemiş eski uygulamada yeşil koşar]; eski uygulama arşivlenince workflow kullanıcı kararıyla kaldırılır.)

**Interfaces:**
- Produces: PR'larda `ci` status check (dal korumaları buna bağlanacak — Görev 12 🔒); `main` push'ta deploy. Bu görevde Actions ÇALIŞTIRILMAZ (push yok + kota 2026-08-01'e dek dolu) — yalnız dosyalar yazılır ve YAML lokal doğrulanır.

- [ ] **Step 1: ci.yml yaz**

```yaml
name: ci
on:
  pull_request:
    branches: [dev, main]
    paths-ignore: ['**.md']
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
jobs:
  ci:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    if: github.event.pull_request.draft == false
    defaults:
      run: { working-directory: apps/web }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: apps/web/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test
      # Kiracı izolasyonu merge kapısıdır (teknik-mimari.md §4.4) — pgTAP CI'da koşar:
      - name: Supabase pgTAP (kiracı izolasyonu)
        working-directory: .
        run: |
          npx supabase start
          npx supabase test db
```

(Not — bilinçli sapma: teknik-mimari.md §12.1 şablonunda db testi yoktu; §4.4 "izolasyon testi zorunlu merge kapısı" dediği için ci job'ına eklendi. Tek job kuralı korunuyor.)

- [ ] **Step 2: deploy.yml yaz** — teknik-mimari.md §12.2 AYNEN (dosyadaki blok birebir kopyalanır; `--dir=apps/web/dist` ve `NETLIFY_SITE_ID` yorumu dahil).

- [ ] **Step 3: YAML'ları doğrula**

```bash
cd apps/web && node -e "const yaml=require('js-yaml');const fs=require('fs');['../../.github/workflows/saas-ci.yml','../../.github/workflows/saas-deploy.yml'].forEach(f=>{yaml.load(fs.readFileSync(f,'utf8'));console.log(f,'OK')})"
```
`js-yaml` yoksa önce `npm i -D js-yaml`. Beklenti: iki `OK`. (Güvenlik notu: js-yaml **v4**'te `load()` güvenli varsayılandır — keyfi tip/kod üretmez; parse edilen dosyalar da birinci-taraf workflow'larımızdır.)

- [ ] **Step 4: Commit**

```bash
git add .github apps/web/package.json apps/web/package-lock.json
git commit -m "chore: CI (lint+typecheck+test+pgTAP) ve deploy (main→Netlify) workflow'ları"
```

---

### Görev 4: Supabase yerel stack

**Files:**
- Create: `supabase/config.toml` (init çıktısı; `project_id = "anaokulu"` olarak düzenle)

**Interfaces:**
- Produces: `npx supabase start/stop/db reset/test db` çalışır durumda; migrations klasörü hazır (Görev 5–9 doldurur).

- [ ] **Step 1: Docker kontrolü** — `docker --version`. YOKSA: DUR, rapora `BLOCKED: Docker Desktop gerekli (🔒 kullanıcı kurulumu)` yaz. (Kontrolör kullanıcıya iletir; Görev 5–10 Docker'sız ilerleyemez.)

- [ ] **Step 2: Init** — repo kökünde: `npx supabase init` → `supabase/config.toml` oluşur. `project_id`'yi `"anaokulu"` yap. VS Code/Deno soruları sorarsa hayır de (bayraklar: `--with-vscode-settings=false` destekleniyorsa kullan).

- [ ] **Step 3: Başlat + doğrula** — `npx supabase start` (ilk sefer imaj indirir, dakikalar sürebilir). Ardından `npx supabase status`.
Beklenti: `API URL: http://127.0.0.1:54321` ve `DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres` satırları.

- [ ] **Step 4: Boş test koşusu** — `npx supabase test db`
Beklenti: test dosyası olmadığı için hata değil, "no tests found" benzeri temiz çıkış (çıkış kodu 0 değilse `supabase/tests/database/` klasörünü boş oluştur ve tekrar dene; davranışı rapora not et).

- [ ] **Step 5: Commit**

```bash
git add supabase/config.toml
git commit -m "chore: supabase yerel stack init (project_id=anaokulu)"
```

---

### Görev 5: Platform migration'ı — organizations, profiles, members, invitations, plans, subscriptions (+ RLS + pgTAP)

**Files:**
- Create: `supabase/migrations/<ts>_platform.sql` (`npx supabase migration new platform` ile üret), `supabase/tests/database/01_platform.sql`

**Interfaces:**
- Produces: `public.current_org_ids()`, `public.current_role(org uuid)`, `public.set_updated_at()`, `public.handle_new_user()` fonksiyonları; 6 platform tablosu; `plans` başlangıç satırları (trial/starter/pro/enterprise). Görev 6–9 tabloları `organizations(id)`'ye FK verir ve aynı policy kalıbını kullanır.

- [ ] **Step 1: Failing pgTAP yaz** — `supabase/tests/database/01_platform.sql`:

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- ── Kurulum (postgres rolü; RLS bypass) ─────────────────────────────
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa1-0000-0000-0000-000000000001','authenticated','authenticated','owner-a@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbbbb1-0000-0000-0000-000000000001','authenticated','authenticated','owner-b@test.local');
insert into organizations (id, name, slug) values
  ('11111111-1111-1111-1111-111111111111','Okul A','okul-a-test'),
  ('22222222-2222-2222-2222-222222222222','Okul B','okul-b-test');
insert into organization_members (organization_id, user_id, role) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaa1-0000-0000-0000-000000000001','owner'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbb1-0000-0000-0000-000000000001','owner');
insert into subscriptions (organization_id, plan_code, status, current_period_end) values
  ('11111111-1111-1111-1111-111111111111','trial','trialing', now() + interval '14 days'),
  ('22222222-2222-2222-2222-222222222222','trial','trialing', now() + interval '14 days');

-- ── Yapı ────────────────────────────────────────────────────────────
select has_table('public','organizations','organizations tablosu var');
select has_table('public','subscriptions','subscriptions tablosu var');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='organizations'), true, 'organizations RLS açık');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='organization_members'), true, 'organization_members RLS açık');
select results_eq($$select count(*)::int from plans where is_active$$, array[4], 'plans 4 paket yüklü');

-- ── handle_new_user trigger'ı profil açar ───────────────────────────
select results_eq(
  $$select full_name from profiles where id='aaaaaaa1-0000-0000-0000-000000000001'$$,
  array[''::text], 'auth.users insert → profiles trigger ile açıldı');

-- ── Owner A olarak: yalnız kendi okulunu görür ──────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);

select results_eq($$select count(*)::int from organizations$$, array[1], 'A tek okul görür');
select is_empty($$select id from organizations where id='22222222-2222-2222-2222-222222222222'$$,
  'A, B okulunu GÖREMEZ');
select results_eq($$select count(*)::int from organization_members$$, array[1], 'A yalnız kendi üyeliklerini görür');
select results_eq($$select count(*)::int from subscriptions$$, array[1], 'A yalnız kendi aboneliğini görür');
select is_empty($$select id from subscriptions where organization_id='22222222-2222-2222-2222-222222222222'$$,
  'A, B aboneliğini GÖREMEZ');
select results_eq($$select count(*)::int from plans where is_active$$, array[4], 'plans herkese okunur (global referans)');

-- ── Yetki yükseltme engeli: kendi is_platform_admin bayrağını değiştiremez ──
select throws_ok(
  $$update profiles set is_platform_admin = true where id='aaaaaaa1-0000-0000-0000-000000000001'$$,
  'is_platform_admin yalniz servis rolleriyle degistirilebilir',
  'authenticated kendi platform-admin bayrağını AÇAMAZ');

-- ── Client'tan üyelik/davet yazılamaz (policy yok) ──────────────────
select results_eq(
  $$ with attempt as (
       insert into organization_members (organization_id, user_id, role)
       values ('11111111-1111-1111-1111-111111111111','bbbbbbb1-0000-0000-0000-000000000001','admin')
       on conflict do nothing returning 1 )
     select count(*)::int from attempt $$,
  array[0], 'authenticated organization_members INSERT edemez');

select * from finish();
rollback;
```

Not: son testte RLS ihlali `42501` hatası da fırlatabilir — o durumda bloğu şu eşdeğerle değiştir: `select throws_ok($$insert into organization_members ... $$, '42501', ...)` ve `plan(14)` sabit kalır. Hangisinin geçtiğini rapora yaz.

- [ ] **Step 2: FAIL gör** — `npx supabase db reset && npx supabase test db`
Beklenti: FAIL (tablolar yok).

- [ ] **Step 3: Migration'ı yaz** — `npx supabase migration new platform` → oluşan dosyaya sırasıyla:

1. **Tablolar:** teknik-mimari.md **§7.1'deki 6 tablo bloğunu AYNEN kopyala** (organizations, profiles, organization_members, invitations, plans, subscriptions — index'ler dahil).
2. **Yardımcı fonksiyonlar:** teknik-mimari.md **§4.3'teki `current_org_ids` + `current_role` bloklarını AYNEN kopyala.**
3. **Ortak trigger + koruma + auth trigger'ı** (yeni içerik):

```sql
-- updated_at otomatiği
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger set_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- is_platform_admin yükseltme koruması
create or replace function public.protect_platform_admin_flag()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_platform_admin is distinct from old.is_platform_admin
     and current_user not in ('postgres','service_role','supabase_admin','supabase_auth_admin') then
    raise exception 'is_platform_admin yalniz servis rolleriyle degistirilebilir';
  end if;
  return new;
end; $$;

create trigger protect_platform_admin before update on public.profiles
  for each row execute function public.protect_platform_admin_flag();

-- yeni auth kullanıcısına profil (teknik-mimari.md §8.6 AYNEN)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end; $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
```

4. **RLS + policy'ler** (yeni içerik — yazma policy'si verilmeyen tabloya client YAZAMAZ; Edge Function'lar service_role ile bypass eder):

```sql
alter table organizations enable row level security;
create policy "organizations_select" on organizations
  for select using ( id in (select public.current_org_ids()) );
create policy "organizations_update" on organizations
  for update using ( public.current_role(id) in ('owner','admin') );

alter table profiles enable row level security;
create policy "profiles_select" on profiles
  for select using (
    id = auth.uid()
    or id in (select user_id from organization_members
              where organization_id in (select public.current_org_ids()))
  );
create policy "profiles_update_own" on profiles
  for update using ( id = auth.uid() );

alter table organization_members enable row level security;
create policy "org_members_select" on organization_members
  for select using ( organization_id in (select public.current_org_ids()) );

alter table invitations enable row level security;
create policy "invitations_select" on invitations
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin')
  );

alter table plans enable row level security;
create policy "plans_select" on plans for select using ( is_active );

alter table subscriptions enable row level security;
create policy "subscriptions_select" on subscriptions
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin')
  );
```

5. **plans başlangıç verisi** (fiyatlar 0.00 — 🔒 kullanıcı platform panelinden belirleyecek; limitler §6.1):

```sql
insert into plans (code, name, price_monthly, max_children, max_staff, features) values
  ('trial','Deneme',0.00,30,5,'{"fees":true,"lottery":true,"ai":true}'),
  ('starter','Başlangıç',0.00,50,8,'{"fees":false,"lottery":false,"ai":false}'),
  ('pro','Pro',0.00,150,25,'{"fees":true,"lottery":true,"ai":true}'),
  ('enterprise','Kurumsal',0.00,null,null,'{"fees":true,"lottery":true,"ai":true}')
on conflict (code) do nothing;
```

- [ ] **Step 4: PASS gör** — `npx supabase db reset && npx supabase test db` → `01_platform` 14/14.
`permission denied` çıkarsa migration sonuna ekle ve tekrar dene:
`grant usage on schema public to anon, authenticated, service_role; grant all on all tables in schema public to anon, authenticated, service_role;` (raporda not et).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests
git commit -m "feat: platform tabloları + RLS + yetki-yükseltme koruması; pgTAP izolasyon testleri (14)"
```

---

### Görev 6: Domain çekirdek migration'ı — classes, class_teachers, children, guardians, child_guardians (+ kapsam yardımcıları + pgTAP)

**Files:**
- Create: `supabase/migrations/<ts>_domain_core.sql` (`npx supabase migration new domain_core`), `supabase/tests/database/02_domain_core.sql`

**Interfaces:**
- Consumes: Görev 5 fonksiyonları (`current_org_ids`, `current_role`, `set_updated_at`).
- Produces: `public.current_teacher_class_ids()`, `public.current_teacher_child_ids()`, `public.current_guardian_child_ids()` — Görev 7 policy'leri bunları kullanır.

- [ ] **Step 1: Failing pgTAP yaz** — `supabase/tests/database/02_domain_core.sql`:

```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Kurulum: 2 okul; A'da owner+teacher+parent, B'de owner
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaaa1-0000-0000-0000-000000000001','authenticated','authenticated','owner-a@test.local'),
  ('00000000-0000-0000-0000-000000000000','aaaaaaa2-0000-0000-0000-000000000002','authenticated','authenticated','teacher-a@test.local'),
  ('00000000-0000-0000-0000-000000000000','aaaaaaa3-0000-0000-0000-000000000003','authenticated','authenticated','parent-a@test.local'),
  ('00000000-0000-0000-0000-000000000000','bbbbbbb1-0000-0000-0000-000000000001','authenticated','authenticated','owner-b@test.local');
insert into organizations (id, name, slug) values
  ('11111111-1111-1111-1111-111111111111','Okul A','okul-a-test'),
  ('22222222-2222-2222-2222-222222222222','Okul B','okul-b-test');
insert into organization_members (organization_id, user_id, role) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaa1-0000-0000-0000-000000000001','owner'),
  ('11111111-1111-1111-1111-111111111111','aaaaaaa2-0000-0000-0000-000000000002','teacher'),
  ('11111111-1111-1111-1111-111111111111','aaaaaaa3-0000-0000-0000-000000000003','parent'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbb1-0000-0000-0000-000000000001','owner');
-- A'da 2 sınıf: Papatya (öğretmenli), Lale (öğretmensiz); B'de 1 sınıf
insert into classes (id, organization_id, name, academic_year) values
  ('33333333-3333-3333-3333-333333333331','11111111-1111-1111-1111-111111111111','Papatya','2026-2027'),
  ('33333333-3333-3333-3333-333333333332','11111111-1111-1111-1111-111111111111','Lale','2026-2027'),
  ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222','Menekşe','2026-2027');
insert into class_teachers (organization_id, class_id, user_id) values
  ('11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333331','aaaaaaa2-0000-0000-0000-000000000002');
-- Çocuklar: Papatya'da 1 (velili), Lale'de 1, B'de 1
insert into children (id, organization_id, class_id, first_name, last_name, birth_date) values
  ('44444444-4444-4444-4444-444444444441','11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333331','Ali','Papatya','2022-01-01'),
  ('44444444-4444-4444-4444-444444444442','11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333332','Ayşe','Lale','2022-02-02'),
  ('44444444-4444-4444-4444-444444444443','22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','Bora','Bekul','2022-03-03');
insert into guardians (id, organization_id, user_id, full_name, phone) values
  ('55555555-5555-5555-5555-555555555551','11111111-1111-1111-1111-111111111111','aaaaaaa3-0000-0000-0000-000000000003','Veli A','05550000001');
insert into child_guardians (organization_id, child_id, guardian_id, relation) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441','55555555-5555-5555-5555-555555555551','anne');

-- Yapı
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='children'), true, 'children RLS açık');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='guardians'), true, 'guardians RLS açık');

-- Owner A: okulunun tamamı, B'ninki asla
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from children$$, array[2], 'owner A okulunun 2 çocuğunu görür');
select is_empty($$select id from children where organization_id='22222222-2222-2222-2222-222222222222'$$, 'owner A, B çocuklarını GÖREMEZ');
select results_eq($$select count(*)::int from classes$$, array[2], 'owner A okulunun 2 sınıfını görür');

-- Teacher A: yalnız Papatya
select set_config('request.jwt.claims','{"sub":"aaaaaaa2-0000-0000-0000-000000000002","role":"authenticated"}', true);
select results_eq($$select first_name from children order by first_name$$, array['Ali'::text], 'teacher yalnız KENDİ sınıfının çocuğunu görür');
select is_empty($$select id from children where id='44444444-4444-4444-4444-444444444442'$$, 'teacher diğer sınıfın çocuğunu GÖREMEZ');
select results_eq($$select count(*)::int from guardians$$, array[1], 'teacher kendi sınıfının velisini görür');
-- teacher çocuk EKLEYEMEZ (§5.2 matrisi §4.3 örneğini ezer)
select throws_ok(
  $$insert into children (organization_id, class_id, first_name, last_name, birth_date)
    values ('11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333331','X','Y','2022-05-05')$$,
  '42501', 'teacher çocuk INSERT EDEMEZ');

-- Parent A: yalnız kendi çocuğu
select set_config('request.jwt.claims','{"sub":"aaaaaaa3-0000-0000-0000-000000000003","role":"authenticated"}', true);
select results_eq($$select first_name from children$$, array['Ali'::text], 'parent yalnız kendi çocuğunu görür');
select is_empty($$select id from children where id='44444444-4444-4444-4444-444444444442'$$, 'parent başka çocuğu GÖREMEZ');

-- Owner B çapraz kontrol
select set_config('request.jwt.claims','{"sub":"bbbbbbb1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from children$$, array[1], 'owner B yalnız kendi çocuğunu görür');

select * from finish();
rollback;
```

- [ ] **Step 2: FAIL gör** — `npx supabase db reset && npx supabase test db` → 02 FAIL (tablolar yok).

- [ ] **Step 3: Migration'ı yaz** — `npx supabase migration new domain_core`:

1. **Tablolar:** teknik-mimari.md **§7.2'nin İLK 5 tablo bloğunu AYNEN kopyala** (classes, class_teachers, children, guardians, child_guardians + index'leri).
2. `set_updated_at` trigger'ları: `classes`, `children`, `guardians` (Görev 5'teki trigger kalıbının aynısı, tablo adı değişir).
3. **Kapsam yardımcıları:**

```sql
create or replace function public.current_teacher_class_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select class_id from class_teachers where user_id = auth.uid();
$$;

create or replace function public.current_teacher_child_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select c.id from children c
  where c.class_id in (select class_id from class_teachers where user_id = auth.uid());
$$;

create or replace function public.current_guardian_child_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select cg.child_id from child_guardians cg
  join guardians g on g.id = cg.guardian_id
  where g.user_id = auth.uid();
$$;
```

4. **RLS + policy'ler:**

```sql
alter table classes enable row level security;
create policy "classes_select" on classes
  for select using ( organization_id in (select public.current_org_ids()) );
create policy "classes_write" on classes
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "classes_update" on classes
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "classes_delete" on classes
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table class_teachers enable row level security;
create policy "class_teachers_select" on class_teachers
  for select using ( organization_id in (select public.current_org_ids()) );
create policy "class_teachers_insert" on class_teachers
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "class_teachers_delete" on class_teachers
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table children enable row level security;
create policy "children_select" on children
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or id in (select public.current_teacher_child_ids())
          or id in (select public.current_guardian_child_ids()) )
  );
-- §5.2: çocuk yazma YALNIZ owner/admin (teacher değil — Global Constraints kararı)
create policy "children_insert" on children
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "children_update" on children
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "children_delete" on children
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table guardians enable row level security;
create policy "guardians_select" on guardians
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or user_id = auth.uid()
          or id in (select cg.guardian_id from child_guardians cg
                    where cg.child_id in (select public.current_teacher_child_ids())) )
  );
create policy "guardians_insert" on guardians
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "guardians_update" on guardians
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "guardians_delete" on guardians
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table child_guardians enable row level security;
create policy "child_guardians_select" on child_guardians
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids())
          or child_id in (select public.current_guardian_child_ids()) )
  );
create policy "child_guardians_insert" on child_guardians
  for insert with check ( public.current_role(organization_id) in ('owner','admin') );
create policy "child_guardians_update" on child_guardians
  for update using ( public.current_role(organization_id) in ('owner','admin') );
create policy "child_guardians_delete" on child_guardians
  for delete using ( public.current_role(organization_id) in ('owner','admin') );
```

- [ ] **Step 4: PASS gör** — `npx supabase db reset && npx supabase test db` → 01: 14/14, 02: 12/12.
(`throws_ok('42501')` yerine RLS metin hatası dönerse Görev 5'teki nota göre uyarlayıp raporla.)

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests
git commit -m "feat: domain çekirdeği (sınıf/çocuk/veli) + öğretmen-veli kapsamlı RLS; pgTAP (12)"
```

---

### Görev 7: Operasyon migration'ı — attendance, daily_reports, announcements, audit_log (+ pgTAP)

**Files:**
- Create: `supabase/migrations/<ts>_operations.sql` (`npx supabase migration new operations`), `supabase/tests/database/03_operations.sql`

**Interfaces:**
- Consumes: Görev 5–6 fonksiyonları (`current_org_ids`, `current_role`, `current_teacher_class_ids`, `current_teacher_child_ids`, `current_guardian_child_ids`, `set_updated_at`).

- [ ] **Step 1: Failing pgTAP yaz** — `supabase/tests/database/03_operations.sql`:
Kurulum bloğu Görev 6 Step 1'dekiyle BİREBİR AYNI (auth.users 4 kullanıcı + organizations + members + classes + class_teachers + children + guardians + child_guardians insert'leri aynen kopyalanır), ardından:

```sql
insert into attendance (organization_id, child_id, class_id, date, status, recorded_by) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441','33333333-3333-3333-3333-333333333331',current_date,'present','aaaaaaa1-0000-0000-0000-000000000001'),
  ('22222222-2222-2222-2222-222222222222','44444444-4444-4444-4444-444444444443','33333333-3333-3333-3333-333333333333',current_date,'present','bbbbbbb1-0000-0000-0000-000000000001');
insert into daily_reports (organization_id, child_id, date, mood, created_by, published_at) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441',current_date,'happy','aaaaaaa1-0000-0000-0000-000000000001', now()),
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444442',current_date,'normal','aaaaaaa1-0000-0000-0000-000000000001', null);
insert into announcements (organization_id, title, body, created_by, published_at) values
  ('11111111-1111-1111-1111-111111111111','Yayında','g','aaaaaaa1-0000-0000-0000-000000000001', now()),
  ('11111111-1111-1111-1111-111111111111','Taslak','g','aaaaaaa1-0000-0000-0000-000000000001', null);
insert into audit_log (organization_id, actor_id, action) values
  ('11111111-1111-1111-1111-111111111111','aaaaaaa1-0000-0000-0000-000000000001','test.seed'),
  ('22222222-2222-2222-2222-222222222222','bbbbbbb1-0000-0000-0000-000000000001','test.seed');

select plan(11); -- plan() çağrısını dosyanın başındaki konumunda tut; buradaki yalnız sayım hatırlatması

-- (asıl assert bloğu:)
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='attendance'), true, 'attendance RLS açık');
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='audit_log'), true, 'audit_log RLS açık');

set local role authenticated;
-- Owner A
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from attendance$$, array[1], 'owner A yalnız kendi okul yoklamasını görür');
select results_eq($$select count(*)::int from daily_reports$$, array[2], 'owner A taslak dahil raporları görür');
select results_eq($$select count(*)::int from audit_log$$, array[1], 'owner A yalnız kendi okul denetim kaydını görür');

-- Teacher A: kendi sınıfı + yoklama yazabilir
select set_config('request.jwt.claims','{"sub":"aaaaaaa2-0000-0000-0000-000000000002","role":"authenticated"}', true);
select results_eq($$select count(*)::int from attendance$$, array[1], 'teacher kendi sınıf yoklamasını görür');
select lives_ok(
  $$insert into attendance (organization_id, child_id, class_id, date, status, recorded_by)
    values ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441','33333333-3333-3333-3333-333333333331', current_date - 1,'late','aaaaaaa2-0000-0000-0000-000000000002')$$,
  'teacher kendi sınıfına yoklama YAZABİLİR');
select results_eq($$select count(*)::int from daily_reports$$, array[1], 'teacher yalnız kendi sınıfının raporunu görür (Ali)');

-- Parent A: yalnız YAYINLANMIŞ rapor
select set_config('request.jwt.claims','{"sub":"aaaaaaa3-0000-0000-0000-000000000003","role":"authenticated"}', true);
select results_eq($$select count(*)::int from daily_reports$$, array[1], 'parent yalnız kendi çocuğunun YAYINLANMIŞ raporunu görür');
select results_eq($$select title from announcements order by title$$, array['Yayında'::text], 'parent taslak duyuruyu GÖREMEZ');
select is_empty($$select id from audit_log$$, 'parent audit_log GÖREMEZ');

select * from finish();
rollback;
```

(`plan(11)` dosya başında, `create extension` satırından sonra olmalı — Görev 5/6 şablonundaki konum; assert sayısı değişirse sayıyı güncelle.)

- [ ] **Step 2: FAIL gör** — `npx supabase db reset && npx supabase test db`.

- [ ] **Step 3: Migration'ı yaz** — `npx supabase migration new operations`:

1. **Tablolar:** teknik-mimari.md **§7.2'nin SON 4 tablo bloğunu AYNEN kopyala** (attendance, daily_reports, announcements, audit_log + index'leri).
2. `set_updated_at` trigger'ları: attendance, daily_reports, announcements.
3. **RLS + policy'ler:**

```sql
alter table attendance enable row level security;
create policy "attendance_select" on attendance
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or class_id in (select public.current_teacher_class_ids())
          or child_id in (select public.current_guardian_child_ids()) )
  );
create policy "attendance_insert" on attendance
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or class_id in (select public.current_teacher_class_ids()) )
    and recorded_by = auth.uid()
  );
create policy "attendance_update" on attendance
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or class_id in (select public.current_teacher_class_ids()) )
  );
create policy "attendance_delete" on attendance
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table daily_reports enable row level security;
create policy "daily_reports_select" on daily_reports
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids())
          or ( child_id in (select public.current_guardian_child_ids())
               and published_at is not null ) )       -- TASLAK VELİYE ASLA (spec §11.2 #14)
  );
create policy "daily_reports_insert" on daily_reports
  for insert with check (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids()) )
    and created_by = auth.uid()
  );
create policy "daily_reports_update" on daily_reports
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or child_id in (select public.current_teacher_child_ids()) )
  );
create policy "daily_reports_delete" on daily_reports
  for delete using ( public.current_role(organization_id) in ('owner','admin') );

alter table announcements enable row level security;
create policy "announcements_select" on announcements
  for select using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin')
          or published_at is not null )
  );
create policy "announcements_insert" on announcements
  for insert with check (
    public.current_role(organization_id) in ('owner','admin','teacher')
    and created_by = auth.uid()
  );
create policy "announcements_update" on announcements
  for update using (
    organization_id in (select public.current_org_ids())
    and ( public.current_role(organization_id) in ('owner','admin') or created_by = auth.uid() )
  );
create policy "announcements_delete" on announcements
  for delete using ( public.current_role(organization_id) in ('owner','admin') );
-- Not: sınıf-hedefli duyuru görünürlük filtresi (class_ids) MVP'de client tarafındadır;
-- RLS kaba filtre (yayınlanmış + org üyesi) — spec §11.2 #16.

alter table audit_log enable row level security;
create policy "audit_log_select" on audit_log
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin')
  );
-- audit_log'a client YAZAMAZ (insert policy yok; Edge Function service_role ile yazar).
```

- [ ] **Step 4: PASS gör** — `npx supabase db reset && npx supabase test db` → 01+02+03 hepsi yeşil.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests
git commit -m "feat: operasyon tabloları (yoklama/rapor/duyuru/denetim) + taslak-veliye-kapalı RLS; pgTAP (11)"
```

---

### Görev 8: Aidat migration'ı — fee_plans, invoices, payments (+ pgTAP)

**Files:**
- Create: `supabase/migrations/<ts>_fees.sql` (`npx supabase migration new fees`), `supabase/tests/database/04_fees.sql`

**Interfaces:**
- Consumes: Görev 5–6 fonksiyonları.
- Produces: aidat tabloları — Aşama 6+ ekranları ve Edge Function'ları (`/fees`) bunları kullanır; client'a yazma KAPALI.

- [ ] **Step 1: Failing pgTAP yaz** — `supabase/tests/database/04_fees.sql`:
Kurulum: Görev 6 Step 1'in kurulum bloğu BİREBİR (4 kullanıcı, 2 okul, üyelikler, sınıflar, çocuklar, veli bağı) + ardından:

```sql
insert into fee_plans (id, organization_id, name, amount, period) values
  ('66666666-6666-6666-6666-666666666661','11111111-1111-1111-1111-111111111111','A Tam Gün', 5000.00,'monthly'),
  ('66666666-6666-6666-6666-666666666662','22222222-2222-2222-2222-222222222222','B Tam Gün', 6000.00,'monthly');
insert into invoices (organization_id, child_id, fee_plan_id, due_date, amount) values
  ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441','66666666-6666-6666-6666-666666666661', current_date + 10, 5000.00),
  ('22222222-2222-2222-2222-222222222222','44444444-4444-4444-4444-444444444443','66666666-6666-6666-6666-666666666662', current_date + 10, 6000.00);
insert into payments (organization_id, invoice_id, amount, paid_at, received_by)
select organization_id, id, 1000.00, current_date, 'aaaaaaa1-0000-0000-0000-000000000001'
from invoices where organization_id='11111111-1111-1111-1111-111111111111';
```

`plan(8)` ve assert'ler:

```sql
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='invoices'), true, 'invoices RLS açık');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from fee_plans$$, array[1], 'owner A yalnız kendi planını görür');
select results_eq($$select count(*)::int from invoices$$,  array[1], 'owner A yalnız kendi faturasını görür');
select results_eq($$select count(*)::int from payments$$,  array[1], 'owner A yalnız kendi tahsilatını görür');
select is_empty($$select id from invoices where organization_id='22222222-2222-2222-2222-222222222222'$$, 'owner A, B faturasını GÖREMEZ');
select throws_ok(
  $$insert into invoices (organization_id, child_id, due_date, amount)
    values ('11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444441', current_date, 100.00)$$,
  '42501', 'owner bile client''tan fatura YAZAMAZ (Edge Function işi)');

select set_config('request.jwt.claims','{"sub":"aaaaaaa2-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is_empty($$select id from invoices$$, 'teacher fatura GÖREMEZ');
select set_config('request.jwt.claims','{"sub":"aaaaaaa3-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is_empty($$select id from invoices$$, 'parent fatura GÖREMEZ (veli portalı v1.1)');
```

- [ ] **Step 2: FAIL gör** — `npx supabase db reset && npx supabase test db`.

- [ ] **Step 3: Migration'ı yaz** — teknik-mimari.md **§7.2a'daki 3 tablo bloğunu AYNEN kopyala**; `set_updated_at` trigger'ları fee_plans + invoices; RLS:

```sql
alter table fee_plans enable row level security;
create policy "fee_plans_select" on fee_plans
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table invoices enable row level security;
create policy "invoices_select" on invoices
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table payments enable row level security;
create policy "payments_select" on payments
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );
-- Yazma policy'si YOK: fatura üretimi + tahsilat + durum geçişi Edge Function (spec §3.1, §7.2a).
```

- [ ] **Step 4: PASS gör** — tüm test dosyaları yeşil.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests
git commit -m "feat: aidat tabloları (plan/fatura/tahsilat) — salt-okunur RLS, yazma EF'e ayrıldı; pgTAP (8)"
```

---

### Görev 9: Kura migration'ı — applications, lottery_draws, lottery_results (+ pgTAP)

**Files:**
- Create: `supabase/migrations/<ts>_lottery.sql` (`npx supabase migration new lottery`), `supabase/tests/database/05_lottery.sql`

**Interfaces:**
- Consumes: Görev 5–6 fonksiyonları.
- Produces: kura tabloları — Aşama 6+ `/lottery` ekranları ve çekim Edge Function'ı bunları kullanır; client'a yazma KAPALI; tamamlanan çekim değiştirilemezliği EF disiplini + (sonraki planda) trigger ile.

- [ ] **Step 1: Failing pgTAP yaz** — `supabase/tests/database/05_lottery.sql`:
Kurulum: Görev 6 Step 1 kurulum bloğu BİREBİR + ardından:

```sql
insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone) values
  ('77777777-7777-7777-7777-777777777771','11111111-1111-1111-1111-111111111111','2027-2028','Aday','Bir','2023-01-01','Veli Aday','05551111111'),
  ('77777777-7777-7777-7777-777777777772','22222222-2222-2222-2222-222222222222','2027-2028','Aday','İki','2023-02-02','Veli Aday B','05552222222');
insert into lottery_draws (id, organization_id, period, title, seed, status, created_by) values
  ('88888888-8888-8888-8888-888888888881','11111111-1111-1111-1111-111111111111','2027-2028','A Asıl Kura','seed-a','completed','aaaaaaa1-0000-0000-0000-000000000001'),
  ('88888888-8888-8888-8888-888888888882','22222222-2222-2222-2222-222222222222','2027-2028','B Asıl Kura','seed-b','completed','bbbbbbb1-0000-0000-0000-000000000001');
insert into lottery_results (organization_id, draw_id, application_id, outcome, rank) values
  ('11111111-1111-1111-1111-111111111111','88888888-8888-8888-8888-888888888881','77777777-7777-7777-7777-777777777771','placed',1),
  ('22222222-2222-2222-2222-222222222222','88888888-8888-8888-8888-888888888882','77777777-7777-7777-7777-777777777772','placed',1);
```

`plan(8)` ve assert'ler:

```sql
select is((select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relname='applications'), true, 'applications RLS açık');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaa1-0000-0000-0000-000000000001","role":"authenticated"}', true);
select results_eq($$select count(*)::int from applications$$,    array[1], 'owner A yalnız kendi başvurusunu görür');
select results_eq($$select count(*)::int from lottery_draws$$,   array[1], 'owner A yalnız kendi çekimini görür');
select results_eq($$select count(*)::int from lottery_results$$, array[1], 'owner A yalnız kendi sonucunu görür');
select is_empty($$select id from applications where organization_id='22222222-2222-2222-2222-222222222222'$$, 'owner A, B başvurusunu GÖREMEZ');
select throws_ok(
  $$update lottery_results set rank = 99 where draw_id='88888888-8888-8888-8888-888888888881'$$,
  '42501', 'tamamlanmış çekim sonucu client''tan DEĞİŞTİRİLEMEZ');
select set_config('request.jwt.claims','{"sub":"aaaaaaa2-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is_empty($$select id from applications$$, 'teacher başvuruları GÖREMEZ');
select set_config('request.jwt.claims','{"sub":"aaaaaaa3-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is_empty($$select id from lottery_results$$, 'parent kura sonuçlarını GÖREMEZ');
```

- [ ] **Step 2: FAIL gör** — `npx supabase db reset && npx supabase test db`.

- [ ] **Step 3: Migration'ı yaz** — teknik-mimari.md **§7.2b'deki 3 tablo bloğunu AYNEN kopyala**; `set_updated_at` trigger'ları applications + lottery_draws; RLS (üçü de aynı kalıp — salt-okunur owner/admin):

```sql
alter table applications enable row level security;
create policy "applications_select" on applications
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table lottery_draws enable row level security;
create policy "lottery_draws_select" on lottery_draws
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );

alter table lottery_results enable row level security;
create policy "lottery_results_select" on lottery_results
  for select using (
    organization_id in (select public.current_org_ids())
    and public.current_role(organization_id) in ('owner','admin') );
-- Yazma policy'si YOK: başvuru CRUD + çekim + kayda dönüştürme Edge Function (spec §7.2b, §11.2 #26-28).
```

- [ ] **Step 4: PASS gör** — 01..05 tümü yeşil. Toplam assert sayısını rapora yaz.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests
git commit -m "feat: kura tabloları (başvuru/çekim/sonuç) — salt-okunur RLS, yazma EF'e ayrıldı; pgTAP (8)"
```

---

### Görev 10: Geliştirme seed verisi

**Files:**
- Create: `supabase/seed.sql`

**Interfaces:**
- Produces: `db reset` sonrası elle gezilebilir demo okul (Aşama 5-6 ekran geliştirmesi bu veriyle çalışacak). Test dosyalarından BAĞIMSIZ UUID'ler kullanır (5xxx dizisi ÇAKIŞMAZ: testler kendi verisini transaction içinde açıp geri alır).

- [ ] **Step 1: seed.sql yaz**

```sql
-- Geliştirme seed'i — YALNIZ lokal/dev. Test dosyaları kendi verisini kurar; buradaki
-- UUID'ler (9000 serisi) test UUID'leriyle çakışmaz.
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-000000000001','authenticated','authenticated','demo-mudur@ornek.local'),
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-000000000002','authenticated','authenticated','demo-ogretmen@ornek.local')
on conflict (id) do nothing;

insert into organizations (id, name, slug, city) values
  ('90000000-9999-0000-0000-000000000000','Demo Anaokulu','demo-anaokulu','İstanbul')
on conflict (id) do nothing;

insert into organization_members (organization_id, user_id, role) values
  ('90000000-9999-0000-0000-000000000000','90000000-0000-0000-0000-000000000001','owner'),
  ('90000000-9999-0000-0000-000000000000','90000000-0000-0000-0000-000000000002','teacher')
on conflict (organization_id, user_id) do nothing;

insert into subscriptions (organization_id, plan_code, status, current_period_end)
select '90000000-9999-0000-0000-000000000000','trial','trialing', now() + interval '14 days'
where not exists (select 1 from subscriptions where organization_id='90000000-9999-0000-0000-000000000000');

insert into classes (id, organization_id, name, age_group, capacity, academic_year) values
  ('90000000-9999-0000-0000-000000000101','90000000-9999-0000-0000-000000000000','Papatya','3-4 yaş',15,'2026-2027'),
  ('90000000-9999-0000-0000-000000000102','90000000-9999-0000-0000-000000000000','Lale','5-6 yaş',20,'2026-2027')
on conflict (id) do nothing;

insert into class_teachers (organization_id, class_id, user_id)
select '90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000101','90000000-0000-0000-0000-000000000002'
where not exists (select 1 from class_teachers where class_id='90000000-9999-0000-0000-000000000101');

insert into children (organization_id, class_id, first_name, last_name, birth_date, gender) values
  ('90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000101','Elif','Demir','2022-04-12','female'),
  ('90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000101','Can','Yılmaz','2022-08-30','male'),
  ('90000000-9999-0000-0000-000000000000','90000000-9999-0000-0000-000000000102','Zeynep','Kaya','2020-11-05','female');
```

- [ ] **Step 2: Doğrula** — `npx supabase db reset` (migrations + seed koşar), sonra:
`npx supabase test db` → tüm testler hâlâ yeşil (seed test sayımlarını BOZMAMALI — bozarsa test kurulumlarındaki org-scoped sayımlar gözden geçirilir; global sayım YASAK kuralı zaten bunu önlüyor).
Ek doğrulama: `docker exec supabase_db_anaokulu psql -U postgres -c "select count(*) from children"` → 3.
(Konteyner adı farklıysa `docker ps --format '{{.Names}}' | grep db` ile bul; alternatif: `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -c ...` — psql kuruluysa.)

- [ ] **Step 3: Commit**

```bash
git add supabase/seed.sql
git commit -m "chore: geliştirme seed'i (demo okul, 2 sınıf, 3 çocuk)"
```

---

### Görev 11: CLAUDE.md yeniden yazımı

**Files:**
- Modify: `CLAUDE.md` (TAM İÇERİK DEĞİŞİMİ — tek dosya; başka dosyaya dokunma)

**Interfaces:**
- Produces: sonraki tüm oturumların otomatik yüklenen kural dosyası. teknik-mimari.md §0'ın "CLAUDE.md özet taşır" sözleşmesini yerine getirir.

- [ ] **Step 1: CLAUDE.md'yi aşağıdaki İÇERİKLE DEĞİŞTİR** (tamamı — mevcut içerik git tarihçesinde kalır):

```markdown
# CLAUDE.md — Proje Çalışma Kuralları

Her oturum önce bu dosyayı, sonra `teknik-mimari.md`'yi okur. **teknik-mimari.md tek
doğru kaynaktır** — kod onunla çelişirse ya doküman güncellenir ya kod düzeltilir.

## Ürün (GÜNCEL 2026-07-27 — SaaS pivotu)

- Çok kiracılı anaokulu yönetimi B2B SaaS. Stack: React 19 + Vite + Tailwind v4 +
  Supabase (Postgres/RLS/Edge Functions/Auth/Storage) + Netlify (yalnız statik).
- Monorepo: `apps/web` (ürün) · `packages/shared` (ortak TS, alias `@shared/*`) ·
  `supabase/` (migrations + pgTAP). MVP kapsamı ve 18 haftalık plan: teknik-mimari.md §14.
- **ESKİ UYGULAMA (kök `src/`, `server.ts`, Firestore, ilkadim.netlify.app) DONDURULDU** —
  yalnız kritik bug fix; ayrıntı teknik-mimari.md §20. Kök package.json'a DOKUNULMAZ.

## Çok kiracılılık (özet — §4 bağlayıcı)

- Her domain tablosunda ilk kolon `organization_id … not null`; RLS AÇIK; izolasyon
  (negatif) pgTAP testi olmadan tablo bitmiş sayılmaz. Panelden elle şema değişikliği YASAK.
- RLS erişim kontrolüdür; iş kuralı Edge Function'da. `service_role` anahtarı asla
  frontend'e girmez. Kodda okul adı/id sabiti yazılmaz.

## Tasarım sistemi (özet — §9 bağlayıcı)

- Token'lar `apps/web/src/styles/app.css` @theme'de; ham hex renk ve rastgele ölçü
  (`w-[347px]`) YASAK; `dark:` YASAK (MVP tek tema). Ekranda ham `<button>`/`<input>`
  yok — yalnız `components/ui/` (Radix + cva + forwardRef). Badge 5 tone (genişletilmez);
  kategori/kimlik etiketi asla semantic tone almaz (accent pill). design-guard testi +
  `/dev/showcase` zorunlu. Her ekranda 4 durum: yükleniyor/boş/hata/yetkisiz.

## Süreç: push/deploy (KALICI — kullanıcı kararı 2026-07-27)

- **Aşama içinde YALNIZ yerel commit** (Türkçe, Conventional Commits + trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`). Push/PR/deploy YOK.
- **Aşama kapanışında** (teknik-mimari.md §1'deki 10 aşama): toplu push + `dev`'e PR
  (squash). `main`'e merge YALNIZ MVP kilometre taşlarında ve KULLANICI ONAYIYLA
  (dev→main merge commit) → Actions → yeni Netlify sitesi (auto-build kapalı).
- Tek istisna: kullanıcının açık "şimdi push et" talebi. Force push / `--no-verify` yasak.
- Ajan `main`/`dev`'e direkt push yapmaz; prod'a migration uygulamaz (yalnız Actions);
  yeni bağımlılığı önce gerekçesiyle konuşur; CI'yı deneme-yanılmayla düzeltmez;
  `.env`/anahtarlara dokunmaz.

## Orkestrasyon (KALICI)

- Orkestra şefi = Fable; en fazla **3 ajan eş zamanlı**; tüm ajanlar **Sonnet**
  (`model: sonnet`).
- **Frontend eşgüdümü (KALICI):** UI/bileşen işi içeren her akışta `frontend-design`
  skill'i devrede; süreç becerileri (brainstorming/writing-plans/SDD) yaklaşımı belirler.
- Akış: her aşama için plan (`writing-plans`) → SDD görev döngüsü → aşama incelemesi →
  toplu push + PR.

## Hesap/altyapı durumu

- GitHub: `kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi`; `dev` = varsayılan dal
  (🔒 branch protection kullanıcıda), `main` = canlı.
- Actions aylık kotası 2026-08-01'de yenilenir. Eski uygulamanın canlısı:
  ilkadim.netlify.app (main'den, dokunulmaz). Yeni ürünün Netlify sitesi + Supabase
  (dev/prod) + Sentry hesapları: `docs/superpowers/checklists/2026-07-27-asama0-kullanici-adimlari.md`.
- Domain + Resend: ERTELENDİ — MVP Hafta-17 kullanıcı adımı (teknik-mimari.md §8.4).
```

- [ ] **Step 2: Doğrula** — dosyada eski uygulamanın ayrıntılı dal/PR tarihçesinin KALMADIĞINI, yeni kuralların (aşama-sonu push, frontend eşgüdümü, 3-ajan/sonnet, dondurma) BULUNDUĞUNU gözle kontrol et.

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: CLAUDE.md SaaS pivotuna göre yeniden yazıldı (teknik-mimari.md özetleri + kalıcı kurallar)"
```

---

### Görev 12: Aşama kapanışı — 🔒 kullanıcı adımları + toplu push + PR (KONTROLÖR görevi)

Bu görevi subagent DEĞİL, kontrolör (Fable) yürütür — push içerir ve kullanıcı kapılarına bağlıdır.

**Files:**
- Create: `docs/superpowers/checklists/2026-07-27-asama0-kullanici-adimlari.md`

- [ ] **Step 1: Kullanıcı adım listesini yaz** — içerik:

```markdown
# Aşama 0 — 🔒 Kullanıcı Adımları (2026-07-27)

Sıra önemli değil; hepsi tamamlanınca "hazır" de.

1. **Supabase:** supabase.com'da iki proje — `anaokulu-dev` ve `anaokulu-prod`
   (bölge: Frankfurt eu-central-1). Her ikisinin Project URL + anon key +
   service_role key + DB şifresini şifre yöneticisine kaydet. (teknik-mimari.md §8.1)
2. **Sentry:** sentry.io hesabı + boş bir React projesi (DSN'i kaydet; SDK Hafta-17'de).
3. **Netlify:** yeni site oluştur (repo bağlamadan "deploy manually" da olur) —
   Site settings → Build & deploy → **Stop builds** + branch deploys **none**.
   Site ID'yi kaydet. (İlkadim sitesine DOKUNMA.)
4. **GitHub secrets** (repo → Settings → Secrets → Actions): `SUPABASE_ACCESS_TOKEN`,
   `SUPABASE_PROJECT_REF` (prod ref), `SUPABASE_DB_PASSWORD`, `NETLIFY_AUTH_TOKEN`,
   `NETLIFY_SITE_ID` (yeni site).
5. **GitHub dallar** (push'tan SONRA yapılır — Claude haber verecek):
   Settings → General → Default branch: `dev`. Settings → Branches → protection:
   `main` (PR zorunlu, status check `ci`, direkt push kapalı, bypass yok) ve
   `dev` (PR zorunlu, status check `ci`).
6. **Docker Desktop** kurulu ve çalışır olmalı (lokal Supabase için) — Görev 4
   BLOCKED dediyse önce bu.
```

- [ ] **Step 2: Commit + TOPLU PUSH**

```bash
git add docs/superpowers/checklists
git commit -m "docs: Aşama 0 kullanıcı adımları kontrol listesi"
git push -u origin dev
git push -u origin feat/asama-0-2
```

- [ ] **Step 3: PR aç** — `gh pr create --base dev --head feat/asama-0-2 --title "Aşama 0-2: monorepo iskeleti + tam veri modeli (RLS + kiracı izolasyonu)" --body <özet>` (gövdede: görev listesi, pgTAP toplamı, CI notu — kota 2026-08-01 öncesiyse "checks kota yenilenince koşacak" notu düş).

- [ ] **Step 4: Kullanıcıya raporla ve BEKLE** — checklist'i kullanıcıya sun; 5. madde (default branch + protection) push SONRASI yapılabilir hale geldi. dev→main "Merhaba canlıda" merge'ü (Aşama 0 bitti-sayılır ölçütü) kullanıcı onayı + secrets + CI yeşili gerektirir — onay gelince kontrolör yürütür, Netlify'da yayını doğrular ve hangi commit'in canlıda olduğunu raporlar.

---

## Self-Review (yazım sonrası kontrol — tamamlandı)

1. **Spec kapsamı:** Aşama 0 (monorepo ✅ G1-3, Supabase init ✅ G4, workflow'lar ✅ G3, Netlify/hesaplar 🔒 ✅ G12) · Aşama 1-2 (§7 tam veri modeli ✅ G5-9 — 21 tablo, §4.3 fonksiyonları ✅ G5, izolasyon testleri ✅ G5-9 her tabloda, seed ✅ G10) · CLAUDE.md ✅ G11. "Merhaba canlıda" ölçütü G12 Step 4'te kullanıcı kapısıyla.
2. **Placeholder taraması:** temiz — tablo DDL'leri repo-içi spec bloklarına "AYNEN kopyala" referansıyla (kesin kaynak, muğlaklık yok); tüm RLS/test/config içerikleri planda tam.
3. **Tip/isim tutarlılığı:** yardımcı fonksiyon adları (current_org_ids/current_role/current_teacher_class_ids/current_teacher_child_ids/current_guardian_child_ids/set_updated_at) görevler arası birebir; test UUID şemaları (1/2=org, a/b=user, 3=class, 4=child, 5=guardian, 6=fee, 7=application, 8=draw, 9=seed) çakışmasız; `@shared/roles` isimleri G2'de tanımlı.
```
