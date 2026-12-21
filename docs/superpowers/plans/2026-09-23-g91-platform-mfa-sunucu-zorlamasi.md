# G91 — Platform girişi güvenlik sertleştirmesi: Uygulama Planı

> **For agentic workers:** Bu depoda yürütme yöntemi SABİTTİR (CLAUDE.md Orkestrasyon): kayıtlı iş akışı `fable-opus-sonnet` — Opus 5.5 görevleri böler ve denetler, Sonnet 5 × 2 yazar, Fable kapı (build + lint) koşar ve commit atar. superpowers `subagent-driven-development`/`executing-plans` KULLANILMAZ. Adımlar `- [ ]` kutucuklu.

**Hedef:** `/login`'deki "Platform Yönetimi" kartını kaldırmak ve platform hesabında MFA zorlamasını arayüzden sunucuya taşımak: bayrak yalnız doğrulanmış TOTP faktörü olan hesaba verilebilir, her `admin_*` DEFINER RPC (kill-switch hariç) ve platform Edge Function yolları STRICT aal2 ister.

**Mimari:** Tek migration (`20260924170000`) tetikleyici kuralı + DEFINER yardımcı + 26 fonksiyonun `create or replace` ile aynı gövde + G43 K2 STRICT bloğu + `ef_rol_baglami` destek dalı STRICT'i taşır. Yeni pgTAP dosyası `133` `pg_proc`'tan dinamik liste çıkarıp her fonksiyonu aal1 ile vurur; 17 mevcut pgTAP dosyası ve e2e yardımcısı "önce TOTP, sonra bayrak" sırasına geçer. EF'ler `_shared/jwt-aal.ts` ile `aal` claim'ini okur. Frontend'de yalnız kart sökümü; `RequirePlatformAdmin` ve kurulum sihirbazı değişmez.

**Teknoloji:** PostgreSQL 15 (plpgsql, SECURITY DEFINER, `auth.jwt()`), pgTAP, Supabase CLI `2.116.0` (pinli), Deno `2.9.6` (`npx -y deno@2.9.6 check`), React 19 + Vitest, Playwright e2e (`--config=e2e/…`).

**Spec:** `docs/superpowers/specs/2026-09-23-g91-platform-mfa-sunucu-zorlamasi-design.md` (`a02efa79`). Bu plan spec'ten argüman üretir; uygulayıcı ikisini de okur.

## Küresel Kısıtlar

