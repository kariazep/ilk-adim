# 38 — Destek Oturumu / Impersonation (G38) Kapanış Raporu

**Tarih:** 2026-08-28 (kod dondu HEAD `b22e37a3`)
**Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev kendi commit'i, push YOK).
**Spec:** `docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md`
(Alt Proje 4/4, AP4-1 = G38; AP4-2 = G39 "Denetim görüntüleyici + kullanım kartı" sırada).
**Plan:** `docs/plans/38-destek-oturumu.md` (Task 1-11).

---

## 1. Kapsam özeti

G37'nin (destek YAZIŞMASI, ticket) bıraktığı ayrı yetenek — platform adminin okul
ekranını **onun gözünden görmesi** (impersonation) — `teknik-mimari.md` §5.4'te
2026-08-02'den beri "tasarımı bugünden bağlayıcı" olarak bekliyordu; G38 bu tasarımı
gerçekledi. Kullanıcı kararları (K1-K11, spec §2):

- **K1 Kapsam:** Üçü birden — destek oturumu + denetim görüntüleyici + kullanım kartı
  (iki ayrı plana bölündü: AP4-1=G38 bu rapor, AP4-2=G39 sırada).
- **K2 Yazma modu:** Varsayılan **salt-okuma**; yazma yalnız **okul onayıyla** (oturum
  başına, ≤ 2 saat).
- **K3 Onay kanalı:** Uygulama-içi onay kartı (`/settings/support`) + zil sayacı;
  e-posta YOK.
- **K4 Analitik:** Temel kullanım kartı (G39'a devreder).
- **K5 Denetim ekranı:** Platform-geneli liste `/admin/audit` (G39'a devreder).
- **K6 Denetim kapsamı:** Genişletilmiş kapalı izin listesi + destek-oturumu
  korelasyon dalı (G39'a devreder; G38 yalnız korelasyonun DAYANDIĞI `support.*`
  audit satırlarını üretir).
- **K7 Okul kontrolü:** Okul aktif oturumu **görür + bitirebilir** (owner/admin); yazma
  onayı aynı kartta.
- **K8 Oturum rolü:** DB düzeyinde etkin rol **`owner`**; arayüz kimliği **"Platform
  Desteği"** (rol rozeti yerine accent pili).
- **K9 Salt-okuma zorlama:** Fonksiyon enjeksiyonu + statement-trigger bekçisi.
- **K10 Transport:** Oturum RPC'leri doğrudan `supabase.rpc`; 20 oturum/gün limiti
  `support_sessions`in kendi sayımıyla DB'de.
- **K11 EF farkındalığı:** `_shared/rol.ts` ortak `resolveRole` yardımcısı; 11 EF
  refactor; okuma aksiyonları oturumda esner, salt-okumada allow-list dışı her aksiyon
  `salt_okuma`.

Ayrıntı: spec §3-§6 + §8.1 + §9; plan `docs/plans/38-destek-oturumu.md` Task 1-11.

---

## 2. Teslim

**5 migration** (repo kökü, damga sırası `20260828170000` — G37'nin son damgası —
SONRASI):

| Migration | İçerik |
|---|---|
| `20260828180000_g38_destek_oturumu_sema.sql` | `support_sessions` şeması, 3 CHECK, 3 indeks, RLS + `mfa_aal2_kapisi` |
| `20260828190000_g38_enjeksiyon.sql` | `current_org_ids`/`current_role` enjeksiyonu (CREATE OR REPLACE) + `get_my_support_session`/`ef_rol_baglami` (YENİ) |
| `20260828200000_g38_yazma_bekci.sql` | `destek_yazma_bekci()` trigger + DO döngüsü (66 tablo) + `destek_yazma_engelli()` + 3 storage RESTRICTIVE + `organizations` kolon kilidi |
| `20260828210000_g38_oturum_rpc.sql` | 5 oturum RPC'si (YENİ) + 8 mevcut fonksiyon genişlemesi (CREATE OR REPLACE) + `expire-support-sessions` cron (`*/5 dakika`) |
| `20260828220000_g38_org_tek_oturum.sql` | **Final düzeltme** — org-başına tek aktif oturum (partial UNIQUE index) |

**Fonksiyon envanteri (repoda `grep`le doğrulandı):** **7 yeni RPC**
(`get_my_support_session`, `ef_rol_baglami`, `admin_start_support_session`,
`end_support_session`, `decide_support_write`, `admin_end_all_support_sessions`,
`expire_support_sessions` — sonuncusu yalnız `service_role`) + **8 CREATE OR REPLACE**
(mevcut fonksiyon genişlemesi: `admin_set_org_status`, `open_support_ticket`,
`reply_support_ticket`, `close_support_ticket`, `mark_support_ticket_read`,
`get_pending_counts`, `purge_audit_log`, `get_retention_summary`) + **2 enjeksiyon
fonksiyonu** (`current_org_ids`, `current_role` — gövde genişletildi, ACL/policy metni
DEĞİŞMEDİ). Trigger/storage bekçisi ayrıca **2 yeni fonksiyon**
(`destek_yazma_bekci`, `destek_yazma_engelli`).

**Frontend — 7 yeni dosya:**
`apps/web/src/features/support-session/{api.ts, messages.ts, use-destek-oturumu.ts,
components/{oturum-baslat-dialog.tsx, platform-destek-karti.tsx}}` ·
`apps/web/src/components/layout/destek-oturumu-seridi.tsx` ·
`apps/web/src/hooks/use-platform-admin-self.ts`.

**Frontend — 18 değişen dosya:** `components/layout/{admin-shell,app-shell,messages,
notification-bell,sidebar,topbar}.tsx` · `components/ui/page-header.tsx` ·
`features/mfa/api.ts` · `features/notifications/api.ts` ·
`features/privacy/audit-etiketleri.ts` · `features/support/zaman.ts` ·
`hooks/{use-locations,use-organization}.tsx` · `lib/query.ts` · `providers.tsx` ·
`routes/admin/organizations/detail.tsx` · `routes/guards.tsx` ·
`routes/settings/support.tsx`.

**`packages/shared`:** 1 değişen dosya (`audit-actions.ts`, +2 anahtar).

**`supabase/functions`:** 3 yeni `_shared` modülü (`hata-kodlari.ts`, `rol-mantik.ts`,
`rol.ts`) + 20 değişen dosya (`_shared/roller.ts` + 19 EF `index.ts`). 19 EF'in **11'i**
`_shared/rol.ts`'in `resolveRole` refactörünü taşır (`deno check` kapsamı, aşağıya
bakınız — `manage-attendance-alerts`, `manage-bulletin-photos`,
`manage-child-documents`, `manage-driver-documents`, `manage-guardian-documents`,
`manage-media`, `manage-mfa`, `manage-payment-receipts`, `manage-support`,
`ai-assistant`, `lottery-report`); kalan 8'i (`accept-invite`, `create-organization`,
`manage-child`, `manage-fees`, `manage-lottery`, `manage-staff`, `platform-admin`,
`public-prereg`) yalnız `ERROR_STATUS` haritası/`known` dizisi genişlemesini taşır
(`salt_okuma`/`destek_oturumu_yasak` → 403 yayılımı).

