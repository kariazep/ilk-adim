# G61 — Giriş deneyimi stratejik paketi · Uygulama Planı

> **Ajan dağıtımı:** her dalga `fable-opus-sonnet` iş akışıyla koşar (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler,
> en fazla 2 düzeltme turu → `yukseltildi`). Fable kod yazmaz; kapı (tsc/lint/build/bundle/hedefli vitest/pgTAP/deno check)
> + commit Fable'ındır. SDD skill'inin kendi ajan dağıtımı KULLANILMAZ. Dalga D (e2e + görsel tur) ve E (belgeler) Fable'ındır.

**Hedef:** Faz 6'nın gerçek açık kalemlerini kapatmak: platform hukuki metinleri (aydınlatma + kullanım koşulları) modal ve
altbilgiyle her auth ekranında; register + invite'ta iki zorunlu onay kutusu ve sunucu zaman damgalı `user_legal_acceptances`
kaydı; rate-limit metinlerinde süre; reset ekranında ayrık toggle adları; MFA mod geçişinde bayat hata temizliği; sunucu
hatası sonrası odak iadesi.

**Mimari:** veri katmanı (tablo + `handle_new_user` tetikleyicisi + EF biçim denetimi) ile istemci katmanı (`features/legal`
özelliği, shared şema, auth API meta verisi, ekranlar) ayrı dalgalardır; hukuki metin gövdeleri yalnız lazy modal chunk'ında
yaşar, giriş paketine girmez. Sürüm istemci beyanı, zaman damgası ve biçim sunucu kapısıdır.

**Teknoloji:** React 19 + RHF 7 + zod 4 · Radix Dialog/Checkbox (`components/ui`) · Supabase Auth meta verisi
(`raw_user_meta_data`) + PL/pgSQL DEFINER tetikleyici · pgTAP · Deno EF (`accept-invite`) · Vitest 4 (`import.meta.glob ?raw`
kaynak bekçileri) · Playwright (3 e2e spec).

**Spec:** `docs/superpowers/specs/2026-09-16-g61-giris-deneyimi-design.md` (K1-K4; §0-§7).

## Küresel kısıtlar (her görev kartına dahil)

