# 64 · Giriş Deneyimi Stratejik Paketi — Kapanış Raporu (G61)

**Tarih:** 2026-09-16 · **Dal:** `dev` (yerel; push kararı kullanıcıda — toplu-push politikası) ·
**Spec:** `docs/superpowers/specs/2026-09-16-g61-giris-deneyimi-design.md` (K1-K4; §0-§7, §2.4 Rev. 1) ·
**Plan:** `docs/superpowers/plans/2026-09-16-g61-giris-deneyimi.md` (Dalga A, B, C, D, D-1, E) ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 6 (6.1-6.4) ← `docs/audit/42` §5 + §9.3 ·
**Mimari:** teknik-mimari.md §5.3 / §7.2u (YENİ) / §10.3 / §16 / §19 ·
**Yöntem:** `fable-opus-sonnet` × 4 koşu (A, B tur 1; C, D-1 tur 0); her koşuda kanıtlar Opus tarafından bağımsız yeniden üretildi.
Toplam alt-ajan maliyeti ≈ 2,89 M token / 22 ajan / ≈ 111 dk duvar saati (§3). Kullanıcı kararları: K1 (B) iki metin + iki
kutu · K2 (A) `user_legal_acceptances` tablosu · K3 (A) davetli hesaplar da kapsamda · K4 (B) yalnız modal.

## §1 Özet

Faz 6'nın dört kaleminden gerçekten açık olanlar kapandı; ikisi keşifte bayat çıktı (6.1 mobil veli kapısı G42 T11'de,
6.4'ün üç kalemi — beni-hatırla accname, `aria-pressed`, MFA odak iadesi — G42 O2/O4/O7'de kapanmıştı; accname'in
tarayıcı teyidi bu turda alındı). Plan hatası bulundu: G42 §5 "`HukukiMetinBlok` hazır" demişti, ama o bileşen **bir okulun**
metnini gösterir; giriş ekranı çok kiracılı kapıdır ve repoda **platform düzeyinde** hukuki metin yoktu.

- **6.2 Güven bloğu →** `features/legal/`: Platform Aydınlatma Metni (9 bölüm) + Kullanım Koşulları (13 bölüm), sürümlü
  (`v0.1-2026-09`), taslak (hukukçu U1 🔒); lazy modal (işletmeci satırı `URUN_ADI` + `DESTEK_EPOSTA`, metne gömülü değil);
  altbilgi (Aydınlatma · Koşullar · Destek mailto) `AuthLayout` (contentinfo, `main` dışında) + login güven şeridi altında;
  register + invite'ta iki zorunlu kutu; onay kaydı `user_legal_acceptances` (sunucu `now()`, biçim CHECK, yazma yalnız
  `handle_new_user` tetikleyicisi; RLS kendi satırı; grant yalnız select). Sürüm istemci beyanı — gerekçe spec §0.
- **6.3 →** `over_request_rate_limit` "5 dakika" (GoTrue penceresi sabit), `over_email_send_rate_limit` "1 dakika"; sayaç yok;
  EF `hiz_siniri` dokunulmadı (üç pencere).
- **6.4 →** reset ekranında iki ayrı toggle adı (`SifreAlani toggleEtiketi`), MFA mod geçişinde bayat hata temizliği,
  6 ekranda sunucu hatası sonrası odak iadesi (`form.setFocus`, login/admin-login şifre seçili).

Kapanış kapısı tamamen yeşil (§4); görsel turun 2 düşük kozmetik bulgusu kullanıcı kararıyla D-1 koşusunda kapandı (§5).

