# G27 · Güvenlik Düzeltmeleri — Tur 3: ORTA — Kapanış Raporu

**Tarih:** 2026-08-18 · **Dal:** `feat/g27-guvenlik-duzeltmeleri` (bu tur: `6e0c817` → `70ba3ef`, 13 commit)
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md` · **Plan:** `docs/plans/27-guvenlik-orta.md`
**Önceki turlar:** `27-guvenlik-kritik.md` (KRİTİK), `27-guvenlik-yuksek.md` (YÜKSEK) — ikisi de kapalı.
**Kapsam:** #6, #8, #10 (+K3) ve YÜKSEK turunun devri **[a]**. Kart akışı: A → (düzeltme turu) →
B → B-EK → C → C-EK; her adım Opus incelemesinden geçti, **nihai onay: açık kod maddesi 0**.

---

## 1. Kapatılan bulgular

| Bulgu | Çözüm | Commit'ler |
|-------|-------|-----------|
| #10 + K3 — `set_updated_at` ve `lottery_shuffle`'da `search_path` sabitsiz | `20260823120000_g27_search_path.sql`: `alter function ... set search_path` (gövde/ACL'e dokunmadan). **`lottery_shuffle` → `public, extensions`** (pgcrypto `digest` bağımlılığı — §3'teki düzeltme turu). Bekçi `77_g27_search_path.sql` plan(4), lottery assert'i sıkılaştırılmış desenle | `6b49fbf` `f571e26` `cef5c3a` |
| [a] — EF `reportError` `exception.value` ham `e.message` taşıyordu | `_shared/redaksiyon.ts` (üçüncü birebir ikiz) + `sentry.ts`'de `value = redakteEt(message).slice(0, 500)` (adlandırılmış sabit). `guvenliCtx`/envelope/imzalar değişmedi; **12 çağrı noktası** tek merkezden düzeldi. İkiz-senkron bekçisi 3 kopyaya genişledi + yeni Sentry kaynak bekçisi (6 assert) | `b78aade` `3012e70` `7faa4b2` |
| #8 — AI serbest metinde sunucu-tarafı PII zorlaması | İki katman: (1) sohbet/resmi-yazı yolları **rapor sonrası G26'da zaten kapanmıştı** (`redakteEt` `index.ts:478,:891`) — bu turda uçtan uca KANITLANDI; (2) **gerçek boşluk bulundu ve kapatıldı**: gelişim raporu istemi `activity_highlights`/`teacher_notes` serbest metinlerini redaksiyonsuz gönderiyordu (kırpma ≠ maskeleme) — `buildDevelopmentPrompt` içinde yalnız bu iki alan `redakteEt`'ten geçiriliyor; yanlış öncüllü bekçi assert'i gerekçesiyle çevrildi | `f5d5d3e` |
| #6 — Turnstile üretimde devre dışı; login/sıfırlamada destek yok | Login + parola sıfırlama ekranlarına **İNERT** captcha (env yokken widget yok, `captchaToken` gönderilmez — davranış bit düzeyinde aynı; `resetPasswordForEmail` desteği tip dosyası kanıtlı `GoTrueClient.d.ts:2118-2121`); `saas-deploy.yml`'e TEK env satırı; iki ekran için env-yok/env-var test dosyaları | `2fa466f` `a50f83d` `9ce4b4f` `a5427af` `70ba3ef` |

## 2. Doğrulama kanıtları

- **pgTAP:** 77 dosya / **3409** assert PASS (76/3405 + 4; scratchpad 55xxx; `config.toml` temiz;
  `pg_proc.proconfig` doğrudan kanıtı: `lottery_shuffle {"search_path=public, extensions"}`,
  `set_updated_at {search_path=public}`; önceden kırılan 16/17/18 kura dosyaları yeşil).
- **vitest:** 189/3324 → **191/3349** (+2 dosya, +25 test) · build ✓ · lint temiz · check:headers ✓ ·
  `dist`'te `service_role` 0.
- **Bundle: 259.94 / 260.00 KB — kalan boşluk 0.06 KB (KRİTİK KISIT, §5 not 6).**
- **CI diff'i tek satır:** `VITE_TURNSTILE_SITE_KEY: ${{ vars.VITE_TURNSTILE_SITE_KEY }}`.
- **Prod (bugünkü durum, salt-okunur):** advisor `function_search_path_mutable` iki fonksiyon için
  hâlâ WARN (beklenen — migration zincirde). Kapanış-sonrası doğrulama: merge+deploy sonrası bu iki
  WARN düşmeli; [a]/#8/#6 için EF+site deploy'u gerekir (§5 not 5). Canlıda kapanma İDDİA EDİLMİYOR.

## 3. Düzeltme turu — kartın hatası, DUR'un işleyişi

Kart A ilk halinde `lottery_shuffle` için `set search_path = public` istedi; Sonnet yerel koşumda
3 kura test dosyasının kırıldığını gördü (`digest()` pgcrypto → `extensions` şemasında), **kart
ilkesi gereği DURDU**, düzeltmeyi kendi başına uygulamadı. Opus hatayı sahiplendi; düzeltme
(`public, extensions` — çağıran `lottery_lock_draw`'ın zaten kullandığı repo deseni) tek commit'le
uygulandı, tam süit yeniden koşuldu. **Ders:** `set search_path` sabitlemesi, fonksiyon gövdesinin
şema bağımlılıkları (`digest`/`gen_random_bytes`/`crypt` → `extensions`) envanterlenmeden yazılmaz.

## 4. Süreç hükümleri (emsal olarak kayda geçti)

- **Sınır üç kez sınandı ve netleşti:** kendi yazdığın testin/dosyanın sözdizimi-biçimi = düzelt
  (ayrı commit + açık beyan) · üründe işlev kırılması = DUR · bekçiyi kendi koduna uydurma,
  **kodunu bekçiye uydur** (CRLF ve bare-referans vakaları).
- **Kart hatası kaydı (dürüstlük):** bu turun iki hatası görev kartlarındaydı, ajanda değil —
  (i) lottery_shuffle search_path'i, (ii) `reportError` sayımının doğrulanmadan "15" taşınması.
- Commit bölme: gelecekte `git add -p` kısmi staging tercih edilir (çalışma ağacı mutasyonsuz).

## 5. Birikmiş notlar (7/7 Opus-teyitli)

1. **`reportError` çağrı sayısı 12'dir** — plandaki "15" yanlıştı, burada düzeltildi.
2. **Üç-kopya konsolidasyonu 🔒 KULLANICI KARARI:** `gizle.ts` + `packages/shared/src/redaksiyon.ts`
   + `_shared/redaksiyon.ts` üç ikiz olarak yaşıyor (bekçili). Tekе indirme dosya silme gerektirir —
   CLAUDE.md gereği ancak kullanıcı onayıyla, ileriki bir görevde.
3. **Yeni EF ikizleri CRLF yazılmalı** — ikiz bekçisi bayt düzeyinde karşılaştırır (LF yazımı
   gerçek bir kırılma yakaladı).
4. **Kaynak-tarama bekçileri bare-referans görmez** — `.map(redakteEt)` yerine açık çağrı
   sözdizimi (`.map((x) => redakteEt(x))`) kullanılmalı.
5. **[a] + #8 + #6 canlıda ancak merge + deploy sonrası etkilidir** (EF'ler `saas-deploy.yml`
   içinde otomatik deploy olur). "Canlıda kapandı" denemez.
6. **Bundle boşluğu 0.06 KB — bir sonraki UI eklemesi bütçeyi büyük olasılıkla aşar.**
   Chunk/lazy stratejisi artık İSİMLİ KARAR MADDESİ olarak kullanıcıya sunulmalı (DÜŞÜK turu
   veya ayrı görev). Not: forgot-password'ün 0 KB eklemesi ÖLÇÜMDÜR; "zaten lazy" mekanizma
   açıklaması doğrulanamadı, iddia edilmiyor.
7. **🔒 Turnstile adım sırası (SIRA KRİTİK):** (1) Cloudflare Turnstile sitesi oluştur → site key +
   secret al · (2) GitHub repo `vars`'a `VITE_TURNSTILE_SITE_KEY` ekle · (3) deploy et (widget'lar
   görünür, henüz zorunlu değil) · (4) **EN SON** Supabase panel → Authentication → Bot and Abuse
   Protection → Turnstile secret ile captcha'yı AÇ. **⚠ (4)'ü (3)'ten önce yapmak canlı girişi
   `captcha_failed` ile KIRAR.**

## 6. Durum ve sonraki adım

Bu tur "zincire eklendi" durumundadır — canlıda kapanma yok (merge+deploy bekliyor; K1 hotfix
beklemede, KRİTİK delik canlı durumu `27-guvenlik-kritik.md` §3c). Push/PR yapılmadı. Duruldu:

- **DÜŞÜK turu KULLANICI ONAYINDA:** #11 (`file_size_limit` eksikleri), #12 (EF CORS daraltma),
  #13 (`npm audit fix`) + **[b] ham `throw new Error(error.message)` yüzeyi — kart 38 dosya /
  188 nokta gerçek rakamıyla açılmalı** + **bundle chunk/lazy stratejisi** (0.06 KB boşluk
  nedeniyle aciliyet kazandı; kullanıcı kararı gerektirir).
- Önceki turların bekleyen 🔒 adımları geçerliliğini korur (panel parola politikası + leaked
  protection; deploy sonrası DSN host teyidi; merge günü `storage.objects` sorgusu).

## Kapsam dışı bulgular

Turun kapsam dışı bulguları §5'e işlendi (12 sayımı, konsolidasyon, bundle kırılganlığı);
düzeltme yapılmadı, yalnız kayıt.
