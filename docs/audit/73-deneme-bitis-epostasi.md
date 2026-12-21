# 73 · Deneme-Bitiş E-postası — Kapanış Raporu (G72, Faz 8 madde 8.3 kod tarafı)

**Tarih:** 2026-09-21 · **Dal:** `dev` (yerel; push toplu-push politikasına tabi) ·
**Spec:** `docs/superpowers/specs/2026-09-20-g72-deneme-bitis-epostasi-design.md` ·
**Plan:** `docs/superpowers/plans/2026-09-20-g72-deneme-bitis-epostasi.md` (Dalga A, B, C, D-1, D; Rev. 1: claim/finalize grant tabanlı kapı) ·
**Üst belge:** yol haritası Faz 8 madde 8.3 ("`pg_cron` + Resend; U3'e bağlı; şablon hazır") ·
**Mimari:** teknik-mimari.md §7.2ab (YENİ) / §8.4 notu / §19 · **🔒 Kullanıcı adımları:** `docs/superpowers/checklists/2026-09-21-g72-u3-kullanici-adimlari.md` ·
**Yöntem:** `fable-opus-sonnet` × 4 koşu (A tur 0; B tur 1; C tur 1; D-1 tur 0). Toplam alt-ajan maliyeti ≈ 2,31 M token / 19 ajan / ≈ 87 dk (§3).
Kullanıcı kararları: **7 gün + 1 gün** · **panel düğmesi + hazır Actions cron** · **yalnız kurucu** · takvim testi hijyeni G72-A'ya eklendi.

## §1 Özet

Deneme aboneliği bitişine 7 gün ve 1 gün kala kurucuya e-posta gönderen zincir kod tarafında tamam: günlük `pg_cron` taraması outbox
satırı açar (göndermez — `pg_net` yasağı korunur), yeni `trial-emails` Edge Function'ı satırları Resend ile gönderir, platform paneli
Sistem Durumu ekranındaki "Deneme e-postaları" kartı bekleyen/hatalı sayaçlarını gösterip elle gönderim başlatır, GitHub Actions cron
dosyası günlük tetikler. Resend anahtarı, gönderen adres ve uygulama adresi tanımlı olmadıkça sistem **fail-closed** çalışır: panel "Kanal
yapılandırılmadı" der, cron "atlandı" ile yeşil biter, outbox'a dokunulmaz. Gerçek gönderim 🔒 U3 checklist'iyle açılır.

| # | Kalem | Sonuç |
|---|---|---|
| A | SQL + saf modüller | `20260922100000`: `trial_notifications` outbox (RLS açık, policy/grant yok; bekçilerin zorunlu kıldığı `mfa_aal2_kapisi` + `destek_yazma_bekci`) · `scan_trial_notifications` + cron `0 5 * * *` · `claim_trial_notifications` (skip locked, 10 dk kilit, owner e-postaları) · `finalize_trial_notification` · `admin_trial_notification_summary` · pgTAP 120 (59) · `trial-emails/{sablon,tarih,sonuc}.ts` + **şablon parite bekçisi** · `config.toml` · sözlük + `api/trial-emails.ts` · **takvim testi hijyeni** (`calendar.test.tsx` 9 kırmızı → 26 yeşil) |
| B | EF + kart + Actions | `trial-emails/index.ts` (iki kimlik yolu, oran 10/saat, kanal fail-closed, Resend, redakte hata) · `DenemeEpostalariKarti` 5. kart · `.github/workflows/trial-emails.yml` · pgTAP 95 kapalı liste 11 · `ef-cors-guard` 23 EF |
| C | e2e | 5. kart + Gönder disabled + EF 401 (kimliksiz / yanlış cron sırrı); cron sayacı 9 → 10 |
| D-1 | Görsel tur + Opus notu | V-4 rozet inline · V-5 Gönder doğal genişlik · e2e cron sayacı `cronIsleri` anahtar sayısından |

## §2 Commit tablosu (`dev`, yerel)

| Commit | Tip | İçerik |
|---|---|---|
| `1c10c407` · `297228bd` | docs | Spec + plan |
| `1878caa8` | feat | Dalga A |
| `524e68fd` | feat | Dalga B |
| `8f0b5171` | test | Dalga C |
| `56fefab6` | fix | D-1 |
| (bu commit) | docs | Rapor 73 + teknik-mimari + CLAUDE.md damga + README + checklist + yol haritası + plan notları |

## §3 Workflow koşu istatistikleri

| Koşu | Run | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|---|
| A | `wf_a82268a2` | 4 | ≈ 0,70 M | 32 dk | 0 | Plan boşlukları: yeni RLS tablo bekçi nesneleri; 95 kapalı liste |
| B | `wf_f6ab980d` | 7 | ≈ 0,85 M | 25 dk | 1 | Ret: `ef-cors-guard` EF sayısı bekçisi sahipsizdi |
| C | `wf_09e962fb` | 5 | ≈ 0,51 M | 22 dk | 1 | Ret: e2e cron sayacı 9 → 10 bayattı |
| D-1 | `wf_06175c8a` | 3 | ≈ 0,25 M | 8 dk | 0 | — |
| **Toplam** | | **19** | **≈ 2,31 M** | **≈ 87 dk** | | |