**pgTAP:** `supabase/tests/database/90_g38_destek_oturumu.sql` (YENİ) + 2 değişen dosya
(`74_g26_erisim_logu.sql` — purge muafiyeti, `80_g30_bildirim_sayaclari.sql` —
`destek_yazma_onayi`).

**apps/web/tests:** 8 yeni + 9 değişen dosya (guard'lar, `use-organization`, şerit, iki
diyalog, okul kartı, `destek-kesme-bekci` bekçisi, `admin-shell`, `rol-mantik`).

**Toplam (git ölçümü, `3a299d4d..b22e37a3`):** 24 yeni + 50 değişen = 74 dosya, +7020/-353
satır.

**Commit listesi** (`git log --oneline 3a299d4d..b22e37a3`, 15 commit — plan/spec açılış
commit'leri bu aralığın DIŞINDadır):

| Görev | Commit | Konu |
|---|---|---|
| 1 | `4b6ba16b` | `feat(destek-oturumu): support_sessions semasi ve audit katalogu (G38 Task 1)` |
| 2 | `86098193` | `feat(destek-oturumu): okuma enjeksiyonu, get_my_support_session ve ef_rol_baglami (G38 Task 2)` |
| 2 fix 1 | `28c1e0b0` | `fix(destek-oturumu): fikstur lokasyon sirasi organization_members'tan once (G38 Task 2 fix 1)` |
| 3 | `53b54028` | `feat(destek-oturumu): yazma bekcisi trigger, storage RESTRICTIVE ve organizations kolon kilidi (G38 Task 3)` |
| 4 | `9cd695de` | `feat(destek-oturumu): oturum RPC leri, cron ve mevcut fonksiyon genislemeleri (G38 Task 4)` |
| 5 | `b6b77edd` | `feat(destek-oturumu): EF rol baglami yardimcisi ve 8 EF'te salt-okuma kesmesi (G38 Task 5)` |
| 6 | `a469a598` | `feat(destek-oturumu): ai-assistant/manage-mfa/lottery-report kesmeleri ve hata kodu yayilimi (G38 Task 6)` |
| 6 fix 1 | `d6d272f5` | `fix(destek-oturumu): manage-mfa admin-reset aal2 kapisini geri al + rapor bundle olcumu duzeltmesi (G38 Task 6 fix 1)` |
| 7 | `1477c99a` | `feat(destek-oturumu): sanal uyelik, tek sahip oturum hook'u, guard muafiyeti ve MutationCache toast'i (G38 Task 7)` |
| 8 | `d23a49cf` | `feat(destek-oturumu): kalici kirmizi serit, iki kabuk mount'u, sidebar kimlik pili ve zil yazma-onayi satiri (G38 Task 8)` |
| 8 fix 1 | `636dfc34` | `fix(destek-oturumu): kapanis yan etkilerinin sahibi use-organization + RequireOrg admin donusu, layout testinde supabase agi (G38 Task 8 fix 1)` |
| 9 | `e4bb8d54` | `feat(destek-oturumu): panel oturum baslatma diyalogu ve okul detayi dugme kurali (G38 Task 9)` |
| 10 | `9b1d41be` | `feat(destek-oturumu): okul seffaflik karti ve yeni talep dugmesi kilidi (G38 Task 10)` |
| 10 fix 1 | `450494c2` | `fix(destek-oturumu): admin gorunumunde sonlandirma sonrasi self sorgusunu tazele (G38 Task 10 fix 1)` |
| final fix | `b22e37a3` | `fix(destek-oturumu): sonsuz yonlendirme dongusu, org-basina tek oturum, ai-assistant abonelik muafiyeti, MFA aal2 negatif testi (G38 final fix)` |

Bu kapanış raporu + `teknik-mimari.md`/spec revizyonu Task 11B'nin KENDİ commit'idir (bu
aralığın dışında — bir sonraki commit).

---

## 3. Test sayıları (nihai — final düzeltme dalgası sonrası)

Sıra: repo kökünde `npx supabase db reset` → `npx supabase test db`; ardından
`apps/web` içinde `npm run test -- --run` → `npm run lint` → `npm run build` →
`npm run check:bundle`.

| Ölçüm | Komut | Sonuç |
|---|---|---|
| pgTAP dosya | `ls supabase/tests/database/*.sql \| wc -l` | **88** (`database/` dizini) |
| pgTAP koşu | `npx supabase test db` | `Files=89, Tests=4108` (88 + `supabase/tests/veli_portali.sql` = 89) · **Result: PASS** |
| `90_g38_destek_oturumu.sql` plan | `select plan(N)` | **154** (final düzeltme dalgası Bölüm E ile 147→154) |
| `74_g26_erisim_logu.sql` plan | `select plan(N)` | **121** (purge muafiyeti genişlemesiyle 115→121) |
| `80_g30_bildirim_sayaclari.sql` plan | `select plan(N)` | **26** (sabit, `destek_yazma_onayi` genişlemesiyle) |
| vitest | `npm run test -- --run` | **239 dosya / 4253 test — TÜMÜ GEÇTİ, 0 skip** |
| lint | `npm run lint` | Temiz — 0 hata (`apps/web` + `packages/shared`) |
| build | `npm run build` | Başarılı; iki kabuğun şerit/dialog/kart bileşenleri LAZY chunk'ta, entry'de DEĞİL |
| bundle | `npm run check:bundle` | **230.92 KB / 260.00 KB → BAŞARILI** (boşluk 29.08 KB) |

**G37'den (`docs/audit/37-destek-modulu.md`) devir:** pgTAP dosya 88→88 (database/) /
pg_prove kapsamı 88→89 (`veli_portali.sql` her zaman vardı, G37 raporu bunu ayrıca
saymamıştı — sapma değil, kapsam netleştirmesi), iddia 3948→4108 (+160); vitest dosya
231→239 (+8), test 4099→4253 (+154); bundle **228.77 → 230.92 KB (+2.15 KB)** — Task 7'nin
`use-organization`/`use-platform-admin-self`/`providers`/`lib/query`/`guards`
dokunuşlarının eager payı.

`66`/`68` kör-taramaları yeni tabloyu (`support_sessions`) ve yeni trigger'ı
DEĞİŞTİRİLMEDEN kapsıyor, ikisi de yeşil.

---

## 4. EF dumanı (yerel yığın, GERÇEK JWT) — 11A §4 aynen + final fix'in `deno check` kanıtı

Ortam: repo `dev`, `npx supabase db reset` → `npx supabase functions serve` (21
fonksiyon) → password-grant JWT'ler (`docs/audit/37-destek-modulu.md` §4 tarifi
AYNEN). **Ön hazırlık:** seed'de tek okul olduğundan org'suz bir platform admin
(`padmin-duman@ornek.local`, bayrak YALNIZ onda) + ikinci bir okul (`Duman Anaokulu`,
owner `demo-mudur`) psql ile elle kuruldu; `demo-mudur` bayrak ALMADI (org-agnostik
bekçi kısıtı yüzünden — §6 madde (c)1). EF matrisi (madde 2) seed org üzerinde koşuldu
(gerçek fikstürler için).

