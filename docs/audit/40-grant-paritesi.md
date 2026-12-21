# 40 — Grant Paritesi (Data API ayrıcalık modeli) Kapanış Raporu

**Tarih:** 2026-08-27 · **Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev
kendi commit'i, push YOK).
**Spec:** `docs/superpowers/specs/2026-08-27-g40-grant-paritesi-design.md`
**Plan:** `docs/plans/40-grant-paritesi.md` (Task 1-5)
**Öncül:** `docs/audit/39-denetim-kullanim.md` §6(c) "Ortam sürüklenmesi — pin'siz Supabase CLI"

---

## 1. Kapsam ve kanıt zinciri

### 1.1 Kök neden

`npx supabase` sürüme sabitlenmediği için yerel yığın 2026-08-26'da CLI **2.114.0 →
2.116.0**'a atladı. 2.116.0, `api.auto_expose_new_tables` bayrağının varsayılanını
`false → true` çevirdi; bayrak unset/true iken CLI `supabase start` / `db reset` sırasında
koştuğu `LEGACY_START_REVOKE_API_PRIVILEGES_SQL` bloğunu hiç çalıştırmıyor. Supabase
postgres imajının başlangıç şeması `public` şemasında `postgres` ve `supabase_admin`
rolleri için varsayılan ayrıcalık (default privileges) tanımlar:

```
pg_default_acl (public, owner postgres):
  r → postgres,anon,authenticated,service_role = arwdDxtm
  f → postgres,anon,authenticated,service_role = X
  S → postgres,anon,authenticated,service_role = rwU
```