## §4 Kapanış kapısı (Fable, 2026-09-21)

- `npm run build` 827 ms · `check:bundle` 241,43 / 260 KB · lint temiz · `npx -y deno@2.9.6 check supabase/functions/trial-emails/index.ts` temiz.
- pgTAP `test db` 125 dosya / 6 086 assert PASS (Dalga B sonrası; 95 kapalı liste 11 tablo).
- e2e `platform-sistem-egilim` 3/3 (~6 s; G71 + G72 adımları tek spec).
- **TAM vitest 378 dosya / 6 839 test yeşil** (takvim testi hijyeni sonrası kırmızı yok).
- Görsel tur (Playwright MCP, 1280 açık; `.playwright-mcp/g72-system-1280-acik-*.png`): 5. kart; **uçtan uca panel yolu kanıtı** — Gönder →
  ConfirmDialog → aal2 JWT → EF → `yapilandirilmamis` → kalıcı bilgi modu; outbox satırı `docker psql` ile doğrulandı: `bekliyor`, `claimed_at`
  null (fail-closed). Yeni EF'in yerel edge runtime'a girmesi için yığın `stop`+`start` gerekti (`docker restart` 404 verdi).

## §5 Kapsam dışı devirler

- **🔒 U3 (checklist):** Resend hesabı + domain (SPF/DKIM/DMARC) · EF secret'ları `RESEND_API_KEY`, `TRIAL_EMAIL_FROM`, `APP_BASE_URL`,
  `TRIAL_EMAIL_CRON_SECRET` · GitHub secret `TRIAL_EMAIL_CRON_SECRET` · `main` merge (schedule yalnız varsayılan dalda) · ilk gönderimde spam testi.
- `admin_trial_notification_summary` WHERE'siz global sayım — e2e'de "bekleyen 0" beklentisi paylaşılan yerel DB'de yarım kalmış bir oturumun
  artığına duyarlı (Opus düşük notu; teardown temizliyor).
- "Süre doldu" e-postası (şablon yok) · kura sonuç özeti şablonu (Aşama 13 borcu) · outbox listesi ekranı · okul tarafında "hatırlatma gönderildi"
  görünürlüğü · SMS · G24 `attendance_alerts` e-posta kanalı (pasif).
- `sablon.ts` şablonu template literal olarak taşır (2 kaçış); `emails/deneme-bitis.html` değişince parite bekçisi kırmızı — sabit elle güncellenir
  (otomatik üretim betiği açılmadı).

## §6 Dersler

- **Yeni RLS tablo için plan şablonu:** `mfa_aal2_kapisi` restrictive policy + `destek_yazma_bekci` trigger'ı (pgTAP 66/90 kör-tarama) +
  `95_g40` kapalı-tablo listesi — G61 dersi tekrar unutuldu; artık planın "Küresel kısıtlar"ına yazılır.
- **Sahipsiz bekçi #3:** yeni EF → `tests/ef-cors-guard.test.ts` EF sayısı. Toplu kural: nav öğesi → `admin-shell.test.tsx`; EF → `ef-cors-guard`;
  pg_cron işi → e2e cron sayacı (artık `cronIsleri` anahtar sayısından türetilir) + `cronIsleri` haritası.
- **Dalga kapanışında e2e koşulmayınca sayaçlar bayatlar:** A'nın pg_cron işi C'nin e2e'sini kırdı; SQL dalgası e2e sayaçlarını da sahiplenir.
- **Yeni Edge Function yerel runtime'a `supabase stop`+`start` ile girer;** `docker restart supabase_edge_runtime` yetmez (404).
- **Deno yerelde yok:** `npx -y deno@2.9.6 check` CI ile aynı sürümde çalışır (npm `deno` paketi).
- **Şablon HTML'inin baş yorumu değişken söz dizimini örnekliyor (`{{ .X }}`):** `doldur()` yorumu düşürür; "kalıntı `{{`" kontrolü aksi hâlde
  gerçek şablonda her zaman patlardı.
- **`sentry-ctx-guard` `reportError` ctx anahtarlarını kilitler** (`function/action/…`); plan `fn:` yazmıştı — Opus bölümlemede düzeltti.
- **Takvim testi tarih bağımlılığı** kapatıldı: üst düzey `vi.setSystemTime` (dosyanın kendi kalıbı) — tüm senaryolar sabit tarihte.

## §7 Belge etkileri

teknik-mimari §7.2ab (YENİ) · §8.4 notu · §19 satırı · CLAUDE.md damga `20260922100000` · `emails/README.md` `deneme-bitis.html` satırı ·
checklist `2026-09-21-g72-u3-kullanici-adimlari.md` · yol haritası 8.3 (kod tarafı KAPANDI, 🔒 U3) · plan dalga notları · hafıza
`g71-g73-paket3-faz8-kalanlar`.