### Madde 1 — Oturum yaşam döngüsü (hedef ikinci okul, padmin JWT, PostgREST)

| # | Prob | Beklenen | Gerçekleşen |
|---|---|---|---|
| 1.1 | `admin_start_support_session` (write=true) | 200 `{id,expires_at}` | **200** ✓ |
| 1.2 | aynısı 2. kez | 400 `cakisma` | **400** `cakisma` ✓ |
| 1.3 | `get_my_support_session` | `salt_okuma:true`, `write_decision:null` | **200** ✓ |
| 1.4 | `GET /children?organization_id=eq.<hedef>` | 200 satırlar | **200** 1 satır ✓ **enjeksiyon** |
| 1.4b | `GET /children?organization_id=eq.<seed>` (kontrol) | — | **200 `[]`** ✓ **enjeksiyon HEDEF ORG'A KAPALI** |
| 1.5 | `upsert_child_with_guardians` | 400 `salt_okuma` | **400** ✓ |
| 1.5b/c | doğrudan `POST`/`PATCH /rest/v1/children` | — | **400** `salt_okuma` ✓ |
| 1.6 | `PATCH /organizations {status:"suspended"}` | 403 (42501) | **403** `permission denied for table organizations` ✓ **kolon kilidi** |
| 1.6b | aynısı kimliksiz | 401 | **401** ✓ (bulgu değil — kimliksiz istekte JWT yok) |
| 1.7 | owner `get_pending_counts` | `destek_yazma_onayi: 1` | **200**, 9 anahtar ✓ |
| 1.8 | owner `decide_support_write(approve)` | 200 | **204** (void RPC) ✓ |
| 1.9 | padmin `get_my_support_session` | `salt_okuma:false` | **200** ✓ |
| 1.10 | padmin yazma RPC | 200 | **200** ✓ |
| 1.11 | padmin `admin_change_plan` | 400 `destek_oturumu_yasak` | **400** ✓ (bekçiden, RPC gövdesinde açık kapı yok) |
| 1.12 | padmin `admin_set_org_status` | 400 `destek_oturumu_yasak` | **400** ✓ |
| 1.13 | padmin `open_support_ticket` (okul dalı) | 400 `destek_oturumu_yasak` | **400** ✓ |
| 1.14 | padmin `admin_reply_support_ticket` | 200 | **200** ✓ |
| 1.15 | owner `end_support_session` | 200 | **204** ✓ |
| 1.16 | padmin `get_my_support_session` | null | **200 `null`** ✓ |