- CLAUDE.md: Fable kod yazmaz; Sonnet `npm run build` koşmaz, commit atmaz, atanmamış dosyaya dokunmaz; UI metni yalnız
  `messages.ts` sözlükleri (hukuki metin GÖVDESİ `features/legal/metinler.ts`'te — içerik, UI metni değil); ham hex/`dark:`/
  `w-[…px]`/ham `<button>`/`<input>` yok (`<label htmlFor>` ve `<a>` serbest; `design-guard` yalnız button/input tarar);
  yeni npm bağımlılığı yok; `NOT IN (select` yok; `service_role` istemcide yok; `.env`/anahtarlara dokunulmaz.
- Supabase CLI pinli `npx -y supabase@2.116.0`; migration damgası `20260916100000` (dizindeki en büyük `20260914110000`'den
  büyük); baş yorumda geri alma SQL'i; fonksiyon migration'ı üçlü `revoke` yazar (G40 kuralı); yeni tablo "kimse erişemez"
  doğar, hak AÇIKÇA `grant` edilir.
- pgTAP `plan(N)` gerçek assert sayısı; her assert `-- N` yorumu; `has_index` yasak; K4 sahte-yeşil kuralı: her negatifin
  aynı dosyada pozitif eşi.
- **RLS açık HER yeni public tablo iki bekçi nesnesi taşır (Dalga A dersi):** `create policy mfa_aal2_kapisi … as restrictive to
  authenticated` + `create trigger destek_yazma_bekci … for each statement execute function public.destek_yazma_bekci()` —
  `66_mfa_aal_politika.sql` #11 ve `90_g38_destek_oturumu.sql` #53 kör-tarama bekçileri onlarsız kırmızı döner; emsal
  `20260914100000_g60b_platform_duyuru.sql`. Görev kartı "başka policy/trigger yok" dese de bu ikisi tablonun parçasıdır.
- **Grant sızıntısı asserti `throws_ok(…,'42501')` ile ölçülmez (Dalga A dersi):** "grant yok" ve "grant var + RLS yazma
  politikası yok" AYNI 42501 kodunu üretir → sahte-yeşil. ACL `has_table_privilege(rol, tablo, 'INSERT') = false` ile ölçülür.
- Deno yerelde YOK: `npx -y deno@2 check supabase/functions/accept-invite/index.ts` (kurulumsuz, 2.9.6).
- Her dalga temiz ağaçta başlar; Opus sahipliği `git diff --stat -- <kendi dosyaları>` ile ölçer (paylaşılan ağaçta
  `--name-only` per-Sonnet ölçülemez — G59 dersi). Kabul ölçütü değişirse kullanıcı onayı yeniden.
- Opus düşük bulguları bir sonraki dalgaya taşınır (plan notu). Kanıtsız beyan bulgudur: her ölçülebilir iddia komut + çıktı
  özeti taşır; Opus `tsc --noEmit` ve ilgili testleri kendisi koşar.
- Grep ölçütleri DAR dizin/dosya verir; yorum satırındaki literal sayılır (G59/G60 dersi) — ölçüt yazarken "yorum hariç"
  belirtilir ya da sayım yerine `import.meta.glob` bekçisi kullanılır.

---

## Faz 0 — Keşif çıktısı (Fable 2026-09-16; alt ajan YOK)

Spec §0 tablosu bağlayıcıdır. Ek çapalar (bugünkü koddan):

| Alan | Bulgu |
|---|---|
| `handle_new_user` | `20260727214711_platform.sql:161-167` (DEFINER, `set search_path = public`, tek insert); trigger `on_auth_user_created` `:169-171` AFTER INSERT ON auth.users — trigger DEĞİŞMEZ, yalnız fonksiyon `create or replace` |
| `profiles` | `:25-33` (`id`, `full_name`, `phone`, `avatar_url`, `is_platform_admin`, `created_at`, `updated_at`) — org_id'siz "auth-seviyesi tablo ailesi" emsali teknik-mimari `:2651` (`profiles`/`rate_limits`/`idempotency_keys`/`mfa_recovery_codes`) |
| G40 bekçisi | `95_g40_grant_paritesi.sql` assert #10 = "SELECT'i OLMAYAN 10 tablo" sabit listesi; yeni tablo `grant select … to authenticated` aldığından listeye GİRMEZ, 95 değişmeden yeşil kalmalı (kırmızı dönerse plan hatasıdır → Fable) |
| pgTAP fikstür kalıbı | `74_g26_erisim_logu.sql:47` `insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)`; JWT bağlamı `62_uyari_sema.sql:466` `set_config('request.jwt.claims', …, true)` + `set local role authenticated`; dosya iskeleti `110_g60b_operator_araclari.sql` (baş yorum + `plan(N)` + `finish()` + `rollback`) |
| EF kalıbı | `accept-invite/index.ts:30` body tipi; `:44-46` fullName/password kısa → `400 bilinmeyen`; `:59-64` `createUser({ user_metadata: { full_name } })`; `_shared` saf modül emsali `rol-mantik.ts:1-10` (import satırı YOK) + vitest aynası `tests/functions/rol-mantik.test.ts:1-15` (relative import `../../../../supabase/functions/_shared/…`) |
| SQL↔TS parite emsali | `tests/platform-sabit-sql-paritesi.test.ts:1-60` (`import.meta.glob('../../../supabase/migrations/*.sql', { query: '?raw', … })`, `yorumsuz()`, `sonTanim()`) |
| Lazy kaynak bekçisi emsali | `tests/appshell-lazy-guard.test.ts:1-30` (`?raw` glob + "statik import YOK" + kör-tarama sigortası) |
| zod 4 | `apps/web/package.json` `zod ^4.4.3`; `z.literal(true)` çıkarımı `true` literal tipi verir → RHF `defaultValues: false` TİP HATASI; bu yüzden `z.boolean().refine((v) => v === true, { message })` kullanılır (spec §2.1'in `z.literal` satırı bu planla DÜZELTİLDİ) |
| Test harness'ları | `register.test.tsx:23-36` (`AuthLayout` + memory router, `vi.mock('../../src/features/auth/api')`), `doldurVeGonder` `:52-62`; `invite.test.tsx:56-72` (`QueryClientProvider` + `useSession` mock); `login.test.tsx:33-46` (`AuthSplitLayout`); `auth-layout.test.tsx:10-21`; `auth-api-platform.test.ts:6-8` (`vi.mock('../../src/lib/supabase')`) |
| Mevcut çağrı beklentileri (kırılacak) | `register.test.tsx:75-79` `signUpOwner` `toHaveBeenCalledWith({fullName,email,password})`; `invite.test.tsx:113-116` `registerInvitee(TOKEN,{fullName,password})`; `tests/shared/auth.test.ts:25,31,32` `registerSchema.safeParse({fullName,email,password})` |
| Dialog | `components/ui/dialog.tsx` `DialogContent size?: 'md'|'lg'` (lg = `max-w-2xl`); `DialogTitle` h2, `DialogDescription` p; kapatma düğmesi `aria-label="Kapat"` hazır |
| Checkbox | `components/ui/checkbox.tsx` Radix `<button role="checkbox">`, `error` varyantı → `aria-invalid`; `forwardRef<HTMLButtonElement>` |
| Button | `variant: primary|secondary|ghost|danger`, `size: sm|md|lg`; `asChild` destekli (invite.tsx:147 `<Button asChild><Link>`); mailto emsali `organization-suspended.tsx:129-135` |
| e2e | `temel-akis.spec.ts:21-25` (register), `davet-giris.spec.ts:117-125`, `iletisim.spec.ts:99-103,129-133` (invite); `helpers/giris.ts` `sifreAlani()` = `getByRole('textbox', { name: /^Şifre/ })` |
| Odak iadesi çapaları | `login.tsx:107`, `admin-login.tsx:108-113` (signIn catch), `register.tsx:55`, `forgot-password.tsx:49`, `reset-password.tsx:40`, `invite.tsx:80` (kullanici_zaten_var dalı `:76-79` hariç); `dogrulama.tsx:151` `setMod` (`:220,235` çağrılar) |
| Bundle bütçesi | `check-bundle-budget.mjs` 260 KB gzip (entry + modulepreload). Fable ölçümü 2026-09-16 (`a61d47fd`): DSN kapalı **246,47 KB**, DSN açık **247,15 KB** → boşluk 12,85 KB (CI yorumundaki "0,16 KB" G57 dönemi, bayat). Yine de login.tsx/auth-layout.tsx'e STATİK ekleme YASAK; altbilgi `lazy` (metin gövdeleri ≈ 15 KB ham, entry'ye girmemeli) |
| Rate-limit pencereleri | GoTrue sign_in_sign_ups/token_verifications 5 dk sabit; e-posta `max_frequency` 60 sn varsayılan; EF `manage-mfa` 5/300 s (verify), 5/3600 s (recovery, regen) |

### Anti-pattern bekçileri (uydurma yok)
- Tetikleyici HİÇBİR koşulda `raise` etmez (GoTrue "Database error saving new user" 500'ü) — geçersiz/eksik meta veri satırı
  ATLAR, profil yine açılır.
- `raw_user_meta_data` yalnız INSERT anında okunur; sonradan `updateUser` ile değişmesi kaydı etkilemez (tetikleyici AFTER INSERT).
- Onay kutusu etiketinin İÇİNE düğme GÖMÜLMEZ (etiket tıklaması düğmeyi tetikler + iç içe etkileşimli içerik); "Oku" düğmesi
  etiketin dışında, `aria-label` ile.
- `login.tsx` ve `auth-layout.tsx` `features/legal/*`'ı yalnız `lazy(() => import(...))` ile alır; `metinler.ts`'i yalnız
  `platform-metin-modal.tsx` statik import eder.
- `SifreAlani` varsayılan etiketleri DEĞİŞMEZ (e2e `Şifreyi göster` / `/^Şifre/` seçicileri).
- `FormHata` DOM yerleşimi DEĞİŞMEZ (spec §3.5 belge kuralı).
- zod şemasında `z.literal(true)` KULLANILMAZ (Faz 0 tablosu).

---

## Dalga A — Veri katmanı: migration + pgTAP + EF + saf modül (1 koşu · `G61-A`)

> **KAPANDI 2026-09-16 — koşu `wf_265261db-cf9` (7 ajan, ≈ 0,88 M token, 38 dk, kabul tur 1).** Tur 0 RET, yüksek bulgu:
> 111 #13 `throws_ok(…,'42501')` mutasyona DUYARSIZDI — "grant yok" ile "grant var + RLS yazma politikası yok" aynı 42501'i
> üretir (Opus `grant insert` verip 17/17 yeşil gördü); tur 1'de `has_table_privilege('authenticated', …, 'INSERT') = false`
> ölçümüne geçti, plan(17) korundu. Orta (bloke etmedi, PLAN EKSİĞİ): Sonnet-A `mfa_aal2_kapisi` restrictive politikası +
> `destek_yazma_bekci` trigger'ını ekledi — repo kalıbı (66 #11 / 90 #53 kör-tarama bekçileri onlarsız kırmızı); spec §2.4 Rev. 1 +
> küresel kısıt satırı yazıldı, dosya listesi/kabul ölçütü değişmedi. Düşük (B'ye not): `legal-sql-paritesi` SQL desenini
> `new RegExp` ile JS'te koşar (JS↔JS); PostgreSQL POSIX davranışı yalnız 111 #8 ile dolaylı ölçülür — desen genişlerse hatırlanır.
> Sonnet-B'nin "kısmi" raporu paralel zamanlama artığıydı (A'nın migration'ı diske düşmeden test koştu), kod değişikliği gerekmedi.
> Fable kapısı: `db reset` temiz · pgTAP **116 / 5603 PASS** (115/5586 → +1 dosya, +17 assert) · `tsc` temiz · lint temiz ·
> `deno check` temiz · hedefli vitest 2 dosya / 18 test · `git diff --stat` tam 6 dosya. Commit `feat(g61)` aşağıda.

**Dosyalar (Opus böler; öneri Sonnet-A SQL, Sonnet-B EF + vitest):**
- `supabase/migrations/20260916100000_g61_hukuki_onay.sql` — YENİ.
- `supabase/tests/database/111_g61_hukuki_onay.sql` — YENİ.
- `supabase/functions/_shared/hukuki-surum.ts` — YENİ (saf, import satırı YOK).
- `supabase/functions/accept-invite/index.ts` — `register` dalı.
- `apps/web/tests/functions/hukuki-surum.test.ts` — YENİ.
- `apps/web/tests/legal-sql-paritesi.test.ts` — YENİ (Dalga B'de genişler).

**Arayüzler (Opus ÖNCEDEN yazar):**
- `_shared/hukuki-surum.ts` dışa aktarımları: `HUKUKI_SURUM_DESENI: RegExp`, `HUKUKI_SURUM_TAVAN = 40`,
  `hukukiSurumGecerliMi(deger: unknown): deger is string`.
- Meta veri anahtarları (EF yazar, tetikleyici okur): `legal_aydinlatma_surum`, `legal_kosullar_surum`, `legal_kanal`
  (`'invite'` EF'te sabit; `'register'` Dalga B istemcisinde).
- EF gövde alanları: `aydinlatmaSurum`, `kosullarSurum` (string; geçersiz → `400 { error: 'bilinmeyen' }`).
- SQL desen literal'i (üç yerde AYNI): `'^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$'`.

### A1 — `_shared/hukuki-surum.ts`

```ts
// supabase/functions/_shared/hukuki-surum.ts — G61 Dalga A. Hukuki metin sürüm
// deseninin SAF tanımı: EF (accept-invite) ve vitest aynası (apps/web/tests/
// functions/hukuki-surum.test.ts) aynı modülü okur. BU DOSYADA İMPORT SATIRI
// YOKTUR (rol-mantik.ts kalıbı: Deno sözdizimi yok, vitest doğrudan import eder).
// SQL aynası: 20260916100000_g61_hukuki_onay.sql CHECK + handle_new_user
// ('^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$'); istemci aynası features/legal/surumler.ts.
// Parite bekçisi: apps/web/tests/legal-sql-paritesi.test.ts.
export const HUKUKI_SURUM_DESENI = /^v\d+\.\d+-\d{4}-\d{2}$/;
export const HUKUKI_SURUM_TAVAN = 40;

export function hukukiSurumGecerliMi(deger: unknown): deger is string {
  return typeof deger === 'string' && deger.length <= HUKUKI_SURUM_TAVAN && HUKUKI_SURUM_DESENI.test(deger);
}
```

### A2 — EF `accept-invite` `register` dalı

```ts
import { hukukiSurumGecerliMi } from '../_shared/hukuki-surum.ts';
// body tipi:
let body: { action?: string; token?: string; fullName?: string; password?: string; aydinlatmaSurum?: unknown; kosullarSurum?: unknown };
// register dalı, mevcut fullName/password kontrollerinden HEMEN SONRA:
const { fullName, password, aydinlatmaSurum, kosullarSurum } = body;
// G61 — hukuki onay sürümleri ZORUNLU (UI zaten kutular işaretlenmeden
// göndermez; burası biçim kapısı). Yeni hata kodu AÇILMAZ — fullName/password
// kısa dalıyla aynı sınıf.
if (!hukukiSurumGecerliMi(aydinlatmaSurum) || !hukukiSurumGecerliMi(kosullarSurum)) return json(400, { error: 'bilinmeyen' });
// createUser:
user_metadata: {
  full_name: fullName.trim(),
  legal_aydinlatma_surum: aydinlatmaSurum,
  legal_kosullar_surum: kosullarSurum,
  legal_kanal: 'invite',
},
```
`accept` dalı ve `known` listesi DEĞİŞMEZ. Dosya başı yorumuna G61 cümlesi.

### A3 — Migration `20260916100000_g61_hukuki_onay.sql`

```sql
-- G61 Dalga A — hesap sahibinin platform hukuki metin onayları.
-- Spec: docs/superpowers/specs/2026-09-16-g61-giris-deneyimi-design.md §2.4.
-- Geri alma (rollback):
--   drop table if exists public.user_legal_acceptances;
--   create or replace function public.handle_new_user()
--   returns trigger language plpgsql security definer set search_path = public as $$
--   begin
--     insert into public.profiles (id, full_name)
--     values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
--     return new;
--   end; $$;
--
-- organization_id KOLONU YOK — hesap düzeyi tablo (`profiles`/`rate_limits`/
-- `mfa_recovery_codes` ailesi, teknik-mimari §7.2u); §4 "ilk kolon org_id"
-- kuralının bilinçli istisnası. Yazma YALNIZ handle_new_user tetikleyicisiyle
-- (DEFINER); istemcinin yazma/silme yolu YOK (RLS yazma politikası yok +
-- yalnız SELECT grant). Sürüm istemci beyanıdır; sunucu kapısı zaman damgası
-- (now()) + biçim CHECK'idir (spec §0 gerekçesi).

create table public.user_legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  metin_turu text not null check (metin_turu in ('platform_aydinlatma','kullanim_kosullari')),
  surum text not null check (surum ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(surum) <= 40),
  kanal text not null check (kanal in ('register','invite')),
  accepted_at timestamptz not null default now(),
  constraint user_legal_acceptances_tekil unique (user_id, metin_turu, surum)
);
comment on table public.user_legal_acceptances is
  'G61 — hesap sahibinin platform hukuki metin onaylari (platform_aydinlatma okundu / kullanim_kosullari kabul). organization_id YOK: hesap duzeyi. Yazma yalniz handle_new_user tetikleyicisi; istemci yazamaz/silemez.';

alter table public.user_legal_acceptances enable row level security;
create policy "user_legal_acceptances_select_own" on public.user_legal_acceptances
  for select using (user_id = auth.uid());
-- yazma politikası BİLEREK YOK.
grant select on public.user_legal_acceptances to authenticated;  -- G40 kapalı model: açık grant

-- handle_new_user genişler: profil satırından SONRA meta verideki onaylar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_kanal text := new.raw_user_meta_data->>'legal_kanal';
  v_aydinlatma text := new.raw_user_meta_data->>'legal_aydinlatma_surum';
  v_kosullar text := new.raw_user_meta_data->>'legal_kosullar_surum';
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));

  -- G61 — kanal geçerli VE sürüm desene uyuyorsa satır; aksi hâlde o tür
  -- ATLANIR (hesap yine açılır — kapı arayüzdedir, sunucu kaydeder). HİÇBİR
  -- koşulda raise YOK (GoTrue signup 500'e düşmesin).
  if v_kanal in ('register','invite') then
    if v_aydinlatma ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(v_aydinlatma) <= 40 then
      insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
      values (new.id, 'platform_aydinlatma', v_aydinlatma, v_kanal);
    end if;
    if v_kosullar ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(v_kosullar) <= 40 then
      insert into public.user_legal_acceptances (user_id, metin_turu, surum, kanal)
      values (new.id, 'kullanim_kosullari', v_kosullar, v_kanal);
    end if;
  end if;
  return new;
end; $$;
-- G40 §4.2 md.8 — fonksiyon migration'ı üçlü revoke yazar (create or replace
-- ACL'yi korur; kural gereği yine açık yazılır). Trigger çağrısı EXECUTE
-- istemez (G40 sonrası signup çalışmaya devam etti — hafıza notu).
revoke all on function public.handle_new_user() from public, anon, authenticated;
```
**Koşuda eklendi (plan eksiği, Opus orta bulgusu — spec §2.4 Rev. 1):** tablo tanımından sonra `mfa_aal2_kapisi` restrictive
politikası + `destek_yazma_bekci` trigger'ı (küresel kısıt satırı); geri alma yorumu ikisini de kapsar.

### A4 — pgTAP `111_g61_hukuki_onay.sql` (fikstür öneki `63`)

Baş yorum 110 kalıbı; `select plan(17);`. Fikstür: 5 `auth.users` satırı (postgres rolü):
- A63 `aaaaaa63-…0001` tam meta veri `{"full_name":"A63","legal_aydinlatma_surum":"v0.1-2026-09","legal_kosullar_surum":"v0.1-2026-09","legal_kanal":"register"}`
- B63 `bbbbbb63-…0001` aynı, `legal_kanal":"invite"`
- C63 yalnız `{"full_name":"C63"}`
- D63 `{"full_name":"D63","legal_aydinlatma_surum":"1.0","legal_kosullar_surum":"v0.1-2026-09","legal_kanal":"register"}` (ilk sürüm bozuk)
- E63 `{"full_name":"E63","legal_aydinlatma_surum":"v0.1-2026-09","legal_kosullar_surum":"v0.1-2026-09"}` (kanal yok)

Assert'ler (`plan(17)`; her `-- N` yorumu ardışık; K4: #13-#16 negatiflerin pozitif eşi #11):
1. A63: `profiles` 1 satır (tetikleyici profil açtı).
2. A63: `user_legal_acceptances` tür kümesi = `{platform_aydinlatma, kullanim_kosullari}` (2 satır).
3. A63: 2 satırda da `kanal = 'register'`.
4. A63: `accepted_at` sunucu saati — her satırda `abs(extract(epoch from now() - accepted_at)) < 5`.
5. B63: 2 satır, ikisi de `kanal = 'invite'`.
6. C63: `profiles` 1 satır (meta verisiz hesap yine açıldı).
7. C63: onay 0 satır.
8. D63: `kullanim_kosullari` 1 satır VE `platform_aydinlatma` 0 satır (bozuk sürüm yalnız kendi türünü düşürür).
9. E63: `profiles` 1 satır.
10. E63: onay 0 satır (kanal eksik → ikisi de atlanır).
11. İzolasyon pozitif: `set local role authenticated` + A63 JWT → `count(*)` = 2.
12. İzolasyon negatif: B63 JWT → `count(*) where user_id = A63` = 0 (B kendi 2 satırını görür, toplam 2).
13. `authenticated` (A63 JWT) insert → `throws_ok(…, '42501')`.
14. `authenticated` update (`set surum = 'v9.9-2099-01'`) → `throws_ok(…, '42501')`.
15. `authenticated` delete → `throws_ok(…, '42501')`.
16. `anon` (`set local role anon`) select → `throws_ok(…, '42501')`.
17. `reset role` (postgres) tekil kısıt: A63 için ikinci `platform_aydinlatma`/`v0.1-2026-09` insert → `throws_ok(…, '23505')`.

Rol dönüşü: her negatiften sonra `reset role` (110/94 kalıbı). Dosya `select * from finish(); rollback;` ile biter.

### A5 — vitest `tests/functions/hukuki-surum.test.ts`

```ts
import { describe, expect, it } from 'vitest';
// EF aynası — apps/web dışından relative import; hukuki-surum.ts SAF TS'tir (rol-mantik.test.ts kalıbı).
import { HUKUKI_SURUM_DESENI, HUKUKI_SURUM_TAVAN, hukukiSurumGecerliMi } from '../../../../supabase/functions/_shared/hukuki-surum';

describe('hukukiSurumGecerliMi', () => {
  it.each(['v0.1-2026-09', 'v1.0-2026-12', 'v12.34-2030-01'])('geçerli: %s', (s) => expect(hukukiSurumGecerliMi(s)).toBe(true));
  it.each(['1.0', 'v1-2026-09', 'v1.0-26-09', 'v1.0-2026-9', 'V1.0-2026-09', ' v1.0-2026-09', 'v1.0-2026-09\n', ''])('geçersiz: %j', (s) =>
    expect(hukukiSurumGecerliMi(s)).toBe(false));
  it('string olmayan girdi düşer', () => { for (const v of [undefined, null, 1, true, {}, []]) expect(hukukiSurumGecerliMi(v)).toBe(false); });
  it('40 karakter tavanı', () => {
    expect(HUKUKI_SURUM_TAVAN).toBe(40);
    expect(hukukiSurumGecerliMi('v' + '1'.repeat(30) + '.0-2026-09')).toBe(false);
  });
  it('desen ^…$ çapalı', () => expect(HUKUKI_SURUM_DESENI.source.startsWith('^') && HUKUKI_SURUM_DESENI.source.endsWith('$')).toBe(true));
});
```

### A6 — vitest `tests/legal-sql-paritesi.test.ts` (Dalga A çekirdeği)

`platform-sabit-sql-paritesi.test.ts` kalıbı (`import.meta.glob` `?raw`, `yorumsuz()`): migration `20260916100000_g61_hukuki_onay.sql`
kaynağını bulur (kör-tarama sigortası: tam 1 dosya, > 500 karakter); yorumsuz metinde `~ '<desen>'` literal'lerini regex ile toplar
(`/~\s*'([^']+)'/g`) → tam **3** eşleşme, hepsi AYNI literal; o literal'den `new RegExp(literal)` kurar (POSIX ERE bu desende JS ile
birebir) ve A5'teki geçerli/geçersiz örnek dizisini hem SQL deseni hem `HUKUKI_SURUM_DESENI` ile koşar → sonuç dizileri eşit.
Ayrıca `metin_turu in ('platform_aydinlatma','kullanim_kosullari')` CHECK'i yakalanır ve küme `['platform_aydinlatma','kullanim_kosullari']`
ile eşit (Dalga B bu asserti `HUKUKI_METIN_TURLERI` importuna bağlar). Mutasyon notu yorumda: SQL deseni değişirse örnek dizisi
farklı sonuç verir → kırmızı.

**Kabul ölçütleri (Opus koşar):**
1. `npx -y supabase@2.116.0 db reset` temiz (migration uygulanır); `npx -y supabase@2.116.0 test db` TAMAMI PASS; 111 dosyası
   `plan(N)` = gerçek sayı; `95_g40_grant_paritesi.sql` DEĞİŞMEDEN yeşil (kırmızıysa → `yukseltildi`, Fable).
2. Mutasyon kanıtı (Opus, canlı DB'de `psql`, migration dosyasına DOKUNMADAN, sonra `db reset`): (a) `drop policy
   user_legal_acceptances_select_own` → #11 kırmızı; (b) `grant insert on user_legal_acceptances to authenticated` → #13 kırmızı;
   (c) tetikleyici `if v_kanal in (...)` şartı `true` yapılınca (geçici `create or replace`) #10 kırmızı.
3. `npx -y deno@2 check supabase/functions/accept-invite/index.ts` temiz; `cd apps/web && npx tsc --noEmit` temiz;
   `npx vitest run tests/functions/hukuki-surum.test.ts tests/legal-sql-paritesi.test.ts` yeşil.
4. EF davranışı (Opus okuma + Sonnet kanıtı): `register` gövdesinde `aydinlatmaSurum` eksik/bozukken `400 bilinmeyen`; geçerliyken
   `user_metadata` üç yeni anahtar taşır, `legal_kanal` literal `'invite'`; `accept` dalı diff'te YOK.
5. Migration baş yorumunda geri alma SQL'i (tablo drop + eski fonksiyon gövdesi) ve üçlü revoke satırı var; `grant` yalnız
   `select … to authenticated` (grep `grant ` = 1 satır).
6. Sahiplik: `git diff --stat` yalnız 6 dosya (5 yeni + EF).

**Yasaklar:** başka migration/tetikleyici/policy; `service_role` grant'i; yeni EF hata kodu; `packages/shared` ve istemci dosyaları
(Dalga B); `raise` içeren tetikleyici gövdesi; `has_index`.

**Geçiş notu:** Dalga A ile Dalga B commit'leri arasında yerel davet-kabul akışı (EF sürüm ister, istemci henüz göndermez) çalışmaz —
bilinçli, aynı oturumda kapanır; e2e Dalga D'de koşar.

---

## Dalga B — `features/legal` + şema + API + ekranlar + testler + e2e (1 koşu · `G61-B`)

> **KAPANDI 2026-09-16 — koşu `wf_d577bdee-09f` (7 ajan, ≈ 1,06 M token, 42 dk, kabul tur 1).** Tur 0 RET, iki yüksek bulgu,
> ikisi de PLAN KEŞİF EKSİĞİ (Sonnet kusuru değil): (1) `tests/features/invite-api.test.ts` Faz 0 çapalarında yoktu —
> `registerInvitee` gövde beklentisi 4 alanlı kaldı → tsc TS2345 ×2 + 1 test kırmızı; (2) `e2e/veli-portal.spec.ts` de davet
> formunu dolduruyor (Faz 0 grep'i `/invite/` kalıbını kaçırdı) → `saas-e2e` kırılırdı. Tur 1'de ikisi de kapatıldı; **dosya
> listesi +2 (26 → 28)** — kullanıcıya kapanış raporunda bildirildi (kabul ölçütü/davranış değişmedi, yalnız test kapsamı).
> Düşük: `legal-sql-paritesi` desen çıkarımı `surum ~ '…'` bağlamına çapalandı; ikinci çıkarım (satır ~88-98) çapasız kaldı
> (migration'a yeni regex literali girerse daraltılır — E notu). Süreç dersi: düzeltme turunda iki Sonnet AYNI atanmamış dosyaya
> paralel dokundu (çift import satırı, biri düzeltti) — sonuç tekil ve doğru; ileride tur bulguları TEK sahibe atanır (Opus notu).
> Sonnet-A plan dosyasına (25→26 aritmetiği) dokundu — docs Fable alanıdır; bu docs commit'inde Fable'ın satırı geçerli.
> Fable kapısı: `tsc` temiz · lint temiz · hedefli vitest **16 dosya / 161 test** yeşil (Opus tam paket 316 / 5915) · build temiz ·
> bundle DSN açık **247,87 KB** (+0,72 KB, lazy stub; `platform-metin-modal` chunk'ı 5,50 KB gz, `hukuk-altbilgi` 0,95 KB) ·
> metinler: aydınlatma 4 966 karakter / 9 başlık, koşullar 6 664 / 13 başlık, `@`/`İLK ADIM`/`superhookman` 0. Commit `feat(g61)` aşağıda.

**Dosyalar (Opus böler; öneri Sonnet-A = legal özelliği + kabuklar + kendi testleri; Sonnet-B = shared şema + API + register/invite +
testleri + e2e):**
- YENİ `apps/web/src/features/legal/surumler.ts`, `metinler.ts`, `messages.ts`, `components/platform-metin-modal.tsx`,
  `components/hukuk-altbilgi.tsx`, `components/hukuk-onay-kutulari.tsx`.
- `apps/web/src/components/layout/auth-layout.tsx`, `apps/web/src/routes/auth/login.tsx` (lazy altbilgi).
- `packages/shared/src/auth.ts` (register/invite şemaları).
- `apps/web/src/features/auth/api.ts` (`signUpOwner`, `registerInvitee`).
- `apps/web/src/routes/auth/register.tsx`, `apps/web/src/routes/auth/invite.tsx` (onay kutuları + defaultValues).
- Testler: YENİ `apps/web/tests/features/legal-modal.test.tsx`, `tests/features/legal-altbilgi.test.tsx`,
  `tests/features/auth-api-legal.test.ts`, `tests/legal-lazy-guard.test.ts`; GÜNCELLENEN `tests/shared/auth.test.ts`,
  `tests/routes/register.test.tsx`, `tests/routes/register-turnstile.test.tsx` (form dolduran 2 test kutuları işaretler),
  `tests/routes/invite.test.tsx`, `tests/routes/login.test.tsx`, `tests/ui/auth-layout.test.tsx`,
  `tests/legal-sql-paritesi.test.ts` (Dalga A dosyası — tür + sürüm sabitleri assert'i eklenir).
- E2E: `apps/web/e2e/temel-akis.spec.ts`, `apps/web/e2e/davet-giris.spec.ts`, `apps/web/e2e/iletisim.spec.ts`.

**Arayüzler (Opus ÖNCEDEN yazar; iki Sonnet de buna göre kodlar):**
```ts
// features/legal/surumler.ts
export const HUKUKI_METIN_TURLERI = ['platform_aydinlatma', 'kullanim_kosullari'] as const;
export type HukukiMetinTuru = (typeof HUKUKI_METIN_TURLERI)[number];
export const HUKUKI_METIN_SURUMLERI: Record<HukukiMetinTuru, string> = { platform_aydinlatma: 'v0.1-2026-09', kullanim_kosullari: 'v0.1-2026-09' };
export const HUKUKI_SURUM_DESENI = /^v\d+\.\d+-\d{4}-\d{2}$/;   // _shared/hukuki-surum.ts aynası (parite testi)
// features/legal/metinler.ts
export const HUKUKI_METINLER: Record<HukukiMetinTuru, string>;   // düz metin gövdeleri, her biri ≤ 12 000 karakter
// features/legal/messages.ts
export const LEGAL_METIN = {
  baslik: { platform_aydinlatma: 'Platform Aydınlatma Metni', kullanim_kosullari: 'Kullanım Koşulları' },
  altbilgi: { aydinlatma: 'Aydınlatma Metni', kosullar: 'Kullanım Koşulları', destek: 'Destek', destekKonu: (urun: string) => `${urun} — destek` },
  modal: { surum: (s: string) => `Sürüm ${s}`, isletmeci: 'İşletmeci', iletisim: 'İletişim' },
  onay: { aydinlatmaEtiket: "Platform Aydınlatma Metni'ni okudum", kosullarEtiket: "Kullanım Koşulları'nı kabul ediyorum", oku: 'Oku', okuAria: (baslik: string) => `${baslik} metnini aç` },
} as const;
// components
export interface PlatformMetinModalProps { tur: HukukiMetinTuru; open: boolean; onOpenChange: (open: boolean) => void }
export function PlatformMetinModal(props: PlatformMetinModalProps): JSX.Element;  export default PlatformMetinModal;
export function HukukAltbilgi(): JSX.Element;                                       export default HukukAltbilgi;
export interface HukukOnayAlanlari { aydinlatmaOkundu: boolean; kosullarKabul: boolean }
export function HukukOnayKutulari<T extends FieldValues & HukukOnayAlanlari>(props: { control: Control<T> }): JSX.Element;
// packages/shared/src/auth.ts
const onayZorunlu = z.boolean().refine((v) => v === true, { message: 'Devam etmek için onaylamalısın' });
export const registerSchema = z.object({ fullName, email: emailSchema, password, aydinlatmaOkundu: onayZorunlu, kosullarKabul: onayZorunlu });
export const inviteAcceptSchema = z.object({ fullName, password, aydinlatmaOkundu: onayZorunlu, kosullarKabul: onayZorunlu });
```

### B1 — `metinler.ts` içerik (Sonnet yazar; spec §1.2 başlıkları BAĞLAYICI)

Dosya başı yorumu (G31 çerçevesi): "Mevzuat aktarımına dayalı EN İYİ ÇABA ürünüdür, hukuki tavsiye DEĞİLDİR; yayın öncesi hukukçu
incelemesi bekliyor (yol haritası U1). Sürüm `surumler.ts`'te; metin değişince sürüm yükselir, eski metin git geçmişindedir."
Gövde düz metin (markdown işareti YOK; bölüm başlıkları BÜYÜK HARF + boş satır). Metne okul adı, e-posta, unvan, adres GÖMÜLMEZ;
"işbu metnin üstünde belirtilen işletmeci" ifadesi kullanılır. Sayısal örnek: aydınlatma ≈ 4 500-7 000 karakter (9 bölüm), koşullar
≈ 6 000-9 000 karakter (13 bölüm); tavan 12 000 (test ölçer).

### B2 — Bileşenler

`platform-metin-modal.tsx`:
```tsx
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { URUN_ADI } from '../../../lib/brand';
import { DESTEK_EPOSTA } from '../../../lib/destek';
import { HUKUKI_METIN_SURUMLERI, type HukukiMetinTuru } from '../surumler';
import { HUKUKI_METINLER } from '../metinler';
import { LEGAL_METIN } from '../messages';

export interface PlatformMetinModalProps { tur: HukukiMetinTuru; open: boolean; onOpenChange: (open: boolean) => void }

export function PlatformMetinModal({ tur, open, onOpenChange }: PlatformMetinModalProps) {
  const M = LEGAL_METIN.modal;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{LEGAL_METIN.baslik[tur]}</DialogTitle>
          <DialogDescription>{M.surum(HUKUKI_METIN_SURUMLERI[tur])}</DialogDescription>
        </DialogHeader>
        {/* İşletmeci kimliği metne GÖMÜLMEZ (K8 ilkesi) — canlı sabitten ayrı blok. */}
        <div className="flex flex-col gap-0.5 rounded-lg border border-natural-border bg-natural-surface p-3 text-caption">
          <p className="text-natural-text"><span className="font-semibold">{M.isletmeci}:</span> {URUN_ADI}</p>
          <p className="text-natural-text-secondary"><span className="font-semibold text-natural-text">{M.iletisim}:</span> {DESTEK_EPOSTA}</p>
        </div>
        <p className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-body text-natural-text">{HUKUKI_METINLER[tur]}</p>
      </DialogContent>
    </Dialog>
  );
}
export default PlatformMetinModal;
```

`hukuk-altbilgi.tsx`:
```tsx
import { lazy, Suspense, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { URUN_ADI } from '../../../lib/brand';
import { DESTEK_EPOSTA } from '../../../lib/destek';
import type { HukukiMetinTuru } from '../surumler';
import { LEGAL_METIN } from '../messages';
// Metin gövdeleri (metinler.ts) YALNIZ modal chunk'ında — burada statik import YOK (legal-lazy-guard).
const PlatformMetinModal = lazy(() => import('./platform-metin-modal'));

export function HukukAltbilgi() {
  const [acik, setAcik] = useState<HukukiMetinTuru | null>(null);
  const A = LEGAL_METIN.altbilgi;
  return (
    <footer className="flex flex-wrap items-center justify-center gap-1 text-caption text-natural-text-muted">
      <Button type="button" variant="ghost" size="sm" onClick={() => setAcik('platform_aydinlatma')}>{A.aydinlatma}</Button>
      <span aria-hidden>·</span>
      <Button type="button" variant="ghost" size="sm" onClick={() => setAcik('kullanim_kosullari')}>{A.kosullar}</Button>
      <span aria-hidden>·</span>
      <Button asChild variant="ghost" size="sm">
        <a href={`mailto:${DESTEK_EPOSTA}?subject=${encodeURIComponent(A.destekKonu(URUN_ADI))}`}>{A.destek}</a>
      </Button>
      {acik ? (
        <Suspense fallback={null}>
          <PlatformMetinModal tur={acik} open onOpenChange={(o) => { if (!o) setAcik(null); }} />
        </Suspense>
      ) : null}
    </footer>
  );
}
export default HukukAltbilgi;
```

`hukuk-onay-kutulari.tsx`:
```tsx
import { lazy, Suspense, useId, useState } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Checkbox } from '../../../components/ui/checkbox';
import { Button } from '../../../components/ui/button';
import type { HukukiMetinTuru } from '../surumler';
import { LEGAL_METIN } from '../messages';
const PlatformMetinModal = lazy(() => import('./platform-metin-modal'));

export interface HukukOnayAlanlari { aydinlatmaOkundu: boolean; kosullarKabul: boolean }
const KUTULAR: { alan: keyof HukukOnayAlanlari; tur: HukukiMetinTuru; etiket: string }[] = [
  { alan: 'aydinlatmaOkundu', tur: 'platform_aydinlatma', etiket: LEGAL_METIN.onay.aydinlatmaEtiket },
  { alan: 'kosullarKabul', tur: 'kullanim_kosullari', etiket: LEGAL_METIN.onay.kosullarEtiket },
];

// FormField KULLANILMAZ (etiketi kontrolün ÜSTÜNE koyar; kutu etiketi sağda) —
// FormField'ın id/aria-describedby/role=alert sözleşmesi elle uygulanır.
// "Oku" düğmesi etiketin DIŞINDA (iç içe etkileşimli içerik yasağı).
export function HukukOnayKutulari<T extends FieldValues & HukukOnayAlanlari>({ control }: { control: Control<T> }) {
  const [acik, setAcik] = useState<HukukiMetinTuru | null>(null);
  const idKok = useId();
  return (
    <div className="flex flex-col gap-3">
      {KUTULAR.map((k) => {
        const id = `${idKok}-${k.alan}`;
        const hataId = `${id}-hata`;
        return (
          <Controller
            key={k.alan}
            control={control}
            name={k.alan as FieldPath<T>}
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <div className="flex min-h-touch items-center gap-2">
                  <Checkbox
                    id={id}
                    ref={field.ref}
                    checked={field.value === true}
                    onCheckedChange={(v) => field.onChange(v === true)}
                    onBlur={field.onBlur}
                    error={Boolean(fieldState.error)}
                    aria-describedby={fieldState.error ? hataId : undefined}
                  />
                  <label htmlFor={id} className="flex min-h-touch items-center text-body text-natural-text">{k.etiket}</label>
                  <Button type="button" variant="ghost" size="sm" aria-label={LEGAL_METIN.onay.okuAria(LEGAL_METIN.baslik[k.tur])} onClick={() => setAcik(k.tur)}>
                    {LEGAL_METIN.onay.oku}
                  </Button>
                </div>
                {fieldState.error ? (
                  <p id={hataId} role="alert" className="text-caption text-semantic-danger">{fieldState.error.message}</p>
                ) : null}
              </div>
            )}
          />
        );
      })}
      {acik ? (
        <Suspense fallback={null}>
          <PlatformMetinModal tur={acik} open onOpenChange={(o) => { if (!o) setAcik(null); }} />
        </Suspense>
      ) : null}
    </div>
  );
}
```

### B3 — Kabuklar

`auth-layout.tsx`: `const HukukAltbilgi = lazy(() => import('../../features/legal/components/hukuk-altbilgi'));` ; `<main>`'den SONRA,
`<Toaster />`'dan ÖNCE `<Suspense fallback={null}><HukukAltbilgi /></Suspense>` (footer `main` DIŞINDA → contentinfo landmark;
G42 K5 sözleşmesi korunur). Başlık yorumuna G61 cümlesi.

`login.tsx`: aynı lazy import (TurnstileWidget kalıbı, entry bütçesi gerekçesi yorumda); güven şeridi `<p>`'si AYNEN kalır, hemen altına
`<Suspense fallback={null}><HukukAltbilgi /></Suspense>` (form sütununun son çocuğu). `AuthSplitLayout` DEĞİŞMEZ.

### B4 — Şema + API + ekranlar

`packages/shared/src/auth.ts`: arayüz bloğundaki iki şema; yorum: "zod 4 — `z.literal(true)` çıkarımı `true` literal tipi verir, RHF
`defaultValues:false` ile çelişir; `boolean().refine`". `loginSchema`/`forgot`/`reset` DEĞİŞMEZ.

`features/auth/api.ts`:
```ts
import { HUKUKI_METIN_SURUMLERI } from '../legal/surumler';
// signUpOwner options.data:
data: {
  full_name: input.fullName,
  // G61 — hukuki onay sürümleri (spec §2.2): kutular şemada true zorunlu;
  // burada ikinci kapı YOK (tek kaynak şema). handle_new_user bunları
  // user_legal_acceptances satırlarına çevirir; kanal 'register'.
  legal_aydinlatma_surum: HUKUKI_METIN_SURUMLERI.platform_aydinlatma,
  legal_kosullar_surum: HUKUKI_METIN_SURUMLERI.kullanim_kosullari,
  legal_kanal: 'register',
},
// registerInvitee body:
body: { action: 'register', token, fullName: input.fullName, password: input.password,
        aydinlatmaSurum: HUKUKI_METIN_SURUMLERI.platform_aydinlatma, kosullarSurum: HUKUKI_METIN_SURUMLERI.kullanim_kosullari },
```

`register.tsx`: `defaultValues: { fullName: '', email: '', password: '', aydinlatmaOkundu: false, kosullarKabul: false }`; şifre
`FormField`'ından SONRA, Turnstile bloğundan ÖNCE `<HukukOnayKutulari control={form.control} />`. `invite.tsx`: `defaultValues:
{ fullName: '', password: '', aydinlatmaOkundu: false, kosullarKabul: false }`; oturumsuz form dalında şifre alanından SONRA,
`<FormHata>`'dan ÖNCE aynı bileşen. `signUpOwner(values, …)` / `registerInvitee(inviteToken, values)` çağrıları AYNEN (values artık
iki boolean taşır — API yok sayar).

### B5 — Testler (kod)

`tests/shared/auth.test.ts`: mevcut `registerSchema.safeParse({...})` çağrılarına `aydinlatmaOkundu: true, kosullarKabul: true`
eklenir; yeni: `it('register: onay kutuları false ise iki alanda Türkçe mesaj', …)` → `issues` içinde `path` `['aydinlatmaOkundu']` ve
`['kosullarKabul']`, mesaj `'Devam etmek için onaylamalısın'`; invite aynı.

`tests/routes/register.test.tsx` — (`within` ve `URUN_ADI` import edilir) `doldurVeGonder` iki kutuyu işaretler (`await user.click(screen.getByRole('checkbox', { name: /Aydınlatma Metni/ }))`
+ `/Kullanım Koşulları/`); `:75` beklentisi `{ fullName, email, password, aydinlatmaOkundu: true, kosullarKabul: true }`. Yeni testler:
```tsx
it('onay kutuları işaretsizken submit: iki role=alert "Devam etmek için onaylamalısın", signUpOwner ÇAĞRILMAZ (G61)', async () => {
  const user = userEvent.setup(); renderRegister();
  await user.type(screen.getByLabelText('Ad Soyad', { exact: false }), 'Ayşe Yılmaz');
  await user.type(screen.getByLabelText('E-posta', { exact: false }), 'ayse@okul.com');
  await user.type(screen.getByLabelText('Şifre', { exact: false, selector: 'input' }), 'x'.repeat(10));
  await user.click(screen.getByRole('button', { name: 'Hesap Oluştur' }));
  const alerts = await screen.findAllByText('Devam etmek için onaylamalısın');
  expect(alerts).toHaveLength(2);
  expect(mockedSignUpOwner).not.toHaveBeenCalled();
  expect(screen.getByRole('checkbox', { name: /Aydınlatma Metni/ })).toHaveAttribute('aria-invalid', 'true');
});
it('"Oku" düğmesi Platform Aydınlatma modalını açar: başlık + sürüm + işletmeci satırı (G61)', async () => {
  const user = userEvent.setup(); renderRegister();
  await user.click(screen.getByRole('button', { name: "Platform Aydınlatma Metni metnini aç" }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('heading', { name: 'Platform Aydınlatma Metni' })).toBeInTheDocument();
  expect(within(dialog).getByText('Sürüm v0.1-2026-09')).toBeInTheDocument();
  expect(within(dialog).getByText(URUN_ADI)).toBeInTheDocument();
});
```
`tests/routes/invite.test.tsx` — dosyadaki TÜM oturumsuz form dolduran testler (`:96-129` akış, `:174` davet_suresi_dolmus, `:194` kullanici_zaten_var) iki kutuyu işaretler; `:113` beklentisi iki boolean ekler; yeni: işaretsiz submit →
`registerInvitee` çağrılmaz + 2 alert; oturumlu (`session('authenticated')`, e-posta eşleşir) dalda `queryByRole('checkbox')` YOK.

`tests/features/auth-api-legal.test.ts` (auth-api-platform kalıbı; `supabase.auth.signUp` + `supabase.functions.invoke` mock):
signUpOwner → `signUp` `options.data` `{ full_name, legal_aydinlatma_surum: 'v0.1-2026-09', legal_kosullar_surum: 'v0.1-2026-09',
legal_kanal: 'register' }` (değerler `HUKUKI_METIN_SURUMLERI`'nden okunur, literal DEĞİL) ve captcha yokken `captchaToken` anahtarı YOK;
registerInvitee → `invoke('accept-invite', { body: { action:'register', token, fullName, password, aydinlatmaSurum, kosullarSurum } })`.

`tests/features/legal-modal.test.tsx`: `PlatformMetinModal` doğrudan `open` render → `dialog` içinde başlık, "Sürüm v0.1-2026-09",
`URUN_ADI`, `DESTEK_EPOSTA`, gövde `HUKUKI_METINLER[tur]`'un ilk 40 karakteri; iki tür için `it.each`; metin uzunluğu ≤ 12 000 ve
`HUKUKI_METIN_SURUMLERI` değerleri `HUKUKI_SURUM_DESENI`'nden geçer; gövdede `DESTEK_EPOSTA` ve `'@'` GEÇMEZ (kimlik gömülmez).

`tests/features/legal-altbilgi.test.tsx`: `HukukAltbilgi` render → üç öğe (`button` "Aydınlatma Metni", `button` "Kullanım Koşulları",
`link` "Destek" `href` `mailto:${DESTEK_EPOSTA}?subject=…`); başlangıçta `queryByRole('dialog')` null (lazy, mount yok); "Kullanım
Koşulları" tıklanınca `findByRole('dialog')` başlık "Kullanım Koşulları"; kapatma (`Kapat`) sonrası dialog yok.

`tests/ui/auth-layout.test.tsx`: yeni `it('hukuk altbilgisi main DIŞINDA contentinfo olarak render edilir (G61)')` →
`await screen.findByRole('contentinfo')` + içinde "Destek" bağlantısı; `main` `contentinfo` içermez.
`tests/routes/login.test.tsx`: yeni `it('güven şeridi altında hukuk altbilgisi: iki düğme + destek bağlantısı (G61)')` → `findByRole('button',
{ name: 'Aydınlatma Metni' })`, `getByText('KVKK uyumlu · Kimlik verileri şifreli')` hâlâ var.

`tests/legal-lazy-guard.test.ts` (appshell-lazy-guard kalıbı, `?raw` glob): (1) `routes/auth/login.tsx` ve
`components/layout/auth-layout.tsx` kaynağında `^import .*features/legal` satırı YOK ve `lazy(() => import('../../features/legal/components/hukuk-altbilgi'))`
literal'i VAR; (2) `hukuk-altbilgi.tsx` + `hukuk-onay-kutulari.tsx` kaynağında `from '../metinler'` YOK, `lazy(() => import('./platform-metin-modal'))` VAR;
(3) `platform-metin-modal.tsx` `from '../metinler'` VAR; (4) kör-tarama sigortası: 5 dosyanın hepsi bulundu, > 300 karakter.

`tests/legal-sql-paritesi.test.ts` (Dalga A dosyasına ek): `HUKUKI_METIN_TURLERI` importu ile `metin_turu` CHECK kümesi eşit;
`HUKUKI_SURUM_DESENI` (`features/legal/surumler.ts`) `.source` === `_shared/hukuki-surum.ts` `.source`; her `HUKUKI_METIN_SURUMLERI`
değeri SQL deseninden geçer.

### B6 — E2E (3 spec)

Her formda şifre `fill`'inden SONRA, "Hesap Oluştur" tıklamasından ÖNCE:
```ts
await page.getByRole('checkbox', { name: /Aydınlatma Metni/ }).check();
await page.getByRole('checkbox', { name: /Kullanım Koşulları/ }).check();
```
(`temel-akis.spec.ts:24` sonrası; `davet-giris.spec.ts:124` sonrası `teacherPage`; `iletisim.spec.ts:102` `teacherPage` ve `:132`
`parentPage`). Radix kutusu `button role=checkbox` — Playwright `check()` role=checkbox üzerinde çalışır. Yorum: G61.

**Kabul ölçütleri (Opus koşar):**
1. `cd apps/web && npx tsc --noEmit` temiz; `npx eslint src tests e2e` (ya da `npm run lint`) temiz.
2. `npx vitest run tests/shared/auth.test.ts tests/routes/register.test.tsx tests/routes/invite.test.tsx tests/routes/login.test.tsx
   tests/ui/auth-layout.test.tsx tests/features/legal-modal.test.tsx tests/features/legal-altbilgi.test.tsx
   tests/routes/register-turnstile.test.tsx tests/features/auth-api-legal.test.ts tests/legal-lazy-guard.test.ts tests/legal-sql-paritesi.test.ts tests/design-guard.test.ts
   tests/routes/auth-h1-sozlesmesi.test.tsx tests/h1-parite-guard.test.ts tests/appshell-lazy-guard.test.ts` TAMAMI yeşil; yeni test
   sayısı raporda (beklenen ≥ 12 yeni `it`).
3. Mutasyon kanıtı (Opus, geçici değişiklik + geri alma): (a) `login.tsx`'te lazy import statik importa çevrilince `legal-lazy-guard`
   kırmızı; (b) `HUKUKI_METIN_SURUMLERI.platform_aydinlatma = '1.0'` yapılınca `legal-sql-paritesi` VE `legal-modal` kırmızı;
   (c) `hukuk-onay-kutulari.tsx`'te `error={false}` sabitlenince register "aria-invalid" asserti kırmızı.
4. Kaynak grep'leri (yorum hariç, `src/` altında): `features/legal/metinler.ts`'i import eden dosya YALNIZ `platform-metin-modal.tsx`;
   `login.tsx` + `auth-layout.tsx`'te `from '../../features/legal` (statik) 0; `metinler.ts` içinde `@` karakteri 0, `İLK ADIM`/`superhookman`
   0; `hukuk-onay-kutulari.tsx`'te `<label` içinde `<Button`/`<button` YOK (etiket dışı).
5. Ekran davranışı (Sonnet kanıtı + Opus testle): register/invite kutular işaretsiz → submit sunucuya GİTMEZ; `aria-invalid` + `role=alert`;
   işaretli → çağrı iki boolean taşır; "Oku" modal açar; modal `Kapat` ile kapanır; altbilgi login + AuthLayout'ta.
6. `metinler.ts`: iki metin, spec §1.2 başlıklarının TAMAMI (9 + 13) büyük harfli bölüm başlığı olarak var (Opus sayar); her gövde ≤ 12 000
   karakter; dosya başı "hukuki tavsiye değildir" yorumu.
7. Sahiplik: `git diff --stat` = tam olarak yukarıdaki dosya listesi (6 yeni kaynak + 2 kabuk + shared + api + 2 rota + 4 yeni test + 7
   güncellenen test + 3 e2e = 26; koşuda +2: `tests/features/invite-api.test.ts` + `e2e/veli-portal.spec.ts` → 28).

**Yasaklar:** `components/ui/*` değişikliği; kamu rotası; `metinler.ts`'in login/auth-layout/altbilgi/kutulardan statik importu; yeni
`AUTH_METIN` anahtarı (hepsi `LEGAL_METIN`); `FormHata`/`SifreAlani` değişikliği (Dalga C); e2e helper değişikliği; `npm run build`.

---

## Dalga C — 6.3 metinler + 6.4 a11y artıkları (1 koşu · `G61-C`)

> **KAPANDI 2026-09-16 — koşu `wf_e98323e3-f5e` (4 ajan, ≈ 0,54 M token, 15 dk, kabul tur 0, bulgu 0 yüksek/orta).** İki düşük
> (E'ye not): (1) `auth/messages.ts` G42 K2 yorumundaki çapraz referans "`mfa/messages.ts:46`" bayatladı (artık :51 — yorum
> eklendi); (2) `password-reset.test.tsx` iki mevcut teste `selector: 'input'` eklendi (yeni "Yeni şifreyi göster" aria-label'ı
> "Yeni Şifre" etiket sorgusuyla çakışıyordu — gerekli, sahip dosyası). Fable kapısı: `tsc` temiz · lint temiz · hedefli vitest
> **13 dosya / 195 test** yeşil (Opus: yeni `it` 11, 3 mutasyon kanıtı) · `git diff --stat` tam 18 dosya. Commit `fix(g61)` aşağıda.

**Dosyalar (Opus böler; öneri Sonnet-A = messages ×2 + `sifre-alani` + `reset-password` + `dogrulama` + 4 test; Sonnet-B = 5 rota odak
iadesi + 5 test):**
- `apps/web/src/features/auth/messages.ts` (`AUTH_HATA_MESAJLARI.over_request_rate_limit`, `over_email_send_rate_limit`; `reset` grubuna 4 anahtar).
- `apps/web/src/features/mfa/messages.ts` (`hatalar.over_request_rate_limit` yalnız; `hiz_siniri` DEĞİŞMEZ).
- `apps/web/src/features/auth/components/sifre-alani.tsx` (`toggleEtiketi` prop'u).
- `apps/web/src/routes/auth/reset-password.tsx` (iki alana etiket çifti + odak), `dogrulama.tsx` (`moduDegistir`), `login.tsx`,
  `admin-login.tsx`, `register.tsx`, `forgot-password.tsx`, `invite.tsx` (odak iadesi).
- Testler: `tests/features/auth-messages.test.ts`, `tests/features/mfa-sdk-error.test.ts`, `tests/routes/password-reset.test.tsx`,
  `tests/routes/dogrulama.test.tsx`, `tests/routes/login.test.tsx`, `tests/routes/admin-login.test.tsx`, `tests/routes/register.test.tsx`,
  `tests/routes/invite.test.tsx`.

**Arayüzler:**
```ts
// sifre-alani.tsx
export type SifreAlaniProps = Omit<ComponentPropsWithoutRef<typeof Input>, 'type'> & { toggleEtiketi?: { goster: string; gizle: string } };
// messages.ts reset grubu
yeniSifreGoster: 'Yeni şifreyi göster', yeniSifreGizle: 'Yeni şifreyi gizle',
sifreTekrarGoster: 'Şifre tekrarını göster', sifreTekrarGizle: 'Şifre tekrarını gizle',
```

### C1 — Metinler (6.3)
- `over_request_rate_limit`: `'Çok fazla deneme yapıldı. 5 dakika bekleyip tekrar dene.'` — auth VE mfa sözlüklerinde (iki dosya, aynı literal).
  Yorum: "GoTrue `sign_in_sign_ups`/`token_verifications` penceresi SABİT 5 dk (config.toml yalnız sayıyı ayarlar); sayaç YOK
  (dogrulama.test 'sayaç YOK' kararı); `Retry-After` auth-js'e ulaşmaz."
- `over_email_send_rate_limit`: `'Çok sık e-posta istendi. 1 dakika bekleyip tekrar dene.'` — yorum: "GoTrue `max_frequency` varsayılanı 60 sn;
  canlı panel değeri 🔒 (docs/audit/42 §9.4 #2 ile birlikte teyit)".
- `mfa/messages.ts` `hiz_siniri` DEĞİŞMEZ (EF üç pencere — spec §3.1).
- Testler: `auth-messages.test.ts` iki yeni `it` (metin `'5 dakika'` / `'1 dakika'` içerir); `mfa-sdk-error.test.ts`'te SDK kodu beklentisi
  güncel VE "orijinal yedi kod DEĞİŞMEDİ" tablosu (`hiz_siniri` eski metin) AYNEN yeşil.

### C2 — `SifreAlani` etiket çifti (6.4 T12)
```tsx
({ className, toggleEtiketi, ...props }, ref) => {
  const etiket = toggleEtiketi ?? { goster: AUTH_METIN.login.sifreGoster, gizle: AUTH_METIN.login.sifreGizle };
  … aria-label={gorunur ? etiket.gizle : etiket.goster}
```
`reset-password.tsx`: yeni şifre → `toggleEtiketi={{ goster: AUTH_METIN.reset.yeniSifreGoster, gizle: AUTH_METIN.reset.yeniSifreGizle }}`;
tekrar → `sifreTekrarGoster/Gizle`. login/admin-login/register/invite DEĞİŞMEZ (varsayılan).
Test (`password-reset.test.tsx:151` güncellenir): `getByRole('button', { name: 'Yeni şifreyi göster' })` ve `'Şifre tekrarını göster'`
ayrı ayrı bulunur; tıklama sonrası adlar `…gizle`; `queryAllByRole('button', { name: 'Şifreyi göster' })` = 0.

### C3 — Bayat hata temizliği (6.4)
`dogrulama.tsx`: `const moduDegistir = (yeni: Mod) => { setSunucuHata(null); setMod(yeni); };` — `:220` ve `:235` çağrıları bunu kullanır.
Test: yanlış kod → alert görünür → "Kurtarma kodu kullan" → "Doğrulama koduna dön" → `queryByRole('alert')` null.

### C4 — Odak iadesi (6.4)
| Dosya | `catch` içine (mevcut `setSunucuHata(...)`/`setHata(...)` satırından SONRA) |
|---|---|
| `login.tsx:107` | `form.setFocus('password', { shouldSelect: true });` |
| `admin-login.tsx:108-113` (yalnız signIn catch dalı) | `form.setFocus('password', { shouldSelect: true });` |
| `register.tsx:55` | `form.setFocus('email');` |
| `forgot-password.tsx:49` | `form.setFocus('email');` |
| `reset-password.tsx:40` | `form.setFocus('password');` |
| `invite.tsx:80` (`kullanici_zaten_var` dalından SONRA, genel dal) | `form.setFocus('password');` |
Yorum her yerde tek satır: "G61 (spec §3.4) — sunucu hatası sonrası odak iadesi, MFA O7 kalıbı." Testler (her rota, mevcut "hata role=alert"
testinin devamı ya da yeni `it`): `await screen.findByRole('alert')` sonra `await waitFor(() => expect(screen.getByLabelText('Şifre', { exact:
false, selector: 'input' })).toHaveFocus())` (login/admin-login/reset/invite → şifre; register/forgot → `'E-posta'`). Login'de ek:
`expect((document.activeElement as HTMLInputElement).selectionStart).toBe(0)` ve `selectionEnd` = şifre uzunluğu (`shouldSelect` kanıtı).

**Kabul ölçütleri (Opus koşar):**
1. `npx tsc --noEmit` + lint temiz.
2. `npx vitest run tests/features/auth-messages.test.ts tests/features/mfa-sdk-error.test.ts tests/features/mfa-api.test.ts
   tests/routes/password-reset.test.tsx tests/routes/dogrulama.test.tsx tests/routes/login.test.tsx tests/routes/admin-login.test.tsx
   tests/routes/register.test.tsx tests/routes/invite.test.tsx tests/routes/login-turnstile.test.tsx tests/routes/admin-login-turnstile.test.tsx`
   TAMAMI yeşil; yeni `it` ≥ 10.
3. Mutasyon kanıtı: (a) `moduDegistir`'den `setSunucuHata(null)` çıkarılınca dogrulama testi kırmızı; (b) login `setFocus` satırı silinince
   odak testi kırmızı; (c) reset'te ikinci alanın `toggleEtiketi` kaldırılınca "0 adet 'Şifreyi göster'" asserti kırmızı.
4. Grep (yorum hariç): `over_request_rate_limit:` iki dosyada AYNI literal; `hiz_siniri:` literal DEĞİŞMEDİ (`git diff` o satırı içermez);
   `form.setFocus(` `routes/auth/` altında tam 6 dosyada; `login.sifreGoster` tüketicisi `sifre-alani.tsx` varsayılanı (e2e etkisi YOK).
5. e2e seçici sözleşmesi: `apps/web/e2e/helpers/giris.ts` DEĞİŞMEZ; login/register/invite şifre toggle adı `Şifreyi göster` AYNEN.
6. Sahiplik: `git diff --stat` = 3 kaynak (messages ×2, sifre-alani) + 7 rota + 8 test.

**Yasaklar:** `FormHata` bileşeni/DOM yerleşimi; `hiz_siniri` metni; sayaç/geri sayım; `components/ui/*`; e2e dosyaları; login/register/
invite/admin-login toggle etiketleri.

---

## Dalga D — Fable: tam kapı + e2e + görsel tur

> **KAPANDI 2026-09-16.** Kapı: tsc/lint temiz · tam vitest **316 / 5 925** (94,6 s) · build + bundle **247,95 KB / 260** + headers ·
> pgTAP 116 / 5 603 (A sonrası; B/C DB'siz) · deno check · e2e `temel-akis`/`davet-giris`/`iletisim`/`veli-portal` **4/4** (1,0 dk,
> `functions serve` + preview 4173) · canlı kanıt `user_legal_acceptances` 10 satır (8 invite / 2 register) · canlı odak iadesi
> (yanlış şifre → şifre alanı seçili) · görsel tur (login 1280 açık/koyu + 375, register 1280 + 375 hata durumu + modal, invite 1280
> açık/koyu, reset 1280 koyu; a11y ağacı doğrulandı). Bulgular: **D-1** düşük modal işletmeci bloğu ↔ gövde boşluğu yok · **D-2**
> düşük 375 altbilgi sarınca "·" sarkıyor → kullanıcı kararı (rapor 64 §5). Ekran görüntüleri scratchpad `g61-*.png` (15).

1. Kapı: `cd apps/web && npx tsc --noEmit && npm run lint && npm run build && npm run check:bundle` (bütçe ≤ 260 KB; entry farkı raporda,
   beklenen ≤ +0,5 KB — lazy stub) · tam `npx vitest run` · `npx -y supabase@2.116.0 db reset` + `test db` (beklenen 116 dosya) ·
   `npx -y deno@2 check supabase/functions/accept-invite/index.ts`.
2. E2E yerelde (Supabase + `npm run dev` + `functions serve`): `npx playwright test e2e/temel-akis.spec.ts e2e/davet-giris.spec.ts
   e2e/iletisim.spec.ts` yeşil; ardından `psql`: kayıt olan e2e kullanıcılarının `user_legal_acceptances` satırları (`kanal` register/invite)
   — canlı akış kanıtı (spec §4 son satır).
3. Görsel tur (Playwright MCP; `db reset` → `npm run dev`): `/login`, `/register`, `/invite/<token>` (DB'den token), `/reset-password`
   (recovery oturumu yoksa anonim dalı) × 1280 + 375 × açık + koyu; modal açık (iki metin) + kapalı; register'da işaretsiz submit hata
   görünümü; a11y ağacı (`browser_snapshot`): kutu adları "Platform Aydınlatma Metni'ni okudum" / "Kullanım Koşulları'nı kabul ediyorum",
   reset'te iki farklı toggle adı, login "Beni hatırla" checkbox accname (O2 tarayıcı teyidi). Ekran görüntüleri `.playwright-mcp/` →
   scratchpad. Kusur → D-1 koşusu (kullanıcı kararı).
4. Commit: Dalga A `feat(g61): …`, B `feat(g61): …`, C `fix(g61): …` (her biri kendi koşusundan sonra; D sonrası düzeltme varsa `fix(g61)`).

## Dalga D-1 — Görsel tur kusurları + düşük artıklar (1 koşu · `G61-D1`; kullanıcı kararı "a", 2026-09-16)

> **KAPANDI 2026-09-16 — koşu `wf_7d94b970-2d4` (4 ajan, ≈ 0,41 M token, 15,5 dk, kabul tur 0; 3 düşük: kartın D-2 test kalıbı
> mutasyona duyarsızdı → Sonnet sarmalayıcı kimliği assert'ine saptı (Opus doğruladı), çift `not.toBeNull`, `gap-x-1 gap-y-1` ≡ `gap-1`).**
> Fable kapısı: tsc · lint · 9 dosya / 113 test; Playwright yeniden ölçüm: modal boşluk 16 px (375/1280), 375 altbilgi ayırıcı sonraki
> öğeyle aynı satırda, taşma yok. Commit `8c02c018`. Ders: yeni dev sunucusu `--strictPort` ile eski (TaskStop sonrası hayatta kalan)
> sürece çarptı — `netstat -ano | grep 5173` + `taskkill //PID` ile temizlendi.

**Dosyalar:**
- `apps/web/src/features/legal/components/platform-metin-modal.tsx` — **D-1:** işletmeci bloğu + metin gövdesi `DialogHeader`'dan
  SONRA tek sarmalayıcıda: `<div className="mt-4 flex flex-col gap-4">` (blok ve `<p>` gövde bu div'in çocukları). Başka değişiklik yok.
- `apps/web/src/features/legal/components/hukuk-altbilgi.tsx` — **D-2:** ayırıcı "·" bir sonraki öğeyle AYNI satırda kalır: ikinci ve
  üçüncü öğe `<span className="inline-flex items-center gap-1"><span aria-hidden>·</span>{düğme}</span>` ile sarılır (ilk öğe sarılmaz);
  `footer` sınıfı `gap-x-1 gap-y-1` kalır. Erişilebilirlik ağacı DEĞİŞMEZ (2 düğme + 1 bağlantı, `·` aria-hidden).
- `apps/web/src/features/auth/messages.ts` — yalnız YORUM: `:371` "`features/mfa/messages.ts:46`" → satır referansı kaldırılır
  ("`features/mfa/messages.ts` `hatalar.over_request_rate_limit`"). Kod satırı değişmez.
- `apps/web/tests/legal-sql-paritesi.test.ts` — ikinci çıkarım (`:90` `[...govde.matchAll(/~\s*'([^']+)'/g)]`) da `surum`
  bağlamına çapalanır (`/surum\s*~\s*'([^']+)'/`); mevcut 5+3 test AYNEN yeşil.
- `apps/web/tests/features/legal-altbilgi.test.tsx` — yeni `it`: sarmalayıcı yapısı — her `·` ayırıcısının EBEVEYNİ bir düğme/bağlantı
  içerir (`separator.parentElement.querySelector('button, a')` null değil), ilk öğenin önünde ayırıcı YOK.
- `apps/web/tests/features/legal-modal.test.tsx` — yeni `it`: işletmeci bloğu ile gövde `<p>` AYNI ebeveyne sahip ve o ebeveyn
  `DialogHeader`'ın kardeşi (yapı asserti; sınıf adı assert EDİLMEZ — `.md:hidden` dersi).

**Kabul ölçütleri (Opus koşar):**
1. `npx tsc --noEmit` + `npm run lint` temiz.
2. `npx vitest run tests/features/legal-modal.test.tsx tests/features/legal-altbilgi.test.tsx tests/legal-sql-paritesi.test.ts
   tests/legal-lazy-guard.test.ts tests/routes/register.test.tsx tests/routes/login.test.tsx tests/ui/auth-layout.test.tsx
   tests/features/auth-messages.test.ts` TAMAMI yeşil; yeni `it` 2.
3. Mutasyon: (a) altbilgide ikinci öğenin sarmalayıcısı kaldırılınca yeni test kırmızı; (b) parite testinde SQL literal'i değiştirilince
   (geçici) ikinci çıkarım testi hâlâ kırmızı (çapalama duyarlılığı bozmadı).
4. Grep: `hukuk-altbilgi.tsx`'te `aria-hidden` ayırıcı tam 2; `platform-metin-modal.tsx`'te `mt-4 flex flex-col gap-4` tam 1;
   `messages.ts`'te `:46` literal'i 0; `legal-lazy-guard` yeşil (lazy import'lar değişmedi).
5. Sahiplik: `git diff --stat` tam 6 dosya.

**Yasaklar:** `components/ui/*`; sözlük/metin değişikliği; `AUTH_METIN`/`LEGAL_METIN` anahtarı; e2e; login/auth-layout dosyaları.

**Fable D-1 doğrulaması:** Playwright MCP — `/register` 375 + 1280: modal işletmeci bloğu alt kenarı ile gövde üst kenarı arası
≥ 12 px (`getBoundingClientRect`); 375 login/register altbilgisinde satır sonunda `·` yok (her ayırıcı sonraki öğeyle aynı satırda:
ayırıcı ve öğe `top` değerleri eşit).

## Dalga E — Fable: doküman kapanışı

> **KAPANDI 2026-09-16** — rapor `docs/audit/64-giris-deneyimi.md`; teknik-mimari §5.3 (hukuki onay paragrafı), YENİ §7.2u, §10.3
> (auth sunucu hatası kalıbı), §16 (platform = hesap verisinin veri sorumlusu), §19 satırı; CLAUDE.md damga `20260916100000`; yol
> haritası Faz 6 KAPANDI + bayat tablo satırı; `legal/README.md`; hafıza `g61-giris-deneyimi`.

- `docs/audit/64-giris-deneyimi.md` (keşif, kararlar, koşular/token/tur, kanıtlar, görsel tur, kapsam dışı/devirler: EF `hiz_siniri`
  süresi, yeniden-kabul kapısı, platform paneli onay görünümü, işletmeci unvanı, canlı `max_frequency` teyidi, hukukçu U1).
- `teknik-mimari.md`: §5.3 (register/invite onay cümlesi + meta veri anahtarları), YENİ §7.2u (tablo, tetikleyici, org_id istisnası,
  sürüm beyanı gerekçesi, grant), §10.3 (`FormHata` yerleşim kuralı), §16 (platform aydınlatma — hesap sahibi verisinde platform veri
  sorumlusu; metinlerin yeri `features/legal/metinler.ts`), §19 satırı.
- CLAUDE.md damga notu `20260914110000` → `20260916100000`.
- Yol haritası: Faz 6 "KAPANDI" bloğu + bayat tabloya 6.1 / 6.4 (accname, aria-pressed, MFA odak) satırları.
- `legal/README.md` (YENİ, kısa): metinlerin yerleri (org metinleri DB `legal_texts` + G31 migration; platform metinleri
  `apps/web/src/features/legal/metinler.ts`; başvuru formu/olay planı bu klasör), sürüm kuralı, hukukçu kapısı.
- Hafıza: `g61-giris-deneyimi.md` + `kalan-isler-yol-haritasi.md` güncellemesi + MEMORY.md satırı.
- Commit `docs(g61): …`.

## Faz 9 — Doğrulama ve kapanış (her dalga sonunda Fable)

`tsc` · `npm run lint` · `npm run build` · hedefli vitest (+ kapanışta tam paket) · `check:bundle` (≤ 260 KB) · pgTAP tamamı (A sonrası ve
kapanışta) · `deno check` (A sonrası) · anti-pattern grep'leri · commit (dalga başına 1) · rapor 64 + §19 + hafıza. Push YOK (aşama
kapanışı kararı kullanıcıda).
