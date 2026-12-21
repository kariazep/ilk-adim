# Rapor 92 — G92: G91 devirleri (platform okuma izi, teardown, search_path, şifre sıfırlama doğrulaması, jwt-aal tekilleştirme, sihirbaz e2e)

Tarih: 2026-09-23 · Dal: `dev` (yerel; push aşama kapanışında) · Plan `a50bafb7` (bounded; spec yok, tasarım plan §0) · Önceki: rapor 91.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`.

## 1. Kapsam ve kullanıcı kararları

Rapor 91 §7'deki altı kapsam dışı bulgu ("kapsam dışı bulguları çözüme kavuşturalım", 2026-09-23):

| # | Bulgu | Karar / çözüm |
|---|---|---|
| 1 | Platform okumaları `audit_log`'a yazılmıyor | **Kullanıcı kararı A:** yalnız kişisel veri döndüren 4 okuma iz bırakır (`platform.org_viewed`, `platform.staff_viewed`, `platform.ticket_viewed`, `platform.invitations_viewed`); kayıt okulun `audit_log`'una, okul kendi denetim ekranında görür; liste ekranları iz bırakmaz; `diff` NULL |
| 2 | `admin_log_password_reset` içerik doğrulaması yok | E-posta hedef okulun AKTİF üyesine ait olmalı (`organization_members ⋈ auth.users`, trim + lower); değilse `gecersiz_girdi` |
| 3 | Advisor `function_search_path_mutable` | Yerelde 6 fonksiyon (`aktif_egitim_yili`, `role_can`, `admin_audit_actions`, `egitim_yili`, `kura_komisyon_uyeleri_gecerli`, `audit_log_degistirilemez`) `set search_path = public`; küresel pgTAP bekçisi (postgres sahipli public fonksiyon, search_path'siz = 0). **Kullanıcı kararı:** 91_g39 #9 assert'i ("SET yok") → "search_path=public pinli" (EXPLAIN: planlayıcı sabit-katlar, `audit_log_action_id_idx` korunur) |
| 4 | `decodeJwtAal` eski kopyaları | `trial-emails` ve `manage-mfa` `_shared/jwt-aal.ts`ten ithal eder |
| 5 | e2e teardown platform hesaplarını silemiyor | Kök neden: okulsuz (`organization_id IS NULL`) denetim satırları (`platform.export`, `platform.announcement_*`) `audit_log.actor_id` FK'siyle (NO ACTION) `deleteUser`i düşürüyor. Teardown hesabı silmeden önce bu satırları service-role ile siler. Prod değişmezi: operatör hesabı hard-delete edilmez, bayrağı düşürülür (§7.2c) |
| 6 | Kurulum sihirbazı e2e'siz | Yeni spec `platform-mfa-yeniden-kurulum.spec.ts`: faktör admin API ile silinir → `/admin/login` → gömülü sihirbaz → yeniden kurulum → panel |
| 7-8 | Sessions timebox/inactivity, secure password change | 🔒 kullanıcı (Supabase Dashboard); kod yok |

## 2. Koşular ve commit'ler

| Dalga | Koşu | Ajan / süre / jeton | Sonuç | Commit |
|---|---|---|---|---|
| A (DB) | `wf_5cc76f35` | 7 ajan / 2 211 sn / ≈0,87 M | **YÜKSELTİLDİ** (3 ret: 91_g39 #9 mevcut assert'i pinle çelişti; Sonnet 2. turda kapsam dışı düzeltti — Fable doğruladı, kullanıcı onayladı) | `2c060450` feat(db) |
| B | `wf_6c107eb4` | 4 ajan / 739 sn / ≈0,55 M | kabul tur 0 (2 düşük: test sayı beklentileri, jwt-aal başlık yorumu) | EF `refactor(ef)`, e2e `test(e2e)`, katalog `feat(audit)` (üç commit) |
| C (Fable) | — | — | CLAUDE.md damga, plan Rev.1, rapor 92, §19, hafıza | kapanış commit'i |

## 3. Kapı (Fable, 2026-09-23)

| Kapı | Sonuç |
|---|---|
| `deno check` (trial-emails, manage-mfa) | exit 0 |
| `db reset` + `test db` | Files=139, Tests=6620, PASS (134: 27/27; 133 B0/F 46) |
| Edge runtime restart + TÜM e2e | 31 passed (4,0 dk); teardown 31 okul / 46 hesap, `deleteUser başarısız` 0 (önceki: 2) |
| Tam vitest | 416 dosya / 7515 test PASS (+1: yeni katalog testi sayımı) |
| lint · build · bundle · headers | 0 · temiz · 242,85 / 260 KB · BAŞARILI |
| EXPLAIN (Fable) | `action = any(admin_audit_actions())` pin altında `Index Scan using audit_log_action_id_idx`, fonksiyon 40 elemanlı sabite katlandı |

## 4. Kapsam dışı / devirler

- e2e teardown'ın okulsuz satır silme adımı yalnız yerel hijyen; prod'da operatör silme prosedürü: bayrak false (Y5 açık oturumları kapatır) + auth ban.
- `platform.*_viewed` izleri okul denetim ekranında görünür; okul tarafında ayrı süzgeç/etiket grubu istenirse ayrı iş.
- Sessions/secure password change 🔒.
- `supabase/functions/_shared/jwt-aal.ts` başlık yorumu bayat ("eski iki kopya G91 kapsamı dışı — devir" der; G92 o kopyaları sildi). Yalnız yorum; bir sonraki EF dokunuşunda düzeltilir.
- Prod advisor'ın `function_search_path_mutable` listesindeki 3 fonksiyon yerel 6'nın alt kümesi; deploy sonrası advisor yeniden okunur (🔒 A kalemi).

## 5. Dersler

- **Mevcut assert'lerle çakışma önceden taranır.** Bir fonksiyonun `proconfig`/ACL/volatilite gibi niteliğini değiştiren iş, o niteliği ölçen mevcut pgTAP assert'lerini (`grep -rn "proconfig\|prosecdef\|provolatile" supabase/tests`) plan aşamasında listeler; 91 #9 çatışması planda yakalanmalıydı.
- **Kapsam dışı dokunuş kabul edilse de süreç kırmızıdır.** Sonnet-A'nın 91 #9 düzeltmesi teknik olarak doğruydu; yine de kartın yasağını aşan her dokunuş `engeller`e yazılmalı, kapsam kararı Fable'da. Harness "Security Test Removal" uyarısı bu yüzden doğdu; Fable diff + EXPLAIN + tam süitle ayrıca doğruladı.
- Prod advisor "1 bulgu" sayımı lint sayısıydı; bulgu ayrıntıları 3, yerel tarama 6 fonksiyon buldu — advisor çıktısı `findings` düzeyinde okunur.