**Audit (`select action, diff, ip from audit_log where action like 'support.%'`):** 3
satır — `support.session_started` (`ip` dolu) · `support.write_approved` (diff `{}`) ·
`support.session_ended` (`ended_by:"school"`); dördüncü katalog girdisi
`support.write_rejected` `write_approved` ile karşılıklı dışlayandır, tek akışta 3 satır
DOĞRU sonuçtur.

### Madde 2 — EF matrisi (seed org, salt-okuma oturumu)

`manage-child-documents`/`manage-media`/`manage-guardian-documents`/`manage-driver-
documents`/`manage-payment-receipts`/`manage-bulletin-photos` `sign-view` **200** /
`request-upload` **403** `salt_okuma` · `manage-attendance-alerts` `sign-letter-url`
**200** (allow-list) / `generate-letter` **403** `salt_okuma` · `manage-support`
`request-upload` (okul dalı) **403** `destek_oturumu_yasak` · `manage-mfa`
`admin-reset` **403** `destek_oturumu_yasak` · `ai-assistant` `chat` **403**
`salt_okuma` (`development-report` enjekte rol `owner` olduğundan kesme satırına
ULAŞILMADAN 401 verir — kodun kendi yorumunun öngördüğü davranış, kusur değil) ·
`lottery-report` **403** `salt_okuma` · `manage-child` (RPC yolu) **403** `salt_okuma`
(500 DEĞİL — `ERROR_STATUS` yayılımı çalışıyor) · `manage-fees` `record-payment`
**403**. **Abonelik kapısı muafiyeti KESİN kanıtlandı:** süresi dolmuş (`past_due`)
okulda salt-okuma `sign-view` **200**; yazma modunda `request-upload` **200** (`abonelik_
yok` DEĞİL); aynı anda `manage-support` `request-upload` yine **403**
`destek_oturumu_yasak` (kara liste yazma modunda da keser).

### Madde 3 — Expire + kill-switch

`expire_support_sessions()` (süresi geçmiş oturumla) → **1**, audit `ended_by:expired`
· `admin_end_all_support_sessions` → **1**, audit `ended_by:incident` · her ikisinde de
sonrasında `get_my_support_session` → **null**.

### Final fix'in `deno check` kanıtı (11A'da eksikti — final review I3, KAPANDI)

`npx --yes deno@latest check supabase/functions/_shared/rol.ts
supabase/functions/*/index.ts` ÇALIŞTI (repo bağımlılığı eklenmedi, npm/deno cache'e
indi). **11 dokunulmuş EF + `_shared/rol.ts` TEMİZ.** Tek hata: `lottery-report/
index.ts:640` (`createClient` dönüşünün `serviceClient` parametresine geçirilmesi —
`SupabaseClient<any,"public",...>` ↔ `SupabaseClient<unknown,{PostgrestVersion:string},
...>` tip uyuşmazlığı), G38 Task 6'dan (commit `a469a598`, 2026-08-11 kökenli) kalma,
bu final fix dalgasında DOKUNULMADI — ayrı bir hijyen kartı gerektirir (§6f).

**Temizlik:** bayrak indirildi, oturum/talep/çocuk/abonelik/üyelik fikstürleri silindi;
kapanışta `npx supabase db reset` koşuldu, DB pristine. EF + dev sunucuları durduruldu.

---

## 5. İki-tema canlı tur (Playwright MCP, `npm run dev`) — 11A §5 aynen

Ortam: `npm run dev` (`localhost:5173`) + `npx supabase functions serve`,
`padmin-duman@ornek.local` girişi, 375/1024/1440 kırılımları, açık+koyu tema.

