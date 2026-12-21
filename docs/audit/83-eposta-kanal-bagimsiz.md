# 83 — G83 C1-E1: Kanal Bağımsız E-posta İşleri — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g83-eposta-kanal-bagimsiz.md` (`2dd034e0`) ·
**Üst belge:** envanter Rev. 2 §C1 (Paket E birinci yarı), G72 spec §8, rapor 73 §5 · **Dal:** `dev` (canlı `aa9b3fed`; yerel commit'ler, push YOK) ·
**Yöntem:** brainstorming (bounded; kullanıcı "4 kalem, başlat") → `fable-opus-sonnet` × 1 koşu (`wf_ac629657` kabul tur 2).

## §1 Özet

Resend/domain (A1 🔒) gelmeden değer üreten dört e-posta kalemi kapandı. (T1) **Veli davetini yenile:** bekleyen daveti olan veli için yeni
bağlantı + 7 gün (`resend_parent_invitation`, denetim `invitation.resent`); her iki davet eylemi bağlantıyı panoya kopyalar (çocuk detayı
kalıbıyla aynı). (T2) **E-posta kuyruğu ekranı `/admin/emails`:** `trial_notifications` listesi (durum süzgeci, okul/aşama/durum/deneme/zaman/hata),
hatalı satırı "yeniden dene" (`admin_retry_trial_notification`, denetim `trial_email.retried`), nav "Sistem" grubunda, Sistem kartından bağlantı.
(T3) **Şablon bekçisi + `emails/sure-doldu.html`:** `config.toml` ↔ `emails/*.html` paritesi, sürüm etiketi ve README tablosu testi; deneme
süresi doldu şablonu (gönderimi E-2). (T4) **Okul tarafında görünürlük:** Ayarlar › Abonelik › Plan'da deneme hatırlatmalarının durumu
(`trial_notifications` org-select politikası, yalnız owner/admin, yalnız `trialing`). Kanal gerektiren kalemler E-2'de (A1 sonrası).

## §2 Karar tablosu (plan §0)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | Davet yenile | `resend_parent_invitation(p_org, p_guardian_id)` → `{invitation_id, token, email}`; `yetkisiz | gecersiz_girdi | zaten_bagli | davet_bulunamadi`; veli detayında "Daveti yenile" yalnız `davet_gonderildi`; bağlantı panoya |
| K2 | Kuyruk ekranı | `admin_list_trial_notifications(p_durum, p_limit)` + `admin_retry_trial_notification(p_id)` (aal2; yalnız `hata` → `bekliyor`, `deneme_sayisi` korunur); `/admin/emails` 4 durum + süzgeç + `ConfirmDialog`; nav + kart bağlantısı |
| K3 | Şablon bekçisi | `tests/emails-sablon-paritesi.test.ts` (a-d); `emails/sure-doldu.html` v1.0-2026-09, 4 değişken, saklama vaadi yok; README tablo + sürüm satırı |
| K4 | Okul görünürlüğü | politika `trial_notifications_org_select` (`org.admin`) + `grant select`; `fetchTrialNotificationsForOrg`; blok yalnız `trialing` |
| K5 | Denetim kataloğu | `trial_email.retried` — üç bekçi (shared katalog, pgTAP 91/94 → 30, `DENETIM_MIGRATION_EKI` → `20260923200000`) + etiket |
| K6 | Damgalar | `20260923190000` / `20260923200000`; CLAUDE.md damga güncellendi |
| K7 | Kapsam dışı (E-2) | gerçek gönderim · davet e-postası · `0g` aşaması · kura sonuç özeti · toplu yeniden dene · okul tarafında yeniden gönder |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `2dd034e0` | docs | Plan |
| `be926815` | feat | Sonnet-A — 2 migration + pgTAP 116/120/91/94 + denetim bekçileri + `sure-doldu.html` + README + parite testi |
| `46fa824b` | feat | Sonnet-B — davet yenile UI, `/admin/emails`, nav/router/kart, abonelik hatırlatmaları + testler + e2e |

| (bu belge) | docs | Rapor 83 · teknik-mimari §7.2x/§7.2ab/§8.4/§7.2q/§19 · CLAUDE.md damga · envanter C1 · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_ac629657` (A) | 10 | ≈ 1,88 M | ≈ 76 dk | 2 | Tur 0 ret (kritik ×5, yüksek ×1, orta ×1): [A] `95_g40_grant_paritesi` KIRMIZI (yeni `grant select` → 11 tablo listesi 10) · [A] pgTAP 120 #8/#31 G72 negatif assert'leri ("authenticated doğrudan SELECT edemez") yeni grant'la çelişti → beklentiler güncellendi · [A] yeni retry assert'i yanlış JWT bağlamında · [B] `VeliDetaySheetProps` zorunlu yeni prop'lar → `routes/guardians.tsx` + showcase TS2739 (G81 dersi TEKRAR) · [B] e2e nav bağlantısı bulunamadı · [genel] `audit-katalog-dokuman-paritesi` (teknik-mimari §7.2c, Fable kapanışı) · düşük: abonelik bloğu hata durumu yok, ölü `davet.gonderildi`, README sürüm satırı, şablon yorumunda `{{ .X }}`, api.ts yorum kayması. Tur 1 ret: [A] mutasyon (a) hayatta (kabul edilmiş tek davet fikstürü yoktu → 116 +1) · [A] mutasyon (d) hayatta (README genel `toContain` → tablo dilimi) · [B] tam vitest'te `okunamadı` testi yarışı (`retry: 1`, timeout 3000). Tur 2 kabul; Opus 6/6 mutasyon KIRMIZI, gerçek e2e tıklama. |


## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `supabase db reset` + `test db` | ✓ tüm migration'lar (`20260923190000`/`200000`) · **128 dosya / 6150 test PASS** (G82: 6134; +16: 116 +7, 120 +9) — `95_g40` 10 tablo, 91/94 kardinalite 30 |
| `npm run build` · `npm run lint` | ✓ 0 / 0 |
| TAM vitest | ✓ **388 dosya / 6973 test** (G82: 6949; +24, +2 dosya) |
| `check:bundle` | ✓ 242,52 / 260 KB (+0,28 KB) |
| e2e `platform-sistem-egilim` | ✓ Opus yerelde `platform-sistem-egilim` 1 passed (nav'dan `/admin/emails` gerçek tıklama) |
| Denetim bekçileri | `tests/shared/audit-actions.test.ts` + `platform-audit-actions.test.ts` + pgTAP 91/94 yeşil (kardinalite 30) |
| Opus kapısı | db reset + test db 6150 · tsc 0 · eslint src/tests/e2e/shared 0 · build 720 ms · TAM vitest 387/388 (tek kırmızı §7.2c katalog dizesi — Fable kapanışta kapattı) · mutasyon (a) 116 #39, (b) 120 #66, (c) 120 #68, (d) parite testi, (e) admin-emails, (f) settings-subscription KIRMIZI · ağaç/DB geri yüklendi |
| Sahiplik | A 11 + `95_g40` (tur 0 talimatı) · B 24 + `routes/guardians.tsx` + `dev/showcase/veliler-section.tsx` (tur 0 talimatı); ortak yok; EF/config.toml/sablon.ts değişmedi |

## §6 Kapsam dışı / devirler (E-2 — A1 sonrası)

- **Gerçek gönderim:** `trial-emails` kanal fail-closed aynen; `sure-doldu.html` için `0g` aşaması (DB `asama` check + tarama + `sablon.ts`) A1 ile.
- **Davet e-postası** (G70 K6) · `attendance_alerts` e-posta kanalı (G24 D5) · `/reminders/rules` "Yakında" · Duyurular "Toplu İletişim" · planlı bakım e-postası ·
  kura sonuç özeti şablonu (içerik kararı ayrı).
- **Kuyrukta toplu yeniden dene / okul tarafında yeniden gönder** — talep gelince.
- **`GUARDIANS_METIN.davet.gonderildi` ölü anahtar** (davet başarısı artık `kopyalandi` toast'ı) — bir sonraki sözlük süpürmesinde silinir (envanter B1).
- **G72 "doğrudan SELECT yok" duruşu değişti** (bilinçli K4): `trial_notifications` `authenticated`'a `grant select` + `org.admin` politikası + `mfa_aal2_kapisi` restrictive; `hata_mesaji` finalize'da redakte edilmiş metin. Alternatif (DEFINER RPC) tartışılmadı — ileride tercih edilirse politika + grant geri alınır.
- **Plan kabul ölçütü 6149 → gerçek 6150** (tur 1 denetiminin eklettiği 116 #39).

## §7 Dersler

1. **Grant modeli değişikliği = G40 bekçisi + o tablonun negatif assert'leri kapsama girer:** `grant select` ekleyen plan `95_g40_grant_paritesi.sql` listesini ve ilgili pgTAP negatiflerini (120 #8/#31) baştan kapsama almalıydı — tur 0 kritik ×3.
2. **Zorunlu prop eklenen bileşenin TÜM tüketicileri kapsama girer (G81 dersi ikinci kez):** `VeliDetaySheet` → `routes/guardians.tsx` + showcase; plan yazılırken `grep -rl "<Bileşen"` ZORUNLU adım.
3. **teknik-mimari §7.2c katalog dizesi bekçilidir** (`audit-katalog-dokuman-paritesi`): yeni denetim aksiyonu dört bekçi ister (shared katalog, pgTAP kardinalite, migration-eki sabiti, §7.2c dizesi); Fable kapanışta değil, plan aşamasında satır eklenir ya da Opus'a atanır.
4. **Mutasyon kapısı fikstür ister:** "kabul edilmiş davet yenilenmez" ve "README tablosu" iddiaları için ayrıştırıcı fikstür/dilim yoksa test sessiz-yeşil kalır (iki kez, iki Sonnet).
5. **`retry: 1` + fake olmayan zamanlayıcı = yarış:** hata dalı testleri `findByText(..., { timeout })` ile; hook'ta retry politikası testte bilinmeli.
6. Üç tur × 10 ajan ≈ 1,88 M: dört kalemli paket büyük geldi; iki koşuya bölmek (SQL+şablon ‖ istemci) tur sayısını düşürürdü.