Eski CLI bu grant'ları yerelde geri alıyordu; yeni CLI almıyor. Repodaki migration'ların
büyük kısmı yalnız `revoke … from public` yazdığı için (`PUBLIC` sözde-rolü ile `anon` AYRI
grantee'lerdir) `anon`/`authenticated`'ın DOĞRUDAN grant'ı kalıyordu.

### 1.2 Canlı (prod) ölçüm — 2026-08-27, salt-okuma (BULGU KAYDI)

`anaokulu-prod` (ref `xynjhmbloskdjfkeefjc`, migration ucu `20260827160000` = G34):

| Ölçüm | Değer |
|---|---|
| `pg_default_acl` (public, postgres + supabase_admin) | yerelle **birebir aynı** |
| `anon` EXECUTE alan fonksiyon | **74 / 154** |
| `anon` INSERT alan tablo | **42 / 66** |
| `authenticated` INSERT alan tablo | **56 / 66** |
| `authenticated` TRIGGER/REFERENCES/MAINTAIN taşıyan tablo | **59** |
| Örnek | `save_daily_reports` `anon=X`; `messages` `anon=arwdxtm`; `lottery_lock_draw` `anon=X` |

**Çerçeve (dürüst):** fiili veri sızıntısı ÖLÇÜLMEDİ. 209 policy'nin kimlik gerektirmeyen
tek istisnası `plans_select`'tir; INSERT `with_check`'lerinin tamamı `role_can`/`current_*`
çağırır; RPC iç kapıları `yetkisiz` atar. Kaybolan şey **savunma derinliği** ve testlerin
ölçebilirliğiydi. Tek yetki-düzeyi gerçek açık: `anon`'un tablo-seviyesi SELECT'inin,
`authenticated`'a kapalı **7 PII kolonunu** kapsaması — `guardians.national_id`,
`guardians.occupation`, `payments.note`, `payments.received_by`, `payments.restricted_at`,
`subscriptions.note`, `subscriptions.seats` (G26/G30 kolon maskeleri yalnız
`authenticated`'tan alınmıştı). Ayrıca `authenticated`'ın `MAINTAIN`'i kiracılar arası
`vacuum full` DoS, `TRIGGER`'ı ortak tabloya trigger takma yüzeyi demekti (ikisi de yerelde
ampirik olarak geçti).

### 1.3 Kapsam dışı (bilinçli)

`storage` şemasının **nesne** ayrıcalıkları · `service_role` genel revoke ·
`supabase_admin` default ACL'i (`postgres` değiştiremez — `permission denied to change
default privileges`) · Realtime/GraphQL ayarları · TRUNCATE (zaten kapalıydı, bekçi
korundu) · `supabase/config.toml`'a `auto_expose_new_tables` YAZILMADI (yerel prod-sadık
kalsın diye; alan 2026-10-30'da kalkıyor, CLI pini yeterli).

## 2. Teslim

| # | Teslim | Yol |
|---|---|---|
| 1 | Migration (Katman A + Katman B + istisnalar) | `supabase/migrations/20260828260000_g40_grant_paritesi.sql` |
| 2 | Kalıcı bekçi (9 iddia grubu, `aclexplode` + NULL-güvenli) | `supabase/tests/database/95_g40_grant_paritesi.sql` |
| 3 | Test-içi grant / `42501` düzeltmeleri | 11 dosya (liste §3) |
| 4 | CLI pini (8 çağrı, 3 workflow) | `.github/workflows/saas-ci.yml` · `saas-deploy.yml` · `saas-e2e.yml` |
| 5 | Kalıcı kurallar | `CLAUDE.md` (damga ucu · grant modeli · yerel CLI pini) |
| 6 | Tek doğru kaynak | `teknik-mimari.md` §4.6 (+ §4.4, §11.2, §12.1, §12.2, §19) |
| 7 | Bu rapor | `docs/audit/40-grant-paritesi.md` |

**Plan commit'i `97cec75f` bu aralığın DIŞINDADIR** (plan yürütme öncesi commit'lidir —
`docs/plans/40-grant-paritesi.md`, Task 1-5).

**Commit'ler:** `5f66f8a4` (Task 1 — migration + bekçi 95 + 11 pgTAP dosyasında 25 assert) ·
`1ece50cf` (Task 2 — CLI pini 8 çağrı + CLAUDE.md) · `8bf3454e` (Task 4 fix — Task 1/2
inceleme kalemlerinin ayrı `fix` commit'i: rollback `profiles` grant'ı, `22_consents.sql`
`on table` stili, bekçi 95 assert #27 ASCII adı + assert #10 sabit-liste notu, `saas-ci.yml`
yorumundaki dosya sayısı 28→31) · `4afe65ed` (Task 4 doküman — `teknik-mimari.md` §4.6 +
bu rapor + plan Global Constraints + spec düzeltmesi) · bu commit (Task 4 Fix turu 1 —
Opus inceleme I-1/I-2/8 Minor + Task 5 hosted-dev provası ATLANDI kararı, §7).

## 3. Test sayıları

(Task 3 raporu §3'ten aynen.)

| Ölçüm | Sonuç |
|---|---|
| pgTAP dosya (`tests/database/*.sql`) | 90 (89 + `95_g40_grant_paritesi.sql`) |
| pg_prove toplam (+ `tests/veli_portali.sql`) | **Files=91** |
| Toplam assert | **Tests=4223** |
| Sonuç | **PASS — 0 kırmızı** (G39 kapanışındaki 31 dosya / 79 `not ok` KAPANDI) |
| `95_g40_grant_paritesi.sql` `plan(N)` | `plan(32)`, 32 assert |
| vitest | 243 dosya / 4300 test — G39 tabanı, DEĞİŞMEDİ |
| lint / build | temiz, 0 hata / başarılı (`tsc --noEmit` + `vite build`) |
| bundle | 231.06 KB / 260.00 KB |

**Düzeltilen 25 assert / 11 dosya (§4.1 üçüncü sınıf):**

| Dosya | Assert(ler) | Çözüm sınıfı |
|---|---|---|
| `01_platform.sql` | #15,#16 | test-içi grant (`profiles.is_platform_admin` UPDATE + `organization_members` INSERT) |
| `02_domain_core.sql` | #9 | test-içi grant (`children` INSERT) |
| `04_fees.sql` | #6 | test-içi grant (`invoices` INSERT) |
| `05_lottery.sql` | #14-18 | test-içi grant (5 kura tablosu INSERT) |
| `06_invite_accept.sql` | #6 | beklenti `P0001`→`42501` (ACL kapısı) |
| `07_onboarding.sql` | #4 | beklenti `P0001`→`42501` (ACL kapısı) |
| `15_saglamlastirma.sql` | #23,#24 | test-içi grant (`idempotency_keys`/`rate_limits` INSERT) |
| `66_mfa_aal_politika.sql` | #9,#10 | test-içi grant (`children` INSERT) |
| `90_g38_destek_oturumu.sql` | #63,68,69,74,76,77 | test-içi grant (`children`/`organization_members` INSERT + `subscriptions` UPDATE) |
| `veli_portali.sql` | #16 | test-içi grant (`kvkk_requests` INSERT) |
| `22_consents.sql` | #11 | ACL reddi çevrimi (`is_empty` → `throws_ok('42501', null, …)`, anon SELECT erişim iddiası — plan simülasyonunun "etkilenmez" saydığı kapsam-dışı 3. kategori, ledger ruling'iyle sanksiyonlu kapsama alındı) |
| `22_consents.sql` | #12,#13 | test-içi grant (`consents` I/U — RLS/sessiz-davranış semantiği aynen korunur) |

10 planlı dosya (22 assert) + `22_consents.sql` (3 assert) = **25 assert / 11 dosya**.
`61_bulletins_rpc.sql` / `62_uyari_sema.sql` / `68_g26_erisim_grant.sql` DEĞİŞMEDİ
(`git status --porcelain` ile kanıtlandı).

⚠ Spec §4.1 "24 / 12" der. Fark `61_bulletins_rpc:13` ve `62_uyari_sema:122`'dir:
simülasyon `role_can` anon istisnasını İÇERMİYORDU; migration onu içerdiği için bu iki dosya
**kendiliğinden yeşildir ve DEĞİŞTİRİLMEMİŞTİR** (`git status --porcelain` ile kanıtlandı).

## 4. ACL sayımları — önce / sonra

(Task 3 raporu §4 ve §4.1'den özetlenerek taşındı — özde kayıp yok, "Hedef" sütunu brief
şablonu gereği "Dev prova (§7)" ile değiştirildi; sorgular §S bloğu —
`docs/plans/40-grant-paritesi.md` Task 3 içinde tam metin.)

| § | Ölçüm | Canlı (önce) | Yerel (önce) | Yerel (sonra) | Dev prova (§7)* |
|---|---|---|---|---|---|
| S1 | `anon` etkin EXECUTE | 74 / 154 | 78 / 182 | **2** | ATLANDI |
| S2b | `anon` etkin SELECT | — | 45 / 72 | **1** | ATLANDI |
| S2b | `anon` etkin INSERT | 42 / 66 | 44 / 72 | **0** | ATLANDI |
| S3b | `authenticated` etkin INSERT | 56 / 66 | 58 / 72 | **9 tablo** | ATLANDI |
| S3b | `authenticated` TRIGGER∨REFERENCES∨MAINTAIN | 59 | 59 / 72 | **0** | ATLANDI |
| S4 | `authenticated` kolon UPDATE | — | `organizations`×5 | **6 satır** | ATLANDI |
| S5 | `PUBLIC` EXECUTE | — | 22 / 182 | **0** | ATLANDI |
| S6 | sequence anon/auth satırı | — | 12 | **0** | ATLANDI |
| S7 | `pg_default_acl` sızıntısı (r/f/S) | yerelle aynı | 16 / 2 / 6 | **0 / 0 / 0** | ATLANDI |
| S8 | 5 fonksiyonda `service_role` EXECUTE | — | 5/5 `t` | **5/5 `f`** | ATLANDI |
| S9 | 11 policy fonksiyonunda `authenticated` doğrudan EXECUTE | — | 11/11 `t` | **11/11 `t`** | ATLANDI |
| S10 | `public` sahipliği | %100 `postgres` (MCP salt-okuma, §7) | 327+182, %100 `postgres` | **327+182, %100 `postgres`** | ATLANDI |

**12/12 satırın tamamı hedefi tuttu — Task 3 Step 18 sapma taraması TEMİZ, Task 1'e geri
dönülmedi.**

\* Dev prova ATLANDI (kullanıcı kararı, §7) — canlı deploy sonrası aynı hedef değerlerle
zorunlu ölçüm tekrarlanır (§6(b) madde 3).

### 4.1 Katman A hassasiyet kanıtı (geri alınmış transaction)

| Ölçüm | Önce (migration'sız) | Sonra | Yorum |
|---|---|---|---|
| `tablo/anon/SELECT` | `t` | **`f`** | Katman A tabloda ÇALIŞIYOR |
| `tablo/anon/INSERT` | `t` | **`f`** | |
| `tablo/authenticated/SELECT` | `t` | **`f`** | |
| `tablo/authenticated/INSERT` | `t` | **`f`** | |
| `tablo/authenticated/TRUNCATE` | `t` | **`f`** | |
| `sequence/anon/USAGE` | `t` | **`f`** | Katman A sequence'te ÇALIŞIYOR |
| `sequence/authenticated/USAGE` | `t` | **`f`** | |
| `fonksiyon/anon/EXECUTE` | `t` | **`t` (BEKLENEN)** | Katman A fonksiyonda NO-OP; kapı bekçi 95'in 14 numaralı assert'i (spec §4.2 iddia grubu 4) + CLAUDE.md üçlü-revoke kuralı |
| `proacl` | `{=X,postgres=X,anon=X,authenticated=X,service_role=X}` | **`{=X/postgres,postgres=X/postgres,service_role=X/postgres}`** | anon/authenticated gitti, `=X` (PUBLIC) kaldı |
| `relacl` | `{postgres=arwdDxtm,anon=arwdDxtm,authenticated=arwdDxtm,service_role=arwdDxtm}` | **`{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}`** | yalnız `postgres` + `service_role` |
| `temizlik dogrulama` | 0 | **0** | rollback nesneleri sildi |

**8/8 satırın tamamı beklentiyi (7×`f` + 1×`t` istisna) BİREBİR tuttu.** **Kilit not:**
`create function` ile doğan nesnede `PUBLIC EXECUTE` VARDIR ve bu BEKLENENDİR — Katman A
fonksiyonlarda fiilen no-op'tur; koruma bekçi 95'in 14 numaralı assert'i (spec §4.2 iddia
grubu 4) + CLAUDE.md'nin üçlü-revoke kuralıdır.

## 5. El dumanları (yerel)

(Task 3 raporu §2 anon prob tablosu + §5 duman tablosu özetlenerek taşındı — özde kayıp
yok; "Yol / ekran" sütunu düşürüldü, P3/P6/P8 gövdeleri kısaltıldı.)

### 5.1 Anon prob'ları (curl)

| # | Prob | Beklenen | Gerçekleşen |
|---|---|---|---|
| P1 | `GET /functions/v1/health` | 200 `{"ok":true,…}` | **200** `{"ok":true,"sha":"dev","ts":"2026-08-27T07:01:58.555Z"}` ✓ |
| P2 | `GET /rest/v1/plans?select=code&limit=3` | 200 + satırlar | **200** `[{"code":"starter"},{"code":"trial"},{"code":"pro"}]` ✓ |
| P3 | `GET /rest/v1/children?select=id&limit=1` | 401/403 + `42501 permission denied for table children` | **401** `{"code":"42501",…,"message":"permission denied for table children"}` ✓ |
| P4 | `POST /rest/v1/rpc/get_invitation_preview` | 200 `[]` | **200** `[]` ✓ |
| P5 | `POST /rest/v1/rpc/role_can` | 200 `true`/`false` | **200** `false` ✓ |
| P6 | `POST /rest/v1/rpc/current_org_ids` | 404 `PGRST202` **ya da** 401/403 `42501` | **401** `{"code":"42501",…,"message":"permission denied for function current_org_ids"}` ✓ |
| P7 | `GET /storage/v1/object/public/org-logos/<yol>` | 200 (gerçek logo) · 400 + `NoSuchKey` (uydurma yol) | **200** · **400** `NoSuchKey` ✓ İKİSİ DE |
| P8 | `POST /storage/v1/object/list/org-logos` (anon policy zinciri — C1 kapısı) | 200 `[]`; `permission denied for function` ÇIKARSA C1 gerçekleşti | **400** `{"error":"Unauthorized","message":"permission denied for function current_teacher_child_ids","code":"AccessDenied"}` — C1 kenar durumu BİREBİR gerçekleşti (bilinçli kabul edilmiş; bekçi 95'in 27 numaralı assert'i kalıcı kaydı) |

### 5.2 Duman turu (17 kalem — spec §4.4)

| # | Kalem | Dokunulan grant | Sonuç |
|---|---|---|---|
| D1 | Mesaj Merkezi canlı akış | `messages` SELECT (dokunulmadı) + `send_message` RPC | ✓ ADAPTE EDİLDİ (araç kısıtı — §6) |
| D2 | Yoklama kaydet + değiştir | `attendance` I/U | ✓ |
| D3 | Günlük rapor kaydet + değiştir | `daily_reports` I/U | ✓ |
| D4 | Duyuru oluştur + sil (soft) | `announcements` I/U | ✓ |
| D5 | Şablon oluştur + sil | `announcement_templates` I/D | ✓ |
| D6 | Etkinlik oluştur/düzenle/sil | `events` I/U/D | ✓ |
| D7 | Sınıf oluştur + düzenle | `classes` I/U | ✓ |
| D8 | Öğretmen ata + kaldır | `class_teachers` I/D | ✓ |
| D9 | Kampüs oluştur/düzenle/pasife al | `locations` I/U | ✓ |
| D10 | Personel↔kampüs ata + kaldır | `user_locations` I/D | ✓ |
| D11 | Profil adı güncelle | `profiles(full_name)` U | ✓ — G40'ın `profiles`'ı tablo-seviyesinden kolona DARALTMASININ tek ürün kanıtı |
| D12 | Okul künyesi + logo | `organizations` 5 kolon U + storage | ✓ |
| D13 | Çocuk fotoğrafı yükleme | storage (dokunulmadı) | ✓ |
| D14 | `/on-kayit` başvuru | EF `service_role` | ✗ BLOKE — **G40 KAYNAKLI DEĞİL** (yerel Turnstile env eksik, §6) |
| D15 | `/dogrula` doğrulama | kimliksiz | ~ KISMİ — **G40 KAYNAKLI DEĞİL** (fresh seed'de kura verisi yok, §6) |
| D15b | `/invite/:token` ön izleme ekranı | anon `get_invitation_preview` EXECUTE | ✓ |
| D16 | Platform paneli 5 ekran | DEFINER RPC | ✓ |
| D17 | Destek oturumu başlat + okul onayı | DEFINER RPC + enjeksiyon | ✓ ADAPTE EDİLDİ (araç kısıtı — §6) |

**Konsol:** G40 kaynaklı `42501` / `permission denied` hatası: **0** (hedef 0 — tutuldu).
**Ekran görüntüleri:** `.playwright-mcp/g40-duman/` (17 dosya, `.gitignore` ile izlenmiyor).

## 6. Kararlar / devir

### (a) Kararlar
- K1 **tam sertleştirme** (kullanıcı) — kısmi/aşamalı revoke seçilmedi.
- K2 **hosted `anaokulu-dev` provası** (kullanıcı, ilk karar) — canlıya doğrudan gidilmeyecekti;
  **2026-08-27'de TERSİNE ÇEVRİLDİ** (kullanıcı kararı, Fix turu 1): Task 5 ATLANDI,
  doğrudan canlıya çıkılacak (gerekçe + risk karşılığı §7).
- `role_can` `anon` istisnası KORUNDU (aksi halde 209 policy `42501` ile çöker).
- **C1 kenar durumu bilinçli KABUL EDİLDİ** (inceleme A-C1): `role_can` istisnası `anon` için
  `storage.objects`'i korumaz — dört `{public}` policy fonksiyonu `anon`'dan alındığı için
  `anon`'un doğrudan storage sorgusu `42501` ile çöker. Bugün böyle bir sorgu yoktur
  (`getPublicUrl` istemci-tarafıdır); kabul kriteri **anon EXECUTE = 2** olarak KALDI,
  kalıcı kayıt bekçi 95'in 27 numaralı assert'i + §4.6 + spec §2.
- `config.toml`'a `auto_expose_new_tables` YAZILMADI.
- `set local role postgres` test kalıbı REDDEDİLDİ (yanlış-yeşil üretir).
- `teknik-mimari.md:5740` (§20) ve `75_g27_medya_acl.sql` baş yorumu tarihsel kayıt olarak
  DEĞİŞTİRİLMEDİ; tarihçesi §4.6'da anlatıldı.
- **`22_consents.sql` #11'in RLS-özne kaybı** (Task 1 inceleme M7) ledger ruling'inin
  bilinçli kabul ettiği bir bedeldir: eski `is_empty` "RLS anon'a boş küme döndürür"
  olgusunu kanıtlıyordu, yeni `throws_ok('42501', null)` yalnız "anon erişemez"i kanıtlıyor;
  `consents`'te org izolasyonu #8/#9/#10 ile ayrıca kanıtlı olduğu için düzeltme
  ÖNERİLMEDİ.
- **Task 1 inceleme I1/M5/M6 + Task 2 inceleme I-1 KAPANDI** (fix commit `8bf3454e`):
  rollback reçetesinin 5. maddesine `grant update on table public.profiles to
  authenticated;` eklendi (geri alma artık `profiles`'ı G40 ÖNCESİ tablo-seviyesi UPDATE
  hâline gerçekten döndürür) · `22_consents.sql:120` `on table` stiline hizalandı ·
  bekçi 95 assert #27 adındaki `§` ASCII'ye çevrildi · `saas-ci.yml:31` yorumu "28" → "31"
  pgTAP dosyası.

### (b) 🔒 Kullanıcı kalemleri — canlı deploy (Task 5 hosted-dev provası ATLANDI, 2026-08-27
kullanıcı kararı — gerekçe §7)
1. `dev`'e push → CI pgTAP yeşil → `dev→main` PR (kullanıcı onayı) → Actions deploy
   (düşük-trafik penceresi tercih edilir).
2. Canlı deploy ÖNCESİ **sahiplik prob'u** koşulur (`supabase_admin` sahipli nesne çıkarsa
   Katman A o nesneler için etkisizdir — §7'de MCP salt-okuma ile bir kez ölçüldü, %100
   `postgres`; deploy hemen öncesinde tekrarlanır).
3. Canlı deploy SONRASI ZORUNLU: duman listesi (§5 kalıbı, spec §4.4) + canlı ACL sayımı:
   anon EXECUTE 74→2, anon INSERT 42→0, authenticated INSERT 56→9, x/t/m 59→0.
4. Geri alma reçetesi hazır beklemede tutulur (migration `20260828260000` başlığındaki
   rollback yorumu — §6(c) "Geri alma").

### (c) Devir
- **M1 (Task 1 inceleme, kozmetik, KAYIT amaçlı)** — migration `:49` yorumu brief metninden
  tek satır sapıyor (`-- aclexplode + NULL-güvenli \`coalesce(acl, acldefault(…))\`
  küme-eşitliği;` yerine `-- aclexplode + NULL-güvenli küme-eşitliği;`); anlam kaybı yok,
  aynı kalıp bekçi 95'in başlık yorumunda tam yazılı. Düzeltme ÖNERİLMİYOR — yalnız kayıt.
- **M3 (Task 1 inceleme, AÇIK)** — tablo assert'lerinde (#5, #8) dar bir PUBLIC kör noktası:
  `grant references|trigger|maintain on <tablo> to public` kalıbı yakalanmadan kalır (bugün
  böyle bir grant yok, S3b `auth_xtm=0`). İstenirse #7'ye REFERENCES/TRIGGER/MAINTAIN
  eklenir — bekçi genişletmesi devir.
- **M4 (Task 1 inceleme, AÇIK)** — `revoke all … from anon, public` fonksiyonlarda
  `supabase_auth_admin`'in `public` fonksiyonlarında EXECUTE'unu kaybettirdi (bugün
  zararsız: trigger ateşlemesi EXECUTE istemez, signup canlı dumanla 200 doğrulandı).
  `supabase/config.toml`'daki `[auth.hook.*]` blokları bir gün açılırsa hook fonksiyonuna
  **açık `grant execute … to supabase_auth_admin`** ZORUNLU olur — bugün bu kural hiçbir
  migration'da yazılı değil, ileride pg-functions auth hook eklenirse hatırlanmalı.
- **Task 2 inceleme M-1 (öneri, AÇIK)** — üç workflow'da `$SUPABASE_CLI` tanımsız kalırsa
  sessiz-yanlış davranış riski (`npx -y $SUPABASE_CLI …` → `npx -y start`, npm'de `start`
  adında paket VAR). Sertleştirme önerisi: `npx -y "${SUPABASE_CLI:?SUPABASE_CLI job-env
  tanimsiz}" …`. Spec dayatmıyor, öneri düzeyinde bırakıldı.
- **YAML geçerliliği:** 3 workflow'un YAML'i yerelde çözümleyici olmadan kanıtlanamadı
  (PyYAML/js-yaml yok, yeni paket yasak); girinti-sütunu grep'i + görsel diff yapıldı,
  nihai kanıt ilk `dev` push'unda Actions'ın kendi parse'ıdır.
- **Geri alma:** migration başındaki rollback yorumu tek transaction'la uygulanabilir — ama
  geri alma **eski maruziyete dönüştür**, bilinçli bir karardır.
- **Task 3'ün G40-dışı bulguları (doğrulama ortamı/veri kısıtları, migration'ın kendisinde
  sapma YOK):**
  1. **D14 BLOKE:** yerel `public-prereg` EF'i `TURNSTILE_SECRET`/`VITE_TURNSTILE_SITE_KEY`
     eksikliğinden `PREREG_MODE` varsayılan `'live'`a düşüp Turnstile adımında (DB'ye
     ulaşmadan) `403 erisim_engellendi` döndürüyor. Düzeltme (`PREREG_MODE=test`) kod/konfig
     değişikliği gerektirdiğinden doğrulama ajanı mandatı dışında bırakıldı.
  2. **D15 kısmi:** taze seed'de `lotteries`/`applications` = 0 satır; yalnız negatif yol
     (geçersiz kod → temiz `404 kod_bulunamadi`, `42501` YOK) doğrulandı.
  3. **D1/D17 araç kısıtı:** Playwright MCP tek tarayıcı profili paylaşıyor — iki kullanıcı
     aynı anda oturum açık tutulamıyor; ikisi de tek-oturum + `curl` köprüsüyle uçtan uca
     doğrulandı, gerçek çapraz-sekme Realtime yayılımı bu turda gözlemlenmedi.
  4. **Ortam ön-koşulu:** ilk `supabase start`'ta `supabase_edge_runtime_anaokulu` stale
     bind-mount ile `Exited` bulundu; `stop`+`start` (veri KORUNARAK) ile düzeltildi.
  5. **Ortam artığı:** önceki oturumlardan kalma iki `npm run dev` süreci (5173/5174)
     bulundu, tur sonunda ikisi de kapatıldı.
- **🔒 Kullanıcı kalemleri:** (b) listesi — push→dev→PR→main onayı → Actions deploy →
  canlı deploy öncesi sahiplik prob'u → canlı deploy sonrası duman + canlı ACL sayımı.
  **Durum (2026-08-27):** push/`dev→main` PR/Actions deploy **yapıldı** (PR #114 → `main`
  `d3b8d923`, saas-deploy #33056986261 SUCCESS) + canlı ACL sayımı **yapıldı** (§7.1);
  kalan yalnız oturumlu duman listesi (kullanıcıda, §7.1).

## 7. Dev provası (hosted `anaokulu-dev`)

Prova ATLANDI (kullanıcı kararı, 2026-08-27). Keşif: `anaokulu-dev` (ypetyxojkqvswephlfil)
BOŞ — public tablo 0, fonksiyon 1, `supabase_migrations` şeması yok, auth.users 0; default
ACL prod'la aynı (anon/authenticated arwdDxtm); prova sıfırdan 166 migration push'u olacaktı.
Gerekçe: kimlik bilgisi taşıma yükü + boş projede prova canlıyı temsil etmiyor. Risk
karşılığı (🔒 canlı deploy sonrası ZORUNLU): spec §4.4 duman listesi canlıda + canlı ACL
sayımı (anon EXECUTE 74→2, anon INSERT 42→0, authenticated INSERT 56→9, x/t/m 59→0;
sahiplik %100 postgres — MCP salt-okuma) + geri alma reçetesi hazır (migration rollback
yorumu).

### 7.1 Canlı deploy sonucu (2026-08-27)

CI/PR/deploy koşuları:

| Aşama | Kimlik | Sonuç |
|---|---|---|
| `dev` push (`46319163`) | CI #33055417255 | ✓ 18m54s (pinli CLI, pgTAP ✓) |
| PR #114 | CI #33055482386 | ✓ 18m0s |
| PR #114 merge (merge commit) → `main` = `d3b8d923` | saas-deploy #33056986261 | ✓ 6m35s (npm build · Supabase migrations + functions · Netlify) |

Canlı ACL sayımı (MCP salt-okuma, `xynjhmbloskdjfkeefjc`, migrations 166, uç `20260828260000`):

| Ölçüm | Önce | Sonra (canlı) |
|---|---|---|
| `anon` EXECUTE | 74/154 | **2/183** (`get_invitation_preview`, `role_can`) |
| `PUBLIC` EXECUTE | — | **0** |
| `anon` SELECT tablo | — | **1** (`plans`) |
| `anon` INSERT | 42/66 | **0/70** |
| `authenticated` INSERT | 56/66 | **9/70** (`announcement_templates`, `announcements`, `attendance`, `class_teachers`, `classes`, `daily_reports`, `events`, `locations`, `user_locations`) |
| `authenticated` x/t/m (TRIGGER/REFERENCES/MAINTAIN) | 59 | **0/70** |
| sequence anon/auth | — | **0** |
| `pg_default_acl` (public, postgres) anon+auth | — | **0** |
| sahiplik | %100 postgres | **%100 postgres (0/0)** |
| policy fonksiyonları `authenticated` EXECUTE | — | **11/11** |

12/12 hedefin tamamı tutuldu — §4 tablosundaki "Dev prova (§7)" ATLANDI satırları canlı
ölçümle dolduruldu, sapma yok.

Canlı anon HTTP prob'ları:

| Prob | Gerçekleşen |
|---|---|
| `GET /functions/v1/health` | 200 `{"ok":true,"sha":"d3b8d923…"}` |
| `GET /rest/v1/plans` | 200 (4 satır) |
| `GET /rest/v1/children` | 401 `42501 permission denied for table children` |
| `POST /rest/v1/rpc/get_invitation_preview` (sahte token) | 200 `[]` |
| `POST /rest/v1/rpc/admin_list_organizations` | 401 `42501 permission denied for function` |
| `POST /rest/v1/rpc/save_daily_reports` | 401 `42501` |
| `POST /storage/v1/object/list/org-logos` | 400 `permission denied for function current_teacher_child_ids` (C1 kenar durumu, bilinçli — §6(a)) |
| `GET` public URL, yok-dosya | 400 |

Site durumu: `https://ilkadimportal.netlify.app/` 200 (0.8s) · `/login` 200 · başlık
"İLK ADIM PORTAL — Okul Yönetim Sistemi".

🔒 Oturumlu duman listesi (spec §4.4 D-listesi) kullanıcıda: yoklama kaydet · günlük rapor
kaydet · duyuru + şablon · etkinlik · sınıf + öğretmen ata · lokasyon + kampüs · profil adı +
okul künyesi (logo) · Mesaj Merkezi canlı akış · fotoğraf yükleme · `/on-kayit` · `/dogrula` ·
platform paneli 5 ekran · destek oturumu.

---

## Kapanış durumu

🚀 **CANLIDA 2026-08-27** — PR #114 → `main` `d3b8d923`, saas-deploy #33056986261 SUCCESS;
canlı ACL hedefle birebir (§7.1). Task 5 hosted-dev provası ATLANDI (kullanıcı kararı,
2026-08-27, §7) — doğrudan canlıya çıkıldı.
🔒 Kalan: oturumlu duman listesi (§7.1, kullanıcıda).