| # | Adım | Sonuç |
|---|---|---|
| 1 | `padmin-duman` girişi | `/admin`'e indi (üyeliksiz platform admin, Task 8 ruling doğrulandı) |
| 2 | `/admin/organizations/<hedef>` | "Destek oturumu" düğmesi görünür |
| 3 | Diyalog | Başlık "…için destek oturumu başlat" · gerekçe (0/200 sayaç) · "Düzenleme izni isteyeceğim" · 3 bilgi satırı · gerekçe girilene dek "Oturumu başlat" disabled |
| 4 | Oturum başlat | `anaokulu.destek-oturumu` işareti yazıldı; `/admin`'de kalındı (Bulgu 8 — bkz. §6c, güvenlik etkisi yok, "Okula git" kaçışı çalışıyor) |
| 5 | AdminShell şeridi | "Destek oturumu · Okul: … · Düzenleme onayı bekleniyor · Bitiş SS:DD (kalan dk)" + Okula git / Oturumu kapat |
| 6 | "Okula git" → okul kabuğu | Aynı metinle kırmızı şerit AppShell'de; sidebar "Platform Desteği" pili |
| 7 | `/children` | Liste görünür — enjeksiyon UI'da çalışıyor |
| 8 | Yazma denemesi | 403; iki toast (ekranın kendi hatası + G38'in "salt-okuma" + "Panelden kapat") — spec'te KABUL edilmiş çift-toast |
| 9 | "Panele dön" | Uzat/Paket Değiştir/Özellikler/Askıya Al 4'ü de disabled; "Önce açık destek oturumunu kapat" (sözlükle birebir) |
| 10 | `demo-mudur` → `/settings/support` | "Platform desteği okulunuzu görüntülüyor" kartı, rozet, gerekçe, gizlilik notu, izin/ret/sonlandır düğmeleri |
| 11 | Zil | "Platform desteği düzenleme izni istiyor · 1" |
| 12 | "Düzenleme izni ver" → ConfirmDialog | Onaylandı, DB `write_decision='approved'` |
| 13 | Okul kartı (onay sonrası) | Rozet "Düzenleme açık"; izin ver/reddet kayboldu |
| 14 | "Oturumu sonlandır" → ConfirmDialog | Onaylandı |
| 15 | padmin şeridi (onay sonrası) | "Düzenleme açık" — salt-okuma alt satırı kalktı |
| 16 | Okul oturumu sonlandırdı | padmin şeridi kayboldu, `/admin`'e indi (ledger düzeltmesi doğrulandı) |
| 17 | F5 → `/children` | `/admin`'e yönlendi — brief'in bayat `/no-organization` beklentisi DÜZELTİLDİ |
| 18 | Okul kartı (oturumsuz) | Hiç çizilmiyor |

**Ekran görüntüleri:** `.playwright-mcp/g38-duman/` (42 dosya) — diyalog · okul kabuğu
şeridi · panel detay kilitli düğmeler · okul destek kartı ÜÇ kırılımda (375/1024/1440)
VE iki temada; geçiş/durum ekranları 1440 açık+koyu. **G38-kaynaklı konsol hatası: 0**
(turda görülen 2 adet 401 çıkış-yarışı artefaktı, temiz girişte tekrarlamıyor — 11A
Bulgu 12).

---

## 6. Kararlar / devir

### (a) Ledger'daki TÜM `Ruling:` satırları (sırayla, bedelleriyle)

1. **Ön-uçuş — dal:** worktree/feature dalı AÇILMADI, doğrudan `dev` (CLAUDE.md dal
   politikası, kullanıcı kararı 2026-08-20) — bedel: yok.
2. **Ön-uçuş — model:** implementer Sonnet, task/re-review Opus, final review Opus
   (CLAUDE.md orkestrasyon protokolü) — bedel: ucuz görevlerde fazla token.
3. **Ön-uçuş — kurye:** Fable Sonnet'e brief'i DEĞİŞTİRMEDEN taşır, plan/inceleme
   kararları Fable'da — protokol, bedel yok.
4. **Task 1 minor #1:** etiket düzeltmesi Task 2'nin AYNI pgTAP dosyasında yapılır
   (plan sayısı değişmez) — bedel: yok.
5. **Task 6 kapsam eki:** `apps/web/tests/functions/destek-kesme-bekci.test.ts`
   (11 EF index.ts'ini `?raw` okuyup kesme çağrı sayısını sabit tabloyla eşitleyen
   statik bekçi) — gerekçe: 22 kesme noktası + 2 kara-liste dalı invariantı yalnız
   manuel dumanla korunuyordu; bedel: bir test dosyası.
6. **Task 7 (gate iii reaktif değil):** Task 9'da dialog başarı yolunda
   `supportSessionKeys.self(userId)`e EK olarak `['user', userId, 'memberships']` de
   invalidate edilir — bedel: bir ek üyelik isteği oturum başlangıcında.
7. **Task 8 (spec §6.1'den sapma, final review I1'in bulduğu boşluğun kökü):**
   kapanış yan etkilerinin (localStorage temizliği + invalidate'ler) SAHİBİ
   `use-organization` olur; `RequireOrg` üyelik boşken `usePlatformAdminSelf(userId)`e
   bakar (pending→loading, true→`/admin`, aksi→`/no-organization`) — bedel: org'suz
   kullanıcıda +1 `profiles` isteği; oturum sonrası iniş `/admin/organizations/:id`
   yerine `/admin` (kabul).
8. **Task 11 ikiye bölünür** (G37 emsali) — 11A doğrulama (Opus) + final bütün-dal
   incelemesiyle PARALEL; 11B doküman (Sonnet, bu rapor) en sonda — bedel: yok.
9. **Final review I2 (spec boşluğu):** org-başına da TEK aktif oturum — yeni
   migration `20260828220000` (partial UNIQUE) — bedel: iki operatör aynı okula aynı
   anda giremez (kabul).
10. **Final review I3:** fix dalgası `npx --yes deno check` dener; çalışmazsa 11A'nın
    EF duman matrisi kapı olur — ÇALIŞTI, 11 EF + `_shared/rol.ts` temiz kanıtlandı.
11. **Final review M3:** `ai-assistant` Kapı 2'ye `abonelikKapisiAtlanirMi(baglam)`
    uygulanır (spec §5 gereği) — fix dalgasına dahil edildi.
12. **11A bulgusu → I5:** dialog başarı yolunda `invalidateQueries(self)` yerine
    `await queryClient.refetchQueries(...)` → memberships invalidate → `navigate('/')`
    — bedel: başlatmada ~1 RPC süresi bekleme.

### (b) Deferred minor'lar — görev görev (KAPANDI olanlar işaretli)

- **Task 1:** `reason` CHECK ham uzunluğu sınırlamıyor (btrim) · authenticated
  UPDATE/DELETE privilege assert'i yok · admin rolü pozitif SELECT assert'i yok ·
  katalog dosyalarında tek boş satır (kozmetik) · ⚠ service_role SELECT'inin
  varsayılan ayrıcalığa dayanması — Task 4'ün `expire` testiyle KANITLANDI.
- **Task 2:** `current_org_ids`/`current_role` ACL'ini pinleyen assert yok · assert
  49/50 `bool_and` satır sayısını doğrulamıyor · `ef_rol_baglami` aal2 kapısının
  negatif testi yok — **KAPANDI** (final fix I4, Bölüm E 153-154) · `union` dedup
  notu · `org_default_location` trigger'ı + elle farklı adlı lokasyon ekleyen başka
  pgTAP dosyalarının aynı tuzağı taşıyabilmesi (taranmadı, kapsam dışı).
- **Task 3:** RED kanıtı 63-87'yi kapsamıyor (60'ta sert hata) · süresi
  dolmuş/bitmiş oturumda "yazma serbest" negatifi yok · storage oturumsuz-nötrlük
  `lives_ok` yok · DELETE/TRUNCATE davranışsal test yok · bölüm C fikstürünün D'ye
  sızması — Task 4 dispatch notunda ELE ALINDI · deploy'da 66 tabloda ACCESS
  EXCLUSIVE kilidi — **bu raporda + teknik-mimari §5.4'te "düşük trafik penceresi"
  notu olarak İŞLENDİ** · assert 58 sayı sigortasız.
  **Bilinçli sadeleştirme (kapatılmayan, devir):** bekçi org-agnostiktir — §6c
  madde 1.
- **Task 4:** RED kanıtı 96-147 gözlenmedi (95'te sert hata) · assert 108 "cron
  yarışı" iddiası tek bağlantıda ölçülmüyor · `decide` `gecersiz_durum` 3 dalından
  2'si + `p_approve null` testsiz · `end` school dalı `not is_platform_admin`
  bileşeni testsiz (padmin2×S1) · `get_retention_summary` yorumları taban kadar
  ayrıntılı değil.
- **Task 5:** kesme noktalarını donduran bekçi testi yok — **KAPANDI** (Task 6
  ruling, `destek-kesme-bekci.test.ts`) · kesme sırası EF'ler arası tutarsız (403 vs
  401/409; güvenlik değil) · `manage-payment-receipts` yorum satır referansı bayat ·
  import type yerleşimi tutarsız · `deno check` kanıtı yok — **KAPANDI** (final fix
  I3).
- **Task 6:** `mfa/api.ts:80` bayat "dolaylı aal2" yorumu — **KAPANDI** (final fix
  M2) · bekçi yalnız sayı korur, yerleşimi değil · `'salt_okuma'` `known` dizilerinde
  bekçisiz · platform-admin yazma yolu + `ai-assistant` 2 kesme çalışma zamanında
  kanıtsız — **KAPANDI** (11A dumanı, §4) · `ai-assistant` Kapı 2
  `abonelikKapisiAtlanirMi` kullanmıyor — **KAPANDI** (final fix M3).
- **Task 7:** gate (iii) `getQueryData`/localStorage render-anı okunur, reaktif
  değil — yorum abartılı (plan-mandated, spec §6.1 "kabul edilen boşluk") · Step 19b
  grep'i dar (geniş tarama da temiz) · gerçek üye + sanal üyelik aynı
  `organizationId` ile çift satır (switcher UI yok) · oturum sorgusu `isError`
  `status`'a girmiyor — Task 8'in şerit hata durumuyla ELE ALINDI · `refetchInterval`/
  `refetch`/toast `onClick` testsiz; `fetchOkulSupportSessions` `?? []` yok —
  **KAPANDI** (final fix M4) · rapor ham çıktı içermiyor.
- **Task 8:** `active_location:` anahtar kopyası (export edilmeli) · AdminShell
  yorumu şeridin `useOrganization` çağırdığını yanlış anlatıyor · çıkış kancası iki
  yerde tekrar · interval oturum yokken de dönüyor · `['platform-admin']` invalidate
  oturum sorgusunu da çeker (+1 RPC) · `bitis` geçmesi fake-timer'sız · TrialBanner
  sırası testsiz · kalan dk `role="status"` içinde (a11y gürültü) · bundle +0.18
  sebebi doğrulanmadı · jsdom navigation uyarıları (mevcut, ilgisiz) ·
  `['user', userId ?? 'yok', 'memberships']` ↔ `membershipKeys.all(userId ??
  'anonim')` yedek dize uyuşmazlığı — **KAPANDI** (final fix M1) · 37 test
  dosyasının `use-locations` mock fabrikası `activeLocationStorageKey`'i içermiyor
  (latent, §6f) · üyeliksiz admin okul kabuğundan kapatınca `/admin`'e iner
  (ruling'in bilinen sonucu — kabul).
- **Task 9:** `detail.tsx` "ek ağ isteği doğmaz" yorumu yanlış (`refetchInterval`
  gözlemci başına) · `userId ?? ''` sessiz fallback (§6f "üçüncü sentinel") ·
  `localStorage.setItem` korumasız — **KAPANDI** (final fix M8) · pending'de dialog
  iptal edilebiliyor (onSuccess yine navigate eder) · hata kapsamı 3/5
  (`bulunamadi`/`gecersiz_girdi` testsiz) · a11y: `panel.onceKapat` span
  `aria-describedby` yok; sayaç `aria-live` yok · flex-wrap testi sınıf ölçer ·
  `detail.tsx:569` "literal" yorumu yanıltıcı · `detail.tsx` 507→573 satır — eylemler
  alt bileşene çıkarılmalı (§6f).
- **Task 10:** `container.children` length iddiası Toaster yapısına bağlı · `/@/`
  kimlik kanıtı zayıf · hata dalı `aria-live` yok · "Yeni talep" disabled + metin
  aria bağı yok · `data[0]` sıralamasız — **org-uidx ile GÜÇLENDİ** (final fix I2,
  DB artık org-başına tek aktif oturumu garanti ediyor) · `onOpenChange` gereksiz
  dal · paylaşılan mutation loading · `settings-support` kapsam boşlukları.
- **Final review (kapanmayan minor'lar):** M5 `admin_id` RLS'te okunabilir (uuid,
  PII değil) · M6 `support_sessions` saklama politikası yok · M7 spec "ek maliyet
  sıfır" UNION için yanlış — **KAPANDI** (bu görev, spec §3.2 revizyonu).

### (c) Park edilen final kalıntıları (final re-review, ikinci fix dalgası AÇILMADI)

1. **Bekçi org-agnostiktir (kabul edilen kısıt).** `destek_yazma_bekci()` yalnız
   `auth.uid()`'e bakar; statement-level trigger yazılan satırı GÖREMEZ. Sonuç:
   aktif oturum süresince platform adminin GERÇEK üyesi olduğu KENDİ okulundaki
   yazmaları da kesilir; yazma modunda bile `create_organization_with_setup` ve
   `accept_invitation` `destek_oturumu_yasak` verir. Davranış pgTAP'ta assert'le
   DONDURULMUŞTUR — kural daraltılırsa test kırmızı döner ve karar yeniden açılır.
   Ürün kararı gerekirse **AP5'e devredilir**.
2. **`await refetchQueries` hata verirse** sessizce `/admin`'e düşülür ("Okula git"
   kaçışı çalışıyor) — bekleme göstergesi yok (nadir yol, deferred).
3. **Org'suz platform admin bayrak sorgusu hata verirse** `/no-organization`'da
   kalır (elle URL) — döngüye kıyasla iyileşme, kabul.
4. **`deno check` CI kapısı olamaz** — `lottery-report:640`'ın G38-öncesi tip hatası
   `deno check` çıkışını non-zero yapar; ayrı bir hijyen kartı gerekir (§6f).
5. **Yazma modunda `assistant:{org}` paylaşılan sayaç yanlış 429 üretebilir** —
   destek yazma oturumu okulun kendi AI kotasını PAYLAŞIR (`DESTEK_AI_GUNLUK_LIMIT`
   ayrı bir tavan ama AYNI `assistant:{org}` anahtarını kullanır); AP5 kartı:
   `assistant-destek:{org}` ayrı anahtar.
6. **`detail.tsx`'te `userId ?? ''` üçüncü sentinel** (`'yok'`/`'anonim'`'e ek üçüncü
   bir yedek dize) — deferred, tek sabit kaldı.

### (d) 🔒 Kullanıcı kalemleri

- **`manage-mfa admin-reset` için aal2 doğrudan zorunlu olsun mu?** Bugünkü davranış
  G38-öncesi tabanla BİREBİR (RLS-dolaylı aal2 kapısı `ef_rol_baglami` içine
  kopyalandı, EF'te AÇIK bir `decodeJwtAal` kontrolü YOK). Task 6'nın ilk sürümü
  böyle bir kontrol EKLEMİŞTİ (sıkılaştırma) ve final düzeltme dalgasında bilinçli
  olarak GERİ ALINDI (ürün davranışı sessizce daraltılmasın diye). Karar: davranış
  aynen mi kalsın, yoksa `admin-reset` DOĞRUDAN aal2 mi istesin — kullanıcı kararı.
- **Deploy penceresi:** `20260828200000_g38_yazma_bekci.sql`'in DO döngüsü 66
  tabloda ACCESS EXCLUSIVE kilit alır — prod'a **düşük trafik penceresinde**
  uygulanmalı (dev→main merge kontrol listesine eklenmeli).
- **dev→main / deploy onayı:** kod `dev`'de dondu (HEAD `b22e37a3`), push/deploy
  YOK — CLAUDE.md süreç kuralı gereği kullanıcı onayı bekliyor.

### (e) G39'a devreden

- `/admin/audit` ekranı + "Tüm destek oturumlarını kapat" düğmesi
  (`admin_end_all_support_sessions`'ın panel karşılığı — `legal/incident.md` Adım 2).
- `admin_list_audit`'in **oturum-korelasyon dalı** (platform operatörünün destek
  oturumu penceresinde okulda yaptığı eylemlerin denetim ekranında görünmesi, K6'nın
  istisnası) — G38 yalnız bu dalın DAYANDIĞI `support.*` audit satırlarını üretti.
- `admin_list_org_audit` **DROP** + yeni `admin_list_audit`'e geçiş.
- Etiket sözlüklerinin `features/audit/etiketler.ts` yaprak modülüne taşınması
  (`features/privacy/audit-etiketleri.ts` yeniden-dışa-aktarıma döner).

### (f) AP5 / hijyen adayları

- **`assistant-destek:{org}`** ayrı rate-limit anahtarı — yazma modunda destek
  oturumu okulun kendi `assistant:{org}` kotasını paylaşıyor, yanlış 429 üretebilir.
- **`lottery-report/index.ts:640`** — `deno check` tip hatası (`createClient`
  dönüşü ↔ `serviceClient` parametresi uyuşmazlığı), G38 Task 6'dan (commit
  `a469a598`) kalma, bu seride hiç dokunulmadı; ayrı bir hijyen kartı gerektirir.
- **`/children/new` ve `/children/:id/edit`'te iç içe `<form>`** (`ChildForm`
  içinde `HealthCardForm` kendi `<form>`'unu açıyor, React hatası) — 11A'nın
  kapsam dışı bulgusu, G38-öncesi bir sorun, destek oturumuyla ilgisi yok; ayrı bir
  kart açılması önerilir.
- **`/settings/support/:id`'de "Yanıtla"/"Kapat" düğmelerinin oturumdaki admin için
  UI-öncesi kilidi eksik.** DB kapısı `destek_oturumu_yasak` ile isteği zaten
  REDDEDİYOR; eksik olan yalnız düğmelerin devre dışı bırakılması + uyarı metni
  (bilinçli borç, güvenlik açığı DEĞİL — spec §10'da da kayıtlı).
- **Org-uidx'in cron penceresi.** `support_sessions_aktif_org_uidx` yalnız
  `ended_at is null` koşuludur; başka bir adminin süresi dolmuş-açık satırı, cron'un
  5 dakikalık penceresinde yeni bir adminin denemesine `cakisma` verebilir (kabul,
  AP5 adayı: `admin_start`'ın kapatma döngüsünü hedef org için admin-bağımsız
  yapmak).
- **`detail.tsx`'te `userId ?? ''` üçüncü sentinel** — tek sabit tutuluyor.
- **`detail.tsx`'te eylemlerin alt bileşene çıkarılması** (507→573 satır büyüdü).
- **`use-locations` mock fabrikalarının** (37 test dosyası) `activeLocationStorageKey`'i
  içermemesi (latent, bugün zararsız).

---

## Kapanış durumu

Kod TAMAM (Task 1-10 + final düzeltme dalgası, yerel `dev`, push YOK, HEAD `b22e37a3`).
Doğrulama (tam koşu + EF dumanı + iki-tema canlı tur, Task 11A) ve final bütün-dal
incelemesi (final review "With fixes" → tek fix dalgasıyla kapandı, scoped re-review
10/10 ADDRESSED) tamamlandı. `teknik-mimari.md` (§4.2, §5.1, §5.4, §7.1, §7.2c, §7.2p
[YENİ], §8.9, §11.1 #20a/#38, §11.2) ve spec dosyası (`docs/superpowers/specs/
2026-08-26-platform-admin-panel-ap4-design.md` §3.2, §3.5, §5, §6.1, §6.5) revize
edildi; `legal/incident.md` Adım 2 ve `CLAUDE.md` migration damga notu güncellendi; bu
kapanış raporu yazıldı. Açık kalan: §6(d)'deki 🔒 kullanıcı kalemleri (admin-reset aal2
ürün kararı, deploy düşük-trafik penceresi) ve dev→main/deploy onayı — kullanıcıya
sorulacak. AP4-2 (G39 — denetim görüntüleyici + kullanım kartı) sıradaki plan.

🚀 Canlıda 2026-08-27 (PR #114 → main d3b8d923, G40 ile birlikte).