- Migration damgası `20260924170000` (dizindeki en büyük `20260924160000`'den BÜYÜK; CLAUDE.md "Kod").
- Yeni pgTAP dosyası `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql` (son: `132`).
- Yerel Supabase komutları pinli: `npx -y supabase@2.116.0 db reset` / `test db` / `status`.
- Yerel `deno` YOK: `npx -y deno@2.9.6 check <dosya>` + `PIPESTATUS[0]` (hafıza `deno-yerel-kapi`).
- Fonksiyon yaratan/yeniden yaratan migration: yeni fonksiyon için `revoke all on function … from public, anon, authenticated;` ZORUNLU (G40); `create or replace` mevcut ACL'i KORUR, imza değişmez, `drop` YOK.
- Hata kodları SABİT: `mfa_gerekli` (P0001, mevcut) · `mfa_faktoru_yok` (P0001, yeni). Başka metin yok.
- Arayüzde görünen metin koda gömülmez (kartın sökümü metin EKLEMEZ; e2e dize sabitleri mevcut spec kalıbıyla `features/*/messages.ts`ten okunur).
- `dark:` öneki, ham hex, rastgele ölçü YASAK; ham `<button>`/`<input>` yok (Dalga A yalnız siler).
- Sonnet `npm run build` KOŞMAZ; yalnız hedefli `vitest run <dosya>`, `tsc --noEmit`, `npx -y supabase@2.116.0 test db`, `deno check`. **İstisna (kullanıcı kararı 2026-09-23, hafıza `e2e-locator-kapsam`):** e2e yazan Sonnet KENDİ spec'lerini `npx playwright test --config=e2e/playwright.config.ts <spec>` ile koşabilir — görev kartında açık izin yazılır.
- e2e locator: çıplak `page.getByText` YASAK; kapsayıcı (`getByRole` + `name`) ya da `exact: true` (hafıza `e2e-locator-kapsam`).
- Sıra: `db reset` → `test db` → e2e (hafıza `e2e-tum-spec-kapisi`); EF değişen dalgada e2e öncesi `docker restart supabase_edge_runtime_anaokulu` (hafıza `edge-runtime-onbellek`).
- Commit tipleri yalnız `feat|fix|docs|test|refactor|chore`; gövde Türkçe; trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`; commit'i Fable atar.

## İnceleme Odağı

Spec'in ima ettiği ama hiçbir görevin doğal testinin tek başına yakalamadığı, kullanıcıyı en çok ısıracak 5 girdi/başarısızlık sınıfı. Her satırın testi sahibi göreve eklendi.

1. **Yeni kayıt (signup) kırılmasın.** `handle_new_user` `profiles`a `is_platform_admin=false` yazar; tetikleyici artık INSERT'te de çalışır. Beklenen: faktörsüz yeni kullanıcı için `profiles` satırı sorunsuz oluşur. → Görev B2, assert A6.
2. **Bayrak true→false her zaman serbest.** Faktörünü kaybetmiş bir operatörün bayrağı geri alınabilmeli (Y5 dalı da çalışmalı). → Görev B2, assert A4/A5.
3. **Kill-switch aal1'de çalışır.** MFA cihazı kayıp operatör `admin_end_all_support_sessions`i parola oturumuyla çağırabilmeli. → Görev B2, assert C-muaf.
4. **`admin_*` fonksiyonuna NULL argümanla çağrı `mfa_gerekli`den ÖNCE başka hata fırlatmaz** (blok sırası: bayrak → aal → girdi). Bir fonksiyonda blok girdi kontrolünden SONRA kalırsa bekçi `gecersiz_girdi` görür. → Görev B2, B grubu (26 dinamik `throws_ok`) bunu doğrudan ölçer; B1 blok yerini zorunlu kılar.
5. **Kart sökümü giriş formunu bozmaz; `/admin/login` derin bağlantı yolu yaşar.** Oturumsuz `/admin/audit` → `/admin/login` yönlendirmesi (`RequireAuth`) korunur. → Görev A1: `tests/routes/router-admin-login-guard.test.ts` ve `guards.test.tsx` mevcut testleri koşulur (değişmez), `login.test.tsx` negatif kilit eklenir.

---

## Dosya Yapısı

| Dosya | Sorumluluk | Görev |
|---|---|---|
| `apps/web/src/routes/auth/login.tsx` | Kart bloğu (satır 338-366) ve 2 ikon importu silinir | A1 |
| `apps/web/src/features/auth/messages.ts` | `login.platformGirisi`, `login.platformGirisiAciklama` + yorum bloğu (84-86) silinir | A1 |
| `apps/web/tests/routes/login.test.tsx` | Kart testi (423-435) → negatif kilit | A1 |
| `apps/web/tests/features/auth-messages.test.ts` | 2 test (172-178) silinir | A1 |
| `supabase/migrations/20260924170000_g91_platform_mfa_zorlamasi.sql` | Yardımcı + tetikleyici + 26 RPC + `ef_rol_baglami` | B1 |
| `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql` | Yeni bekçi (A-F grupları) | B2 |
| 17 mevcut pgTAP dosyası (`01, 24, 87, 88, 89, 91, 92, 93, 94, 100, 109, 110, 118, 119, 120, 121, 128`) | Bayraktan önce faktör satırı; aal1 mutlu-yol çağrılarına `"aal":"aal2"` | B2 |
| `supabase/functions/_shared/jwt-aal.ts` | `decodeJwtAal` tek kaynak (yeni çağıranlar için) | C1 |
| `supabase/functions/platform-admin/index.ts` | Bayrak kontrolünden sonra aal2 kapısı | C1 |
| `supabase/functions/manage-support/index.ts` | Platform dalında aal2 şartı + `ERROR_STATUS.mfa_gerekli` | C1 |
| `apps/web/e2e/helpers/totp.ts` | `totpKoduUret` + `base32Coz` + `hmacSha1` TEK kopya | C2 |
| `apps/web/e2e/helpers/kurulum.ts` | `platformYetkilisiKur` TOTP kaydı + `totpSecret` dönüşü | C2 |
| `apps/web/e2e/platform-duyuru-realtime.spec.ts`, `platform-export.spec.ts`, `platform-sistem-egilim.spec.ts` | Sihirbaz → `/auth/dogrulama`; yerel `totpKoduUret` kopyaları kalkar | C2 |
| `teknik-mimari.md` (§5.3, §8.3, G43 K2, §11.1 #1a), `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md`, `CLAUDE.md` | Doküman revizyonları | D1 |
| `teknik-mimari.md` §19, `docs/audit/91-platform-mfa-sunucu-zorlamasi.md`, hafıza | Kapanış (Fable) | D2 |

---

## Dalga A — Frontend kart sökümü

### Görev A1: `/login` kartı ve i18n anahtarları silinir

**Dosyalar:**
- Değiştir: `apps/web/src/routes/auth/login.tsx:5` (import), `:338-366` (kart bloğu)
- Değiştir: `apps/web/src/features/auth/messages.ts:84-86`
- Test: `apps/web/tests/routes/login.test.tsx:423-435`
- Test: `apps/web/tests/features/auth-messages.test.ts:172-178`

**Arayüzler:** Tüketmez. Üretmez (silme işi). `AUTH_METIN.adminGiris` yuvası ve `/admin/login` sayfası DOKUNULMAZ.

- [ ] **Adım 1: Kart testini negatif kilide çevir (kırmızı önce)**

`apps/web/tests/routes/login.test.tsx` — 423-435 arasındaki `it('"Platform Yönetimi" kapı kartı …')` bloğunu şu testle DEĞİŞTİR:

```tsx
  // G91 K-G91-1 (2026-09-23) — K-G44-7 kartı KALDIRILDI: /login'de /admin/login
  // hedefli HİÇBİR bağlantı yok (kalıcı kilit). /admin/login sayfası ve
  // RequireAuth'un derin-bağlantı yönlendirmesi (router-admin-login-guard.test)
  // değişmedi — bu test yalnız görünür kapıyı yasaklar.
  it('/login sayfasında /admin/login hedefli bağlantı YOK (G91 K-G91-1)', () => {
    renderLogin();
    const adminLinkler = screen
      .queryAllByRole('link')
      .filter((el) => el.getAttribute('href') === '/admin/login');
    expect(adminLinkler).toHaveLength(0);
    expect(screen.queryByText('Yalnız platform ekibi içindir')).not.toBeInTheDocument();
    // Güven şeridi yerinde kalır (kartın altındaki satır silinmedi).
    expect(screen.getByText('KVKK uyumlu · Kimlik verileri şifreli')).toBeInTheDocument();
  });
```

- [ ] **Adım 2: Kırmızıyı gör**

Koş: `cd apps/web && npx vitest run tests/routes/login.test.tsx`
Beklenen: yeni test FAIL (`adminLinkler` uzunluğu 1).

- [ ] **Adım 3: `auth-messages.test.ts` iki testi sil**

172-178 arasındaki `it('login.platformGirisi bağlantı metni', …)` ve `it('login.platformGirisiAciklama kart alt satırı (K-G44-7)', …)` blokları silinir. `describe('AUTH_METIN.adminGiris (G44)')` başlığı ve `adminGiris` eşitlik testi AYNEN kalır. Describe üstündeki yorumun "K-G44-4 … KK6" cümlesi kalır.

- [ ] **Adım 4: `login.tsx` kartı sil**

- Satır 5: `import { Building2, ChevronRight } from 'lucide-react';` satırını SİL (`cn` başka yerlerde kullanılıyor, `lib/cn` importu KALIR).
- 338-366: `{/* G44 K-G44-7 … */}` yorumundan `</div>` kapanışına kadar olan `border-t` sarmalayıcı `<div>` bloğunu SİL. Sonraki `<p className="text-center text-caption text-natural-text-muted">{AUTH_METIN.login.guvenSeridi}</p>` ve `Suspense/HukukAltbilgi` AYNEN kalır.

- [ ] **Adım 5: `messages.ts` anahtarları sil**

84-86: `// G44 (K-G44-3 → K-G44-7) …` yorum satırı + `platformGirisi: 'Platform Yönetimi',` + `platformGirisiAciklama: 'Yalnız platform ekibi içindir',` SİL. Yerine tek yorum: `// G91 (2026-09-23, K-G91-1) — /login'deki platform kapı kartı ve anahtarları KALDIRILDI; /admin/login sözlüğü aşağıdaki adminGiris yuvasındadır.`

- [ ] **Adım 6: Yeşili gör**

Koş: `cd apps/web && npx vitest run tests/routes/login.test.tsx tests/features/auth-messages.test.ts tests/routes/router-admin-login-guard.test.ts tests/routes/guards.test.tsx tests/routes/auth-h1-sozlesmesi.test.tsx && npx tsc --noEmit`
Beklenen: hepsi PASS; tsc 0 hata. Ayrıca `grep -n "admin/login\|Building2\|ChevronRight\|platformGirisi" apps/web/src/routes/auth/login.tsx apps/web/src/features/auth/messages.ts` → login.tsx'te 0 eşleşme; messages.ts'te yalnız `adminGiris` yorumları ve yeni G91 yorumu.

**Kabul ölçütleri (Opus denetler):** (1) `git diff --name-only` tam olarak 4 dosya. (2) Adım 6 komutları yeşil, çıktı özeti raporda. (3) `grep -c "to=\"/admin/login\"" apps/web/src/routes/auth/login.tsx` = 0. (4) `AUTH_METIN.adminGiris` değişmedi (`git diff` messages.ts yalnız 84-86 bölgesi). (5) Raporda `hover-lift`/ikon kutusu için başka bir kullanım kalmadığı `grep -n "accent-purple" login.tsx` = 0 ile kanıtlanır.

**Fable commit:** `refactor(auth): G91 K-G91-1 — /login'deki "Platform Yönetimi" kapı kartı kaldırıldı (K-G44-7 geri alındı; /admin/login yalnız adres ve derin bağlantıyla)`.

---

## Dalga B — Veritabanı (B1 ‖ B2, Opus ortak arayüzü önceden yazar)

> **Revizyon 1 (2026-09-23, koşu `wf_f4a2e94a` yükseltmesi sonrası — Fable plan hatası düzeltmesi):**
> 1. **Kapılı küme 46'dır, 26 değil.** `pg_proc` `public.admin_%` `prosecdef=true` EKSİ `admin_end_all_support_sessions` = G43 K2'den beri kapılı 20 + G91'in eklediği 26 = **46**. `133` dosyasında B0 ve F `46::bigint`, Grup B 46 dinamik `throws_ok`, Grup C 46 mutlu yol, `select plan(109)` (7 + 1 + 46 + 46 + 2 + 2 + 4 + 1); assert numaraları 1..8 / 9..54 / 55..100 / 101..109. B2 kabul ölçütü buna göre okunur ("plan(69) / 26" ifadeleri GEÇERSİZ). CLAUDE.md D6 maddesi "bugün 46" der.
> 2. **`90_g38_destek_oturumu.sql` B2 kapsamına EKLENDİ.** "Zaten faktörlü — kapsam DIŞI" tespiti yanlıştı: faktör satırı 1128'de eklenip 1149'da siliniyor, bayrak yazımları 32 ve 1066'da faktörden ÖNCE → tetikleyici `mfa_faktoru_yok` fırlatıyor (dosya 155/155 kırmızı). Düzeltme (Opus scratchpad provası): iki bayrak yazımından önce verified faktör satırı + 29, 30, 31, 34 ve 46 numaralı assert'lerin claim'ine `"aal":"aal2"` (29-31/34 padmin enjeksiyonu RLS okumaları faktörlü hesapta aal1'de `mfa_aal2_kapisi`ne takılır; 46 `ef_rol_baglami` destek dalı G91 E4 ile aal1'de role null).
> 3. `120_g72_deneme_bitis.sql:439` yorumu: `admin_retry_trial_notification` G43'ten beri kapılı 20'nin üyesidir; doğru ifade "G91'in eklediği 26'nın DIŞINDA (46'lık kümenin İÇİNDE)".
> Kullanıcı onayı: bu revizyon AskUserQuestion ile yeniden alınır (dosya listesi + kabul ölçütü değişti).

**Ortak arayüz (B1 üretir, B2 tüketir):**
- Yardımcı: `public.hesap_dogrulanmis_faktor_var(p_user uuid) returns boolean` — `security definer`, `stable`, `set search_path = auth, public`; ACL: public/anon/authenticated EXECUTE YOK, `service_role` EXECUTE VAR.
- Tetikleyici: `protect_platform_admin` on `public.profiles` `before insert or update for each row` → `public.protect_platform_admin_flag()`; hata metinleri: `'is_platform_admin yalniz servis rolleriyle degistirilebilir'` (mevcut, aynen) ve `'mfa_faktoru_yok'` (yeni).
- STRICT blok hatası: `'mfa_gerekli'` (P0001). Kapılı küme: `pg_proc` `public.admin_%` `prosecdef=true` EKSİ `admin_end_all_support_sessions` = **26**. `admin_audit_actions` `prosecdef=false` (kümeye hiç girmez).
- `ef_rol_baglami` destek dalı aal1 → `{"role":null,"kaynak":null,"salt_okuma":false}`.

### Görev B1: Migration `20260924170000_g91_platform_mfa_zorlamasi.sql`

**Dosyalar:**
- Oluştur: `supabase/migrations/20260924170000_g91_platform_mfa_zorlamasi.sql`
- Kaynak (okunur, DOKUNULMAZ): 26 fonksiyonun yerel SON tanımları (aşağıdaki tablo), `20260901120000_g43_bayrak_oturum.sql` (tetikleyici), `20260901100000_g43_askiya_alma.sql` (`ef_rol_baglami`), `20260901130000_g43_aal2_kapisi.sql:1-49` (başlık + blok kalıbı), `20260817110000_g25_mfa_aal_politika.sql:56-74` (yardımcı kalıbı).

**Arayüzler:** Üretir: yukarıdaki ortak arayüz. Tüketmez.

- [ ] **Adım 1: Dosya başlığı + GERİ ALMA yorumu**

```sql
-- G91 (2026-09-23) — Platform MFA zorlaması sunucuya taşınır (spec
-- docs/superpowers/specs/2026-09-23-g91-platform-mfa-sunucu-zorlamasi-design.md
-- §4; kullanıcı kararları K-G91-1/K-G91-2).
--
-- Bug: 48 admin_* DEFINER RPC'nin 28'i aal kontrolsüzdü; sahip postgres
-- bypassrls=true olduğundan mfa_aal2_kapisi RESTRICTIVE politikası bu
-- fonksiyonların İÇİNDE uygulanmıyordu — bayraklı hesabın parolasını bilen
-- biri kod ekranını hiç görmeden /rpc ile kiracılar arası veri okuyabiliyor,
-- platform kimliğinde destek yanıtı yazabiliyordu. Faktörsüz hesaba bayrak
-- verilirse parolayı bilen kendi TOTP'sini kurup aal2 alabiliyordu.
--
-- Düzeltme (E1-E4): (1) bayrak yalnız doğrulanmış faktörü olan hesaba
-- (tetikleyici + hesap_dogrulanmis_faktor_var); (2) 26 fonksiyona G43 K2
-- STRICT aal2 bloğu (bayrak kapısından HEMEN SONRA, girdi kontrolünden ÖNCE);
-- muaf: admin_end_all_support_sessions (kill-switch — MFA cihazı kayıp
-- senaryosunda acil kapatma), admin_audit_actions (INVOKER sabit dizi);
-- (3) ef_rol_baglami destek oturumu dalı STRICT.
--
-- GERİ ALMA:
--   drop trigger if exists protect_platform_admin on public.profiles;
--   create trigger protect_platform_admin before update on public.profiles
--     for each row execute function public.protect_platform_admin_flag();
--   -- protect_platform_admin_flag gövdesi: 20260901120000_g43_bayrak_oturum.sql (create or replace bloğu) AYNEN
--   drop function if exists public.hesap_dogrulanmis_faktor_var(uuid);
--   -- ef_rol_baglami gövdesi: 20260901100000_g43_askiya_alma.sql (create or replace bloğu) AYNEN
--   -- 26 fonksiyon: aşağıdaki "KAYNAK" tablosundaki dosya:satır gövdeleri AYNEN (blok eklenmeden önceki hâl)
```

- [ ] **Adım 2: Yardımcı fonksiyon (E1)**

```sql
-- ════════════════════════════════════════════════════════════════════
-- 1. hesap_dogrulanmis_faktor_var(uuid) — tetikleyici-içi DEFINER yardımcı.
--    mfa_dogrulanmis_faktor_var() (20260817110000:56-67) emsali; farkı
--    parametreli olması: tetikleyici ÇAĞIRANI değil HEDEF hesabı denetler.
--    ACL: üçlü revoke + service_role EXECUTE (tetikleyici INVOKER'dır; e2e ve
--    operatör yolu service_role altında koşar — G40 "dar duruş" istisnası,
--    bekçi 133 grup E kilitler). authenticated'a KAPALI.
-- ════════════════════════════════════════════════════════════════════
create or replace function public.hesap_dogrulanmis_faktor_var(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = auth, public
as $$
  select exists (
    select 1 from auth.mfa_factors
     where user_id = p_user and status = 'verified'
  );
$$;

revoke all on function public.hesap_dogrulanmis_faktor_var(uuid) from public, anon, authenticated;
grant execute on function public.hesap_dogrulanmis_faktor_var(uuid) to service_role;
```

- [ ] **Adım 3: Tetikleyici gövdesi + yeniden tanım (E1)**

`20260901120000_g43_bayrak_oturum.sql`teki `create or replace function public.protect_platform_admin_flag()` gövdesini BİREBİR kopyala; allowlist dalını `tg_op = 'UPDATE'` koşuluna bağla ve yeni dalı ekle:

```sql
create or replace function public.protect_platform_admin_flag()
returns trigger language plpgsql set search_path = public as $$
declare r record;
begin
  -- Rol allowlist (20260727214711:147-155 AYNEN; INSERT'te old yok → yalnız UPDATE).
  if tg_op = 'UPDATE'
     and new.is_platform_admin is distinct from old.is_platform_admin
     and current_user not in ('postgres','service_role','supabase_admin','supabase_auth_admin') then
    raise exception 'is_platform_admin yalniz servis rolleriyle degistirilebilir';
  end if;

  -- G91 E1 — bayrak yalnız doğrulanmış MFA faktörü olan hesaba: INSERT'te
  -- true yazılması ya da UPDATE'te false→true geçişi faktör ister. true→false
  -- SERBEST (Y5 dalı aşağıda). Prosedür: önce TOTP kur, SONRA bayrak.
  if new.is_platform_admin
     and (tg_op = 'INSERT' or not coalesce(old.is_platform_admin, false))
     and not public.hesap_dogrulanmis_faktor_var(new.id) then
    raise exception 'mfa_faktoru_yok';
  end if;

  -- G43 Y5: bayrak GERİ ALINIRKEN açık oturumlar 'incident' ile kapanır (AYNEN).
  if tg_op = 'UPDATE' and old.is_platform_admin = true and new.is_platform_admin = false then
    for r in
      update support_sessions s
         set ended_at = now(), ended_by = 'incident'
       where s.admin_id = new.id and s.ended_at is null
      returning s.id as sid, s.organization_id as org_id,
                (s.write_decision = 'approved') as write_enabled
    loop
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (r.org_id, null, 'support.session_ended', 'support_session', r.sid,
              jsonb_build_object('ended_by', 'incident', 'write_enabled', coalesce(r.write_enabled, false)));
    end loop;
  end if;
  return new;
end; $$;

drop trigger if exists protect_platform_admin on public.profiles;
create trigger protect_platform_admin
  before insert or update on public.profiles
  for each row execute function public.protect_platform_admin_flag();
```

- [ ] **Adım 4: 26 fonksiyona STRICT blok (E2)**

Her fonksiyon için: KAYNAK dosyadaki `create or replace function public.<ad>(…)` bloğunu (imza, `returns`, `language`, `security definer`, `set search_path`, gövde) BİREBİR kopyala; gövdede `raise exception 'yetkisiz';` satırını izleyen `end if;`den HEMEN SONRA şu bloğu ekle (başka hiçbir satır değişmez; `grant`/`revoke` satırları KOPYALANMAZ — `create or replace` ACL'i korur):

```sql
  -- G91 E2 (STRICT aal2 — G43 K2 bloğu 20260901130000:44-49 ile AYNI; bayrak
  -- kapısından HEMEN SONRA, girdi kontrolünden ÖNCE — bekçi 133 NULL argümanla
  -- çağırır ve mfa_gerekli bekler):
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'mfa_gerekli';
  end if;
```

KAYNAK tablosu (yerel son tanım; satır = `create or replace` başlangıcı):

| Fonksiyon | Kaynak |
|---|---|
| `admin_close_support_ticket` | `20260828170000_g37_destek_admin_rpc.sql:189` |
| `admin_dashboard_stats` | `20260901170000_g43_p4_destek_olcut.sql:14` |
| `admin_get_org_usage` | `20260828250000_g39_kullanim_tz.sql:27` |
| `admin_get_organization` | `20260828100000_g35_platform_panel_okuma_rpc.sql:112` |
| `admin_get_support_cooldown` | `20260920100000_g70_platform_sertlestirme_crud.sql:258` |
| `admin_get_support_ticket` | `20260828170000_g37_destek_admin_rpc.sql:81` |
| `admin_list_audit` | `20260920100000_g70_platform_sertlestirme_crud.sql:333` |
| `admin_list_audit_actors` | `20260923100000_g78_aktor_dahil.sql:58` |
| `admin_list_org_invitations` | `20260901160000_g43_davet_aksiyonlari.sql:55` |
| `admin_list_org_staff` | `20260828100000_g35_platform_panel_okuma_rpc.sql:191` |
| `admin_list_organizations` | `20260828130000_g36_talep_admin_rpc.sql:208` |
| `admin_list_platform_announcements` | `20260914100000_g60b_platform_duyuru.sql:131` |
| `admin_list_subscription_requests` | `20260901140000_g43_liste_rpc.sql:141` |
| `admin_list_support_sessions` | `20260901150000_g43_oturum_kasasi.sql:250` |
| `admin_list_support_tickets` | `20260901180000_g43_p4_liste_imlec.sql:117` |
| `admin_list_trial_notifications` | `20260923200000_g83_eposta_kuyrugu.sql:28` |
| `admin_log_export` | `20260924120000_g87_analytics_b.sql:645` |
| `admin_log_password_reset` | `20260901160000_g43_davet_aksiyonlari.sql:164` |
| `admin_mark_support_ticket_read` | `20260828170000_g37_destek_admin_rpc.sql:266` |
| `admin_reply_support_ticket` | `20260828170000_g37_destek_admin_rpc.sql:139` |
| `admin_search_organizations` | `20260914110000_g60b_plan_ai_limit_siralama.sql:114` |
| `admin_search_subscription_requests` | `20260901180000_g43_p4_liste_imlec.sql:26` |
| `admin_set_support_priority` | `20260828170000_g37_destek_admin_rpc.sql:227` |
| `admin_system_overview` | `20260921100000_g71_egilim_sistem.sql:73` |
| `admin_trend_series` | `20260921100000_g71_egilim_sistem.sql:26` |
| `admin_trial_notification_summary` | `20260922100000_g72_deneme_bitis_epostasi.sql:232` |

Kural: fonksiyonun bayrak kapısı `coalesce((select p.is_platform_admin …), false) <> true` biçiminde değilse (farklı yazım), yine bayrak kapısının `end if;`inden sonra eklenir; bayrak kapısından ÖNCE herhangi bir girdi kontrolü varsa o kontrol bayrak kapısının ALTINA taşınmaz — bunun yerine STRICT blok bayrak kapısıyla birlikte fonksiyonun İLK ifadesi olacak şekilde, girdi kontrolünün ÜSTÜNE konur (sıra: bayrak → aal → girdi). `admin_list_org_audit` (G39'da DROP) LİSTEDE DEĞİL, dokunulmaz.

- [ ] **Adım 5: `ef_rol_baglami` destek dalı STRICT (E4)**

`20260901100000_g43_askiya_alma.sql`taki `create or replace function public.ef_rol_baglami(p_org uuid)` bloğunu BİREBİR kopyala; `select (s.write_decision is distinct from 'approved') into v_salt` sorgusunun HEMEN ÜSTÜNE ekle:

```sql
  -- G91 E4 — destek oturumu dalı STRICT: bayraklı hesap aal1'de destek rolü
  -- ALMAZ (yukarıdaki gevşek kapı üyelik dalı için aynen kalır — okul
  -- kullanıcısına MFA dayatılmaz, G32). E1 sonrası bayraklı hesap her zaman
  -- faktörlü olduğundan davranış bugünkü gevşek kapıyla özdeştir; derinlemesine savunma.
  if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    return jsonb_build_object('role', null, 'kaynak', null, 'salt_okuma', false);
  end if;
```

- [ ] **Adım 6: Yerel doğrulama**

Koş (depo kökü): `npx -y supabase@2.116.0 db reset` → hata yok. Ardından psql ile (yerel `postgresql://postgres:postgres@127.0.0.1:54322/postgres`):

```sql
select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'admin\_%' and p.prosecdef
   and p.prosrc like '%raise exception ''mfa_gerekli''%';                       -- 46 (20 eski + 26 yeni)
select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'admin\_%' and p.prosecdef
   and p.prosrc not like '%mfa_gerekli%';                                        -- 1 (admin_end_all_support_sessions)
select tgtype from pg_trigger where tgname='protect_platform_admin';           -- INSERT+UPDATE bitleri (23)
select has_function_privilege('service_role','public.hesap_dogrulanmis_faktor_var(uuid)','EXECUTE'),
       has_function_privilege('authenticated','public.hesap_dogrulanmis_faktor_var(uuid)','EXECUTE'); -- t, f
```

Beklenen: 46 · 1 · 23 · `t,f`. (Yerelde `admin_list_org_audit` DROP edilmiş olmalı; sayı 47 çıkarsa o fonksiyon yerel şemada duruyor demektir — raporda `engeller`e yazılır, ELLE dokunulmaz.)

**Kabul ölçütleri (Opus):** (1) `git diff --name-only` = yalnız bu migration. (2) `db reset` temiz + Adım 6 dört sayı raporda. (3) 26 fonksiyonun HER BİRİNDE blok bayrak kapısının `end if;`inden hemen sonra (Opus 3 rastgele fonksiyonu kaynakla `diff`ler: tek fark blok). (4) `grant`/`revoke`/`drop function` satırı YOK (yardımcı hariç). (5) `supabase/tests/database/95_g40_grant_paritesi.sql` `test db`de yeşil (Opus koşar).

### Görev B2: pgTAP bekçisi `133` + 17 fikstür uyarlaması

**Dosyalar:**
- Oluştur: `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql`
- Değiştir: `supabase/tests/database/{01_platform,24_platform_admin,87_g35_platform_panel,88_g36_talep_merkezi,89_g37_destek,91_g39_denetim_kullanim,92_g43_guvenlik_cekirdegi,93_g43_liste_rpc,94_g43_oturum_kasasi,100_g43_p4_liste_imlec,109_g60_platform_ap5,110_g60b_operator_araclari,118_g70_platform_sertlestirme_crud,119_g71_egilim_sistem,120_g72_deneme_bitis,121_g78_aktor_dahil,128_g87_analytics_b}.sql`

**Arayüzler:** Tüketir: Dalga B ortak arayüzü (yardımcı adı, hata metinleri, 26 sayısı, muaf). Üretmez.

- [ ] **Adım 1: `133` fikstürü**

```sql
-- G91 (2026-09-23) — Platform MFA zorlaması bekçisi (spec §4 E5). Kalıp:
-- 92_g43_guvenlik_cekirdegi.sql (begin/plan/kurulum/set local role + jwt
-- claims/reset role/finish/rollback). ID öneki '133'.
-- Gruplar: A bayrak kuralı (7) · B dinamik STRICT (1 sayım + 26 throws_ok)
-- · C mutlu yol + muaflar (26 + 2) · D ef_rol_baglami (2) · E ACL (4)
-- · F prosrc ikincil kilit (1) → plan(69).
begin;
create extension if not exists pgtap with schema extensions;
select plan(69);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','a0133133-0000-0000-0000-000000000001','authenticated','authenticated','faktorlu-133@test.local'),
  ('00000000-0000-0000-0000-000000000000','b0133133-0000-0000-0000-000000000001','authenticated','authenticated','faktorsuz-133@test.local'),
  ('00000000-0000-0000-0000-000000000000','c0133133-0000-0000-0000-000000000001','authenticated','authenticated','owner-133@test.local');

-- Faktörlü aday: verified TOTP (105_g57_veli_silme.sql:56 emsali).
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('a0133133-1010-0000-0000-000000000001','a0133133-0000-0000-0000-000000000001',
        'Test TOTP 133','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-133');

insert into organizations (id, name, slug) values
  ('13310101-1010-1010-1010-101010101011','Okul 133','okul-133-test');
insert into organization_members (organization_id, user_id, role, status) values
  ('13310101-1010-1010-1010-101010101011','c0133133-0000-0000-0000-000000000001','owner','active');
```

- [ ] **Adım 2: Grup A — bayrak kuralı (7 assert)**

```sql
-- A1: faktörsüz hesaba bayrak → mfa_faktoru_yok (superuser bile geçemez)
select throws_ok(
  $$update profiles set is_platform_admin = true where id = 'b0133133-0000-0000-0000-000000000001'$$,
  'P0001','mfa_faktoru_yok','A1: faktorsuz hesaba bayrak -> mfa_faktoru_yok');                              -- 1
-- A2: faktörlü hesaba bayrak → geçer
select lives_ok(
  $$update profiles set is_platform_admin = true where id = 'a0133133-0000-0000-0000-000000000001'$$,
  'A2: dogrulanmis faktorlu hesaba bayrak lives_ok');                                                       -- 2
-- A3: INSERT yolu — yeni profiles satırı bayrak true + faktörsüz → mfa_faktoru_yok
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','d0133133-0000-0000-0000-000000000001','authenticated','authenticated','insert-133@test.local');
-- handle_new_user profiles satırını false ile yarattı (A6'nın konusu); satırı silip true ile yeniden dene:
delete from profiles where id = 'd0133133-0000-0000-0000-000000000001';
select throws_ok(
  $$insert into profiles (id, full_name, is_platform_admin) values ('d0133133-0000-0000-0000-000000000001','Insert 133', true)$$,
  'P0001','mfa_faktoru_yok','A3: INSERT ile faktorsuz bayrak -> mfa_faktoru_yok');                          -- 3
-- A4: true→false serbest
select lives_ok(
  $$update profiles set is_platform_admin = false where id = 'a0133133-0000-0000-0000-000000000001'$$,
  'A4: bayrak true->false serbest');                                                                        -- 4
-- A5: Y5 dalı korunur — açık destek oturumu 'incident' ile kapanır
update profiles set is_platform_admin = true where id = 'a0133133-0000-0000-0000-000000000001';
insert into support_sessions (id, organization_id, admin_id, started_at, expires_at, reason) values
  ('13330303-3030-3030-3030-303030303001','13310101-1010-1010-1010-101010101011',
   'a0133133-0000-0000-0000-000000000001', now(), now() + interval '2 hours', 'G91 fikstur');
update profiles set is_platform_admin = false where id = 'a0133133-0000-0000-0000-000000000001';
select is(
  (select ended_by from support_sessions where id = '13330303-3030-3030-3030-303030303001'),
  'incident','A5: Y5 dali korunur — bayrak dusunce acik oturum incident ile kapanir');                       -- 5
update profiles set is_platform_admin = true where id = 'a0133133-0000-0000-0000-000000000001';
-- A6: signup yolu kırılmaz — handle_new_user false yazar, INSERT tetikleyicisi geçer
select lives_ok(
  $$insert into auth.users (instance_id, id, aud, role, email) values
    ('00000000-0000-0000-0000-000000000000','e0133133-0000-0000-0000-000000000001','authenticated','authenticated','signup-133@test.local')$$,
  'A6: yeni kayit (handle_new_user, bayrak false) INSERT tetikleyicisinden gecer');                         -- 6
select is((select is_platform_admin from profiles where id = 'e0133133-0000-0000-0000-000000000001'), false,
  'A6b: yeni profil bayraksiz dogar');                                                                      -- 7
```

- [ ] **Adım 3: Grup B — dinamik STRICT bekçisi (1 + 26 assert)**

```sql
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0133133-0000-0000-0000-000000000001","role":"authenticated"}', true);

-- B0: kapılı küme tam 26 (yeni admin_* DEFINER RPC eklenirse bu sayı ve plan kırılır — BİLİNÇLİ fren)
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'admin\_%' and p.prosecdef
      and p.proname <> 'admin_end_all_support_sessions'),
  26::bigint, 'B0: aal2-kapili admin_* DEFINER RPC sayisi 26');                                            -- 8

-- B1..B26: aal claim YOK → her fonksiyon NULL argümanlarla mfa_gerekli fırlatır
--   (girdi kontrolüne ULAŞILMADAN — blok sırası bayrak → aal → girdi).
select throws_ok(
  format('select public.%I(%s)', p.proname,
         coalesce((select string_agg('null::' || format_type(t.oid, null), ', ' order by t.ord)
                     from unnest(p.proargtypes) with ordinality t(oid, ord)), '')),
  'P0001', 'mfa_gerekli', 'B: aal claim yok -> ' || p.proname || ' mfa_gerekli')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like 'admin\_%' and p.prosecdef
  and p.proname <> 'admin_end_all_support_sessions'
order by p.proname;                                                                                        -- 9..34
```

Not: `proargtypes` OID vektörüdür; `unnest(oidvector)` PostgreSQL 15'te desteklenir. `format_type(oid, null)` `uuid`, `text`, `jsonb`, `integer` gibi tam tip adını üretir; `null::tip` dökümü fonksiyonun aşırı yüklemesini tekil seçer.

- [ ] **Adım 4: Grup C — mutlu yol + muaflar (28 assert)**

```sql
select set_config('request.jwt.claims','{"sub":"a0133133-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);

-- C1..C26: aal2 claim VAR → mfa_gerekli FIRLATMAZ (başka hata — gecersiz_girdi/bulunamadi — KABUL).
create or replace function pg_temp.g91_mfa_gerekli_firlatmaz(p_sql text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return true;
exception when others then
  return sqlerrm not like '%mfa_gerekli%';
end $$;

select ok(
  pg_temp.g91_mfa_gerekli_firlatmaz(
    format('select public.%I(%s)', p.proname,
           coalesce((select string_agg('null::' || format_type(t.oid, null), ', ' order by t.ord)
                       from unnest(p.proargtypes) with ordinality t(oid, ord)), ''))),
  'C: aal2 claim var -> ' || p.proname || ' mfa_gerekli FIRLATMAZ')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like 'admin\_%' and p.prosecdef
  and p.proname <> 'admin_end_all_support_sessions'
order by p.proname;                                                                                        -- 35..60

-- C-muaf-1: kill-switch aal claim'siz ÇALIŞIR (MFA cihazi kayip senaryosu)
select set_config('request.jwt.claims','{"sub":"a0133133-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok($$select public.admin_end_all_support_sessions()$$,
  'C-muaf-1: admin_end_all_support_sessions aal1 ile lives_ok (kill-switch muaf)');                        -- 61
-- C-muaf-2: admin_audit_actions INVOKER (kümeye hiç girmez)
select is((select p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace
            where n.nspname='public' and p.proname='admin_audit_actions'), false,
  'C-muaf-2: admin_audit_actions security invoker');                                                       -- 62
```

Not: `pg_temp` içinde yardımcı fonksiyon yaratmak `authenticated` rolü altında `set local role`dan sonra yapılır; `pg_temp` şemasında `create function` için ek yetki gerekmez. Sonnet `db reset` sonrası `test db` koşarak doğrular; `pg_temp` yaratımı `authenticated`da reddedilirse yardımcı `set local role`dan ÖNCE (superuser) yaratılır ve çağrı sırasında rol `authenticated`dır — hangisinin çalıştığı raporda kanıtla yazılır.

- [ ] **Adım 5: Grup D — `ef_rol_baglami` destek dalı (2 assert)**

```sql
reset role;
insert into support_sessions (id, organization_id, admin_id, started_at, expires_at, reason) values
  ('13330303-3030-3030-3030-303030303002','13310101-1010-1010-1010-101010101011',
   'a0133133-0000-0000-0000-000000000001', now(), now() + interval '2 hours', 'G91 D fikstur');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a0133133-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((public.ef_rol_baglami('13310101-1010-1010-1010-101010101011') ->> 'role'), null,
  'D1: bayrakli hesap aal1 -> destek rolu YOK');                                                           -- 63
select set_config('request.jwt.claims','{"sub":"a0133133-0000-0000-0000-000000000001","role":"authenticated","aal":"aal2"}', true);
select is((public.ef_rol_baglami('13310101-1010-1010-1010-101010101011') ->> 'kaynak'), 'destek',
  'D2: bayrakli hesap aal2 -> destek rolu VAR');                                                           -- 64
reset role;
```

- [ ] **Adım 6: Grup E — ACL (4) + Grup F — prosrc ikincil kilit (1)**

```sql
select ok(not has_function_privilege('anon','public.hesap_dogrulanmis_faktor_var(uuid)','EXECUTE'),
  'E1: anon EXECUTE yok');                                                                                 -- 65
select ok(not has_function_privilege('authenticated','public.hesap_dogrulanmis_faktor_var(uuid)','EXECUTE'),
  'E2: authenticated EXECUTE yok');                                                                        -- 66
select ok(has_function_privilege('service_role','public.hesap_dogrulanmis_faktor_var(uuid)','EXECUTE'),
  'E3: service_role EXECUTE var (tetikleyici yolu)');                                                      -- 67
select is((select p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace
            where n.nspname='public' and p.proname='hesap_dogrulanmis_faktor_var'), true,
  'E4: yardimci security definer');                                                                        -- 68
-- F: ikincil kilit — 26 fonksiyonun prosrc'sinde raise satırı (birincil kanıt B grubudur)
select is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'admin\_%' and p.prosecdef
      and p.proname <> 'admin_end_all_support_sessions'
      and p.prosrc like '%raise exception ''mfa_gerekli''%'),
  26::bigint, 'F: 26 fonksiyonun prosrc''sinde mfa_gerekli raise satiri');                                 -- 69

select * from finish();
rollback;
```

- [ ] **Adım 7: 17 mevcut dosyanın fikstürü**

Her dosyada `update profiles set is_platform_admin = true where id = '<uuid>'` (ya da eşdeğer) satırından HEMEN ÖNCE, o hesaba bir verified faktör ekle (id: hesabın uuid'inin ikinci grubunu `1010` yap — `105:56` deseni; çakışma yoksa):

```sql
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values ('<hesap-uuid, 2. grup 1010>','<hesap-uuid>','G91 fikstur','totp'::auth.factor_type,'verified'::auth.factor_status, now(), now(), 'GIZLI-<dosya-no>');
```

Ardından `db reset` + `test db` koş; KIRMIZI kalan her dosyada, 26 RPC'den birini bayraklı hesapla aal claim'siz çağıran mutlu-yol testlerinin `set_config('request.jwt.claims', …)` dizesine `,"aal":"aal2"` ekle (92:D8 kalıbı). Negatif testler (`yetkisiz` bekleyenler: bayraksız/aal'siz) DOKUNULMAZ; `92` D1-D7 AYNEN kalır. `01_platform.sql`/`24_platform_admin.sql` tetikleyicinin "yalniz servis rolleriyle" hatasını sınıyorsa o testler aynen yeşil kalmalı (allowlist dalı UPDATE'te korunur).

- [ ] **Adım 8: Tam kapı**

Koş: `npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db`
Beklenen: tüm dosyalar PASS; raporda dosya sayısı, toplam assert, `133`'ün 69/69 satırı.

**Kabul ölçütleri (Opus):** (1) `133` plan(69) ve 69 ok. (2) `test db` TAM yeşil (Opus kendisi koşar; çıktı satırı raporda). (3) 17 dosyanın HER BİRİNDE bayraktan önce faktör insert'i (Opus `grep -c "auth.mfa_factors" <dosya>` ≥ 1). (4) Hiçbir mevcut assert SİLİNMEDİ (`git diff --stat` yalnız ekleme/claim değişikliği; `select plan(` sayıları değişmedi). (5) İnceleme Odağı #1-#4 assert'leri (A6, A4/A5, C-muaf-1, B grubu) mevcut.

**Fable commit:** `feat(db): G91 — platform MFA zorlaması sunucuya: bayrak yalnız faktörlü hesaba (tetikleyici), 26 admin_* RPC STRICT aal2, ef_rol_baglami destek dalı STRICT + pgTAP bekçisi 133 ve 17 fikstür` (B1+B2 tek commit — migration ve testleri ayrılamaz).

---

## Dalga C — Edge Function ve e2e (C1 ‖ C2)

### Görev C1: `_shared/jwt-aal.ts` + iki EF kapısı

**Dosyalar:**
- Oluştur: `supabase/functions/_shared/jwt-aal.ts`
- Değiştir: `supabase/functions/platform-admin/index.ts:62-66` (import), `:219-222` (kapı)
- Değiştir: `supabase/functions/manage-support/index.ts:34-38` (import), `:52-64` (`ERROR_STATUS`), `:351-354` (platform dalı)

**Arayüzler:** Üretir: `export function decodeJwtAal(authHeader: string): string | null`. Tüketmez.

- [ ] **Adım 1: Ortak modül**

```ts
// supabase/functions/_shared/jwt-aal.ts — G91 E3. trial-emails/index.ts:88-100
// ve manage-mfa/index.ts:219-231 kalıbı TEK kaynağa alınır (yeni çağıranlar
// buradan ithal eder; eski iki kopya G91 kapsamı DIŞI — devir). JWT imzası
// `auth.getUser()` tarafından ZATEN doğrulanmıştır; burada yalnız `aal`
// claim'i okunur, imza tekrar DOĞRULANMAZ. Bozuk/eksik payload `null` döner.
export function decodeJwtAal(authHeader: string): string | null {
  try {
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const [, payloadB64] = token.split('.');
    if (!payloadB64) return null;
    const normalized = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
    return typeof payload.aal === 'string' ? payload.aal : null;
  } catch {
    return null;
  }
}
```

- [ ] **Adım 2: `platform-admin/index.ts`**

Import: `import { decodeJwtAal } from '../_shared/jwt-aal.ts';` (`:66` `corsUygula` satırından sonra). Kapı: `:219-222` bloğunun (`if (profileError || !profile || profile.is_platform_admin !== true) { return json(401, { error: 'yetkisiz' }); }`) HEMEN ARDINA:

```ts
    // G91 E3 — STRICT aal2 (derinlemesine savunma): bayrak kontrolü profiles
    // RLS'i (mfa_aal2_kapisi) üzerinden faktörlü hesabı aal1'de zaten keser;
    // bu satır faktörsüz bayraklı hesabı da (E1 sonrası prod'da üretilemez)
    // kapatır ve sözleşmeyi AÇIKÇA yazar. ERROR_STATUS.mfa_gerekli = 403 (G43 K2).
    if (decodeJwtAal(authHeader) !== 'aal2') return json(403, { error: 'mfa_gerekli' });
```

`assertRate` bloğu bu satırdan SONRA kalır (aal1 istek bütçe tüketmez).

- [ ] **Adım 3: `manage-support/index.ts`**

Import aynı satır. `ERROR_STATUS`: `gecersiz_durum: 409,` satırından sonra `mfa_gerekli: 403, // G91 E3 — platform dalı aal2 şartı` ekle (`...DESTEK_HATA_KODLARI` en sonda kalır; alt-dize çakışması yok: `mfa_gerekli` hiçbir mevcut anahtarın alt dizesi değil). `handleSignView` `:352`:

```ts
  if (!ticket && (await isPlatformAdmin(userClient, user.id))) {
    // G91 E3 — platform yetkilisi dalı STRICT aal2 (okul dalı yukarıda, dokunulmaz).
    if (decodeJwtAal(await authHeaderOf(userClient)) !== 'aal2') return err('mfa_gerekli');
    ticket = await loadTicket(serviceClient, ticketId);
  }
```

`handleSignView`in imzasında `authHeader` yoksa: `handleRequest` içinde `req.headers.get('Authorization') ?? ''` değeri `handleSignView(body, userClient, serviceClient, authHeader)` dördüncü parametre olarak geçirilir ve yukarıdaki satır `decodeJwtAal(authHeader)` olur (`authHeaderOf` YAZILMAZ — bu satır yalnız imza kararını gösterir; kesin biçim: dördüncü parametre). Diğer handler'lar DOKUNULMAZ.

- [ ] **Adım 4: Doğrulama**

Koş: `npx -y deno@2.9.6 check supabase/functions/_shared/jwt-aal.ts supabase/functions/platform-admin/index.ts supabase/functions/manage-support/index.ts; echo "exit=${PIPESTATUS[0]}"`
Beklenen: `exit=0`. Ardından `grep -n "decodeJwtAal" supabase/functions/platform-admin/index.ts supabase/functions/manage-support/index.ts` → her dosyada import + 1 kullanım.

**Kabul ölçütleri (Opus):** (1) `deno check` 0 (Opus koşar). (2) `platform-admin` kapı sırası: bayrak → aal → `assertRate` (satır numaralarıyla). (3) `manage-support` yalnız platform dalında aal kontrolü; okul dalı diff'te yok. (4) Yerel duman (Opus, Dalga B uygulanmış yerel DB'de): bayraklı+faktörlü e2e hesabıyla `POST /auth/v1/token?grant_type=password` → aal1 access token → `curl -X POST http://127.0.0.1:54321/functions/v1/platform-admin -H "Authorization: Bearer <aal1>" -H "apikey: <anon>" -d '{"action":"list"}'` → HTTP 403 `{"error":"mfa_gerekli"}` (önce `docker restart supabase_edge_runtime_anaokulu`).

**Fable commit:** `feat(ef): G91 E3 — platform-admin ve manage-support platform dalı STRICT aal2 (_shared/jwt-aal.ts tek kaynak)`.

### Görev C2: e2e fikstürü "önce TOTP, sonra bayrak" + 3 spec kod ekranına geçer

**Dosyalar:**
- Oluştur: `apps/web/e2e/helpers/totp.ts`
- Değiştir: `apps/web/e2e/helpers/kurulum.ts:1049-1091` (`platformYetkilisiKur`)
- Değiştir: `apps/web/e2e/platform-duyuru-realtime.spec.ts` (yerel `totpKoduUret`/`base32Coz`/`hmacSha1` kopyası + `:98-125` sihirbaz adımları), `apps/web/e2e/platform-export.spec.ts` (kopya + `:142-172`), `apps/web/e2e/platform-sistem-egilim.spec.ts` (kopya + `:120-160`; `:178` yorumu)
- Koşulur (değişmez): `apps/web/e2e/destek-gecmis-aski.spec.ts`

**Arayüzler:** Üretir: `platformYetkilisiKur(email): Promise<{ email; password; userId; totpSecret: string }>`; `helpers/totp.ts` → `export async function totpKoduUret(sir: string, zamanMs = Date.now()): Promise<string>`. Tüketir: Dalga B tetikleyici kuralı (bayrak PATCH'i faktörsüz hesapta `mfa_faktoru_yok` ile 4xx döner — yeni sıra bunu önler).

- [ ] **Adım 1: `helpers/totp.ts`**

`platform-duyuru-realtime.spec.ts`teki `ALFABE`, `base32Coz`, `hmacSha1`, `totpKoduUret` tanımlarını (satır ~40-82) BİREBİR bu dosyaya taşı; `totpKoduUret`i `export` et (diğerleri modül-içi). Dosya başı yorumu: "G91 C2 — üç platform spec'indeki üçüz kopya TEK kaynağa alındı; 4. kopya YAZILMAZ."

- [ ] **Adım 2: `platformYetkilisiKur` yeni adım (1b)**

`(1)` hesap yaratımından SONRA, `(2)` bayrak PATCH'inden ÖNCE:

```ts
  // (1b) G91 E1/E7 — "önce TOTP, sonra bayrak": tetikleyici faktörsüz hesaba
  // bayrak vermez (mfa_faktoru_yok). Hesap olarak giriş → TOTP enroll →
  // challenge → verify (GoTrue REST; yerelde captcha kapalı). Dönen secret'ı
  // spec'ler /auth/dogrulama kod ekranında kullanır.
  const girisRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY as string },
    body: JSON.stringify({ email, password }),
  });
  if (!girisRes.ok) throw new Error(`Platform yetkilisi girişi başarısız: ${await hataMetni(girisRes)}`);
  const { access_token: erisim } = (await girisRes.json()) as { access_token: string };
  const kullaniciBasliklari = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_ANON_KEY as string,
    Authorization: `Bearer ${erisim}`,
  };
  const enrollRes = await fetch(`${SUPABASE_URL}/auth/v1/factors`, {
    method: 'POST',
    headers: kullaniciBasliklari,
    body: JSON.stringify({ factor_type: 'totp', friendly_name: 'E2E TOTP' }),
  });
  if (!enrollRes.ok) throw new Error(`TOTP enroll başarısız: ${await hataMetni(enrollRes)}`);
  const enroll = (await enrollRes.json()) as { id: string; totp: { secret: string } };
  const challengeRes = await fetch(`${SUPABASE_URL}/auth/v1/factors/${enroll.id}/challenge`, {
    method: 'POST',
    headers: kullaniciBasliklari,
    body: '{}',
  });
  if (!challengeRes.ok) throw new Error(`TOTP challenge başarısız: ${await hataMetni(challengeRes)}`);
  const challenge = (await challengeRes.json()) as { id: string };
  const verifyRes = await fetch(`${SUPABASE_URL}/auth/v1/factors/${enroll.id}/verify`, {
    method: 'POST',
    headers: kullaniciBasliklari,
    body: JSON.stringify({ challenge_id: challenge.id, code: await totpKoduUret(enroll.totp.secret) }),
  });
  if (!verifyRes.ok) throw new Error(`TOTP verify başarısız: ${await hataMetni(verifyRes)}`);
  const totpSecret = enroll.totp.secret;
```

Dönüş: `return { email, password, userId, totpSecret };`. Import: `import { totpKoduUret } from './totp';`. Fonksiyon başındaki blok yorumu G91 sırasına göre güncellenir (bayrak PATCH'i "faktörlü hesaba" cümlesi).

- [ ] **Adım 3: Üç spec — sihirbaz yerine kod ekranı**

Her spec'te: yerel `ALFABE/base32Coz/hmacSha1/totpKoduUret` tanımları SİLİNİR, `import { totpKoduUret } from './helpers/totp';` eklenir. Giriş bloğu şu kalıba döner (`platform-export.spec.ts` (c)-(e) yerine; diğer ikisinde eşdeğer satırlar):

```ts
  // (c) /admin/login girişi — G53 AAL kapısı faktörlü hesabı bayrak sorgusuna
  //     girmeden /auth/dogrulama'ya götürür (state.from = '/admin').
  await page.goto('/admin/login');
  await page.getByLabel('E-posta').fill(yetkili.email);
  await sifreAlani(page).fill(yetkili.password);
  await page.getByRole('button', { name: 'Giriş Yap' }).click();

  // (d) G91 — kod ekranı (MFA_METIN.kodEkrani: 'Kimliğini Doğrula' / 'Doğrulama Kodu' / 'Doğrula').
  await expect(page.getByRole('heading', { level: 1, name: 'Kimliğini Doğrula' })).toBeVisible();
  await page.getByLabel('Doğrulama Kodu').fill(await totpKoduUret(yetkili.totpSecret));
  await page.getByRole('button', { name: 'Doğrula', exact: true }).click();
  await page.waitForURL(/\/admin$/);

  // (e) aal2 — hedef sayfa gerçek içerikle (Outlet) render edilir.
  await page.goto('/admin/organizations');
  await expect(page.getByRole('heading', { level: 1, name: PLATFORM_ADMIN_METIN.baslik })).toBeVisible();
```

Kod ekranı 6 hane dolunca otomatik gönderiyorsa (`dogrulama.tsx` davranışı; Sonnet dosyayı okur) "Doğrula" tıklaması `if (await page.getByRole('button', { name: 'Doğrula', exact: true }).isVisible()) …` biçiminde koşullu YAZILMAZ — davranış tek ve kesin seçilir, spec'te yorumla gerekçelenir. `platform-duyuru-realtime` `yetkiliPage`, `platform-sistem-egilim` `/admin/system` hedefi kendi satırlarıyla. `platform-sistem-egilim.spec.ts:178` yorumu: "`admin_trial_notification_summary()` G91 ile STRICT aal2 — bu oturum aal2 (kod ekranı geçildi), kart veri dalında render edilir."

- [ ] **Adım 4: Koşu (açık izin — kartta yazılır)**

Koş (apps/web): `npx playwright test --config=e2e/playwright.config.ts platform-duyuru-realtime.spec.ts platform-export.spec.ts platform-sistem-egilim.spec.ts destek-gecmis-aski.spec.ts`
Ön koşul: Dalga B migration'ı yerel DB'de (`db reset`), EF değişti ise `docker restart supabase_edge_runtime_anaokulu`.
Beklenen: 4 spec PASS; raporda süre ve özet satırı.

**Kabul ölçütleri (Opus):** (1) `grep -rn "async function totpKoduUret" apps/web/e2e` → yalnız `helpers/totp.ts`. (2) Üç spec'te "Uygulamayı Bağla"/"Anahtar"/"Kurtarma Kodların" dizeleri YOK. (3) `platformYetkilisiKur` sırası: users → token → factors → challenge → verify → profiles PATCH (satır numaralarıyla). (4) 4 spec Opus tarafından da koşulur ve yeşil (tüm e2e Fable kapısında). (5) Locator kuralı: yeni satırlarda çıplak `getByText` yok.

**Fable commit:** `test(e2e): G91 E7 — platform yetkilisi fikstürü "önce TOTP, sonra bayrak"; üç platform spec'i kurulum sihirbazı yerine /auth/dogrulama kod ekranından geçer; totpKoduUret tek kaynak`.

---

## Dalga D — Doküman

### Görev D1: teknik-mimari + G44 spec + CLAUDE.md

**Dosyalar:**
- Değiştir: `teknik-mimari.md` §5.3 (~757-763), §8.3 tablo (~4854 ve MFA satırı ~4855), G43 K2 paragrafı (~886-905), §11.1 #1a (~6171)
- Değiştir: `docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` §0.1 tablo (K-G44-7 satırı) ve §8
- Değiştir: `CLAUDE.md` "Kod" bölümü (satır 168 civarındaki migration damgası maddesinden SONRA)

- [ ] **Adım 1: teknik-mimari §5.3** — K-G44-7 kart cümlesi ("`/login`'de "Hesabın yok mu?" satırı ile güven şeridi ARASINDA … yeri (her cihazda, form sütunu) korundu.") yerine: "**G91 (K-G91-1, 2026-09-23):** `/login`'de `/admin/login`'e görünür bağlantı YOK — K-G44-3 sessiz bağlantısı ve K-G44-7 kartı KALDIRILDI (kart güvenlik kontrolü değildi; operatör adresi bilir, `RequireAuth` `/admin` derin bağlantılarını `/admin/login`'e yollar). Kilit: `tests/routes/login.test.tsx` negatif testi."
- [ ] **Adım 2: teknik-mimari §8.3 tablo** — "Leaked password protection | **Açık**" → "| Leaked password protection | **Kapalı — Free planda açılamaz (Pro özelliği; advisor WARN 2026-09-23). Pro'ya geçilirse AÇ** | Sızmış şifreleri reddeder |". MFA satırı sonuna: " **G91 (2026-09-23): platform hesabında zorlama SUNUCUDA STRICT** — bayrak yalnız doğrulanmış faktörlü hesaba (`protect_platform_admin_flag`), tüm `admin_*` DEFINER RPC'leri (kill-switch hariç) ve platform EF yolları aal2 ister."
- [ ] **Adım 3: teknik-mimari G43 K2 paragrafı** — "Kapsam ölçütü (Kilit karar #4)" cümlesinden sonra: "**REVİZYON (G91, 2026-09-23 — K-G91-2):** Kilit karar #4'ün kapsam ölçütü KALDIRILDI: `admin_*` DEFINER RPC'lerinin TAMAMI (bugün 46 = 20 + 26; destek yazışma RPC'leri DAHİL — aal1 oturumla platform kimliğinde mesaj yazılması oltalama kanalıydı) STRICT aal2 ister; tek muaf kill-switch `admin_end_all_support_sessions`. Ek kapı: bayrak yalnız doğrulanmış faktörü olan hesaba verilebilir (`mfa_faktoru_yok`; INSERT+UPDATE); `ef_rol_baglami` destek dalı STRICT; `platform-admin`/`manage-support` platform dalı `_shared/jwt-aal.ts` ile aal2. Bekçi: `133_g91_platform_mfa_zorlamasi.sql` (pg_proc'tan dinamik, sayım 26). Gerekçe ve kanıt: `docs/audit/91-platform-mfa-sunucu-zorlamasi.md`."
- [ ] **Adım 4: teknik-mimari §11.1 #1a** — hücreye "`/login`'de bağlantı YOK (G91)" eklenir.
- [ ] **Adım 5: G44 spec** — §0.1 K-G44-7 satırı sonuna " **→ G91 K-G91-1 (2026-09-23) ile KALDIRILDI.**"; §8 ilk maddeden sonra: "**REVİZYON (G91):** güvenlik duruşu sunucu zorlamasıyla değişti — bkz. `2026-09-23-g91-platform-mfa-sunucu-zorlamasi-design.md`."
- [ ] **Adım 6: CLAUDE.md** — "Kod" bölümüne madde: "- (G91, 2026-09-23) Yeni `admin_*` SECURITY DEFINER RPC yazan HER migration, bayrak kapısından hemen sonra G43 K2 STRICT aal2 bloğunu (`raise exception 'mfa_gerekli'`) taşır ve `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql`teki sayımı (`B0`, bugün 26) + `plan()` değerini günceller; tek muaf kill-switch `admin_end_all_support_sessions`. `profiles.is_platform_admin` yalnız doğrulanmış MFA faktörü olan hesaba verilebilir (`mfa_faktoru_yok`) — prod prosedürü: önce TOTP, sonra bayrak."

**Kabul ölçütleri (Opus):** `grep -n "K-G91-1" teknik-mimari.md` ≥ 2; `grep -n "Free planda açılamaz" teknik-mimari.md` = 1; `grep -n "REVİZYON (G91" teknik-mimari.md docs/superpowers/specs/2026-09-02-g44-platform-giris-design.md` ≥ 2; `grep -n "G91, 2026-09-23" CLAUDE.md` = 1; hiçbir kod dosyası diff'te yok.

**Fable commit:** `docs(g91): teknik-mimari §5.3/§8.3/G43 K2/§11.1 + G44 spec revizyonu + CLAUDE.md STRICT aal2 kuralı`.

### Görev D2 (Fable): kapanış

- [ ] `npm run build` + `npm run lint` + `check:bundle` + `check:headers` (apps/web) — çıktılar rapora.
- [ ] `docs/audit/91-platform-mfa-sunucu-zorlamasi.md`: soru, değerlendirme (C1-C8 + Opus kararları), kanıt tablosu, dalgalar/koşu kimlikleri, kapsam dışı devirler (audit_log okuma izi, `admin_log_password_reset`, `function_search_path_mutable`, `decodeJwtAal` eski kopyaları, sihirbaz e2e kapsamı), 🔒 kullanıcı adımları (E11).
- [ ] teknik-mimari §19 G91 satırı; hafıza `g91-…` KAPANDI + `g44-…` güncelleme + envanter Rev. 2 satırı.
- [ ] Commit: `docs(g91): kapanış — rapor 91 + §19 satırı`.

---

## Öz-inceleme

1. **Spec kapsamı:** E1 → B1 Adım 2-3 / B2 Grup A · E2 → B1 Adım 4 / B2 Grup B-C-F · E3 → C1 · E4 → B1 Adım 5 / B2 Grup D · E5 → B2 · E6 → B2 Adım 7 · E7 → C2 · E8/E9 → A1 · E10 → D1/D2 · E11 → D2 raporu (🔒). Boşluk yok.
2. **Yer tutucu taraması:** "TBD/TODO/uygun hata işleme" yok. C1 Adım 3 `authHeaderOf` satırı yalnız imza kararını gösterir ve kesin biçim (dördüncü parametre) aynı adımda yazılıdır. C2 Adım 3 "Doğrula" tıklaması: Sonnet `dogrulama.tsx`i okuyup TEK davranış seçer (koşullu yazmaz) — kesinlik kartta.
3. **Tip/ad tutarlılığı:** `hesap_dogrulanmis_faktor_var(uuid)` B1/B2/D1 aynı; `mfa_faktoru_yok`/`mfa_gerekli` her yerde aynı; `totpSecret`/`totpKoduUret` C2 içinde aynı; `decodeJwtAal` C1 tek imza.
4. **İnceleme Odağı:** #1 A6/A6b · #2 A4/A5 · #3 C-muaf-1 · #4 B grubu · #5 A1 Adım 6 (mevcut guard testleri) + negatif kilit. Hepsi sahibi görevde.