## §2 Commit tablosu (yerel `dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `3de7d4cc` | docs | Spec (K1-K4, 5 dalga) |
| `ad098b8f` · `5891c310` | docs | Plan (Dalga A-E) + hizalama (zod `refine`, pgTAP 17 assert, mutasyon numaraları) |
| `31494454` | feat | **Dalga A** — migration `20260916100000` (`user_legal_acceptances` + `handle_new_user` + `mfa_aal2_kapisi` + `destek_yazma_bekci`), pgTAP 111 (17), `_shared/hukuki-surum.ts`, EF `accept-invite` sürüm kapısı, 2 vitest |
| `12d495dd` | docs | A kapanışı; spec §2.4 Rev. 1; plan küresel kısıtlar (bekçi nesneleri, `has_table_privilege`) |
| `cb943bda` | feat | **Dalga B** — `features/legal` (6 dosya), shared şema, API meta verisi, register/invite/login/AuthLayout, 4 yeni + 8 güncellenen test, 5 e2e formu (28 dosya) |
| `cc96d881` | docs | B kapanışı (+2 dosya keşif eksiği) |
| `788fb65d` | fix | **Dalga C** — 6.3 metinler, `toggleEtiketi`, `moduDegistir`, 6 ekran odak iadesi (18 dosya, 11 yeni it) |
| `d91a13cd` | docs | C kapanışı |
| `f2d90f1f` | docs | **Dalga E** — rapor 64, teknik-mimari §5.3/§7.2u/§10.3/§16/§19, CLAUDE.md damga, yol haritası Faz 6 KAPANDI, `legal/README.md`, plan D/E notları |
| `51107d7f` | docs | Plan Dalga D-1 (kullanıcı kararı "a") |
| `8c02c018` | fix | **Dalga D-1** — modal blok/gövde boşluğu (`mt-4 flex flex-col gap-4`), 375 altbilgi ayırıcısı öğesiyle `inline-flex` sarmalayıcıda, bayat `:46` yorumu, parite ikinci çıkarım çapası; 2 yapı testi |
| (bu commit) | docs | D-1 kapanışı (rapor §5, plan, hafıza) |

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Tur 0 bulguları |
|---|---|---|---|---|---|---|
| G61-A | `wf_265261db-cf9` | 7 | ≈ 0,88 M | 38 dk | kabul, tur 1 | yüksek: 111 #13 `throws_ok/42501` sahte-yeşil (grant sızıntısına duyarsız) → `has_table_privilege`; orta: `mfa_aal2_kapisi` + `destek_yazma_bekci` plan eksiği (kod doğru); düşük: parite testi JS↔JS |
| G61-B | `wf_d577bdee-09f` | 7 | ≈ 1,06 M | 42 dk | kabul, tur 1 | yüksek ×2 (keşif eksiği): `tests/features/invite-api.test.ts` tsc/test kırmızı; `e2e/veli-portal.spec.ts` davet formu kutusuz; düşük: parite çıkarımı çapası, dosya sayısı aritmetiği |
| G61-C | `wf_e98323e3-f5e` | 4 | ≈ 0,54 M | 15 dk | kabul, tur 0 | düşük ×2: bayat `:46` çapraz referans yorumu; `selector: 'input'` iki mevcut teste |
| G61-D1 | `wf_7d94b970-2d4` | 4 | ≈ 0,41 M | 15,5 dk | kabul, tur 0 | düşük ×3: kartın önerdiği D-2 test kalıbı mutasyona duyarsızdı, Sonnet sarmalayıcı kimliği assert'iyle saptı (doğru); çift `not.toBeNull`; `gap-x-1 gap-y-1` = `gap-1` |

Toplam: 22 ajan, ≈ 2,89 M token, ≈ 111 dk. Ret gerekçelerinin tamamı Fable'ın plan/keşif eksiğiydi (Sonnet kusuru yok).

## §4 Kapanış kapısı (Fable, 2026-09-16, Dalga D)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga sonrası) |
| `vite build` (Sentry DSN açık) · `check:bundle` | **247,95 KB / 260 KB** gzip (G61 öncesi 247,15; lazy stub +0,8 KB; `platform-metin-modal` chunk'ı 5,50 KB gz, `hukuk-altbilgi` 0,95 KB, `hukuk-onay-kutulari` 1,16 KB) · `check:headers` temiz |
| Tam vitest | **316 dosya / 5 925 test** PASS (94,6 s; G62 kapanışı 316 / 5 915 → +10 net) |
| pgTAP (`db reset` + `test db`) | **116 dosya / 5 603 assert** PASS (115 / 5 586 → +1 dosya, +17); Dalga B/C DB'ye dokunmadı |
| `npx -y deno@2 check accept-invite` | temiz |
| E2E yerelde (`functions serve` + preview 4173) | `temel-akis` · `davet-giris` · `iletisim` · `veli-portal` **4 / 4 yeşil, 1,0 dk** |
| Canlı akış kanıtı (psql) | e2e kayıtlarından `user_legal_acceptances` **10 satır** (8 `invite`, 2 `register`; iki tür, `v0.1-2026-09`, sunucu saati); son 15 dk'da açılan 9 hesabın 9'unda profil |
| Canlı odak iadesi | `/login` yanlış şifre → `activeElement=password`, seçim 0-15, alert "E-posta veya şifre hatalı." |
| Görsel tur (Playwright MCP, `npm run dev`) | login 1280 açık/koyu + 375 açık; register 1280 açık + 375 açık (işaretsiz submit hata durumu: 2 kutu `aria-invalid`, 5 alert; Kullanım Koşulları modalı); invite 1280 açık/koyu (taze token); reset 1280 koyu (oturumlu); a11y ağacı: "Beni hatırla" accname (O2 tarayıcı teyidi KAPANDI), kutu adları, "… metnini aç" düğmeleri, `contentinfo` `main` dışında, reset'te "Yeni şifreyi göster" / "Şifre tekrarını göster"; 375'te yatay taşma YOK (`scrollWidth` 366) |

## §5 Görsel tur bulguları — KAPANDI (kullanıcı kararı "a", Dalga D-1 `8c02c018`)

Fable yeniden ölçümü (Playwright MCP, `/register`, 2026-09-16): **D-1** modal işletmeci bloğu altı ↔ gövde üstü **16 px** (önce 0; 375 ve 1280) ·
**D-2** 375'te altbilgi "Aydınlatma Metni · Kullanım Koşulları" / "· Destek" — her ayırıcı sonraki öğeyle aynı satırda (ayırıcı `top` 668,
`Destek` `top` 660 aynı satır; sarkan ayırıcı yok), yatay taşma yok (`scrollWidth` 366). Kapı: tsc · lint · hedefli vitest 9 dosya / 113 test;
Opus 3 mutasyon kanıtı. Ekran görüntüleri scratchpad `g61-d1-*.png`.

Kapanış öncesi bulgu tablosu (tarihçe):

| # | Ciddiyet | Bulgu | Öneri |
|---|---|---|---|
| D-1 | düşük | `PlatformMetinModal`'da işletmeci bloğu ile metin gövdesi arasında dikey boşluk yok (1280 ve 375'te blok alt kenarı ilk başlığa yapışık) | `DialogContent` çocuklarına `flex flex-col gap-4` ya da gövdeye `mt-4` |
| D-2 | düşük | 375'te altbilgi sarınca ayırıcı "·" satır sonunda sarkıyor ("Aydınlatma Metni · Kullanım Koşulları ·" / "Destek") | ayırıcıyı bir sonraki öğeyle aynı `inline-flex` grubuna al ya da ayırıcıyı kaldırıp `gap-x-3` |

Repo geneli (G61 dışı, not): 375'te `DialogContent` `w-full` olduğundan modal kenara yapışık (tüm dialoglarda aynı).

## §6 Kapsam dışı devirler

1. **Hukukçu turu (U1 🔒):** iki metin + işletmeci unvan/adres (modal satırı bugün `URUN_ADI` + `DESTEK_EPOSTA`); "İstanbul
   mahkemeleri" yetki cümlesi teyit ister. Metin değişince yalnız `metinler.ts` + `surumler.ts` sürümü yükselir.
2. **Yeniden-kabul kapısı:** sürüm yükselince mevcut hesaplar yeni sürümü kaydetmez (spec §0); hukukçu turu sonrası karar.
3. **EF `hiz_siniri` süresi:** `RateLimitExceededError`'a `retryAfterSec` taşıyıp istemcide "N dakika" — Faz 8.
4. **Canlı `max_frequency` teyidi (🔒):** "1 dakika" metni GoTrue varsayılanına dayanır; panel değeri `docs/audit/42` §9.4 #2 ile
   birlikte doğrulanır.
5. **Platform paneli onay görünümü:** `service_role`/RPC yok; talep gelince.
6. **`legal-sql-paritesi.test.ts`:** SQL deseni `new RegExp` ile JS'te koşar (POSIX↔JS farkı ölçülmez; gerçek PostgreSQL davranışı
   yalnız 111 #8). İkinci çıkarımın çapası ve bayat `:46` yorumu **D-1'de KAPANDI** (`8c02c018`).
7. **Süreç:** Dalga B düzeltme turunda iki Sonnet AYNI atanmamış dosyaya paralel dokundu (çift import satırı, biri düzeltti) —
   iş akışı betiğinde tur bulguları tek sahibe atanmalı (`.claude/workflows/fable-opus-sonnet.js`, Fable'ın aracı).
8. **`user_legal_acceptances` `on delete cascade`:** hesap silinince kanıt satırı da gider (bilinçli; hukukçu görüşü alınır).

## §7 Dersler

- **Keşif grep'i dosya ADINA değil, DAVRANIŞA göre yazılır:** `/invite/` kalıbı `veli-portal.spec.ts`'i, `registerInvitee` testini
  (`invite-api.test.ts`) kaçırdı → Dalga B tur 0 reddi. Doğru arama: `grep -rln "Hesap Oluştur" e2e/` ve `grep -rln registerInvitee tests/`.
- **RLS açık her yeni tablo iki bekçi nesnesi taşır** (`mfa_aal2_kapisi` restrictive + `destek_yazma_bekci`); 66 #11 / 90 #53
  kör-tarama bekçileri onlarsız kırmızı. Plan küresel kısıtına yazıldı.
- **Grant sızıntısı `throws_ok(…,'42501')` ile ölçülmez:** "grant yok" ve "grant var + RLS yazma politikası yok" aynı kodu üretir →
  `has_table_privilege(...) = false`.
- **zod 4 `z.literal(true)` tuzağı:** çıkarım `true` literal tipi; RHF `defaultValues:false` ile tip çatışması → `boolean().refine`.
- **Entry bütçesi:** login/AuthLayout'a eklenen her şey `lazy` — metin gövdeleri (≈ 12 KB) ayrı chunk'ta kaldı, entry +0,8 KB.
- **Çok kiracılı kapıda "okul metni" gösterilemez:** platform düzeyinde metin + platform = hesap verisinin veri sorumlusu
  ayrımı (spec §0) — G42 raporunun "hazır bileşen" varsayımı yanlıştı.
- **Görsel tur, birim testinin göremediğini gösterir:** altbilgi "·" sarkması ve modal boşluğu 375'te 2 dakikada görüldü.
