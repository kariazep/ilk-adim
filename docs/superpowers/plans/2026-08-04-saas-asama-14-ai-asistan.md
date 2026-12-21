# Aşama 14 — AI Asistan Uygulama Planı (Hafta 16)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Onaylı spec'i (docs/superpowers/specs/2026-08-04-ai-asistan-design.md)
uygulamak — `plans.ai_daily_limit` + `ai-assistant` EF (Gemini proxy, sayaç-önce) +
`/assistant` sohbet ekranı + kabul kanıtı ve kapanış.

**Architecture:** Akışsız (non-streaming) proxy: istemci konuşmayı state'te taşır,
EF her istekte ÜÇ KAPI → limit → oran sayacı → doğrulama → Gemini sırasını koşar.
Anahtar yalnız sunucuda; geçmiş saklanmaz; tüm yerleşik desenler (fees EF iskeleti,
assertRate, reportError, messages.ts, lazy rota) aynen kullanılır.

**Tech Stack:** Mevcut yığın; YENİ bağımlılık YOK (Gemini REST'e ham fetch).

## Global Kısıtlar

- Bağlayıcı spec: `docs/superpowers/specs/2026-08-04-ai-asistan-design.md` — değerler
  HARFİYEN: trial 20 · pro 100 · enterprise 100 · starter null; model varsayılanı
  `gemini-3.6-flash` (`GEMINI_MODEL` env); zaman aşımı 10 sn; messages 1..10 eleman,
  toplam ≤8000 karakter, son eleman role='user'; pencere 86400 sn.
- Hata sözleşmesi: `yetkisiz→401 · gecersiz_girdi→400 · abonelik_yok/ozellik_yok→402 ·
  icerik_engellendi→422 · hiz_siniri→429 · saglayici_hatasi→503 · bilinmeyen→500`;
  RPC/EF Türkçe snake_case literal, kullanıcı metni İSTEMCİDE messages.ts.
- ÜÇ KAPI sırası + cast/doğrulama kapılardan SONRA; sayaç Gemini çağrısından ÖNCE artar.
- `GEMINI_API_KEY` repoya/istemciye ASLA girmez (§17): prod = Supabase secret,
  yerel = `supabase/functions/.env` (git-ignored — doğrula).
- TS strict, `any` yasak; ham hex/px/`dark:` yasak; ekranda yalnız components/ui;
  4 durum; metinler `features/assistant/messages.ts` (yalnız lazy chunk — eager'a sızma).
- Bundle ≤250KB (marj ~2.0KB!) — her UI görevinde `check:bundle`; E2E'ye yeni spec
  EKLENMEZ (§12.3).
- Commit'ler Türkçe Conventional (feat/fix/docs/test/refactor/chore) + trailer
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`; aşama içinde yalnız yerel commit.
- Doğrulama zinciri (her görevde ilgili kısmı): `npx supabase db reset && npx supabase
  test db` (719+) → apps/web `npm run lint && npm run typecheck && npm run test` (1372+)
  → `npm run build && npm run check:bundle && npm run check:headers`.

---

### Görev 1: `plans.ai_daily_limit` migration + pgTAP

**Files:**
- Create: `supabase/migrations/20260805100000_ai_daily_limit.sql`
- Create: `supabase/tests/database/26_ai_daily_limit.sql`

**Interfaces:**
- Produces: `plans.ai_daily_limit int` kolonu; seed değerleri: trial=20, pro=100,
  enterprise=100, starter=NULL. Görev 2 bu kolonu subscriptions→plans join'iyle okur.

Gereksinimler: `alter table plans add column ai_daily_limit int;` + mevcut satırlara
`update` (code bazlı — trial/pro/enterprise/starter); kolon yorumu (günlük asistan
istek limiti; null = özellik kapalı say — fail-closed, spec §2.2); yeni tablo/RLS/grant
değişikliği YOK (plans mevcut politika/grant'ıyla kalır — `is_active` RLS'i kolonu da
kapsar; kolon hassas değil). pgTAP: kolon varlığı/tipi + 4 plan satırının değerleri +
`anon` SELECT'inin kolonu okuyabildiği (plans herkese-okunur bilinçli — Aşama 13 §6.1
notu) → ~6 test; `select plan(N)` doğru. TDD: önce pgTAP yaz (kolon yokken KIRMIZI) →
migration → YEŞİL → tam koşu 719+N → commit.

---

### Görev 2: `ai-assistant` Edge Function (Gemini proxy)

**Files:**
- Create: `supabase/functions/ai-assistant/index.ts`
- Modify: `supabase/config.toml` (gerekirse — verify_jwt varsayılan AÇIK kalır; bu EF
  auth İSTER, blok eklenmez)

**Interfaces:**
- Consumes: Görev 1 `plans.ai_daily_limit`; mevcut `_shared/{cors,rate-limit,sentry}.ts`
  (`assertRate(service, key, limit, windowSec)` — `rate_limit_hit` RPC'si count döner);
  `effectiveFeatures` mantığı (fees EF'indeki subscriptions→plans+overrides okuma kalıbı).
- Produces: `POST /functions/v1/ai-assistant` gövde `{ organization_id: string,
  messages: Array<{role:'user'|'model', text:string}> }` → `200 { data: { text: string,
  remaining: number } }`; hata gövdesi `{ error: <literal> }` (Global Kısıtlar tablosu).
  Görev 3'ün api.ts'i bu sözleşmeyi çağırır.

Gereksinimler (spec §2 sırası AYNEN):
1. user-JWT client (Authorization geçişli) — `organization_members`'tan rol:
   owner/admin değil → `yetkisiz`.
2. Aktif/trialing subscription + `plans(features, ai_daily_limit)` +
   `feature_overrides` tek sorguda; yoksa `abonelik_yok`; `effectiveFeatures.ai`
   false → `ozellik_yok`; `ai_daily_limit` null → `ozellik_yok` (fail-closed).
3. `assertRate(service, \`assistant:${orgId}\`, limit, 86400)` — service client yalnız
   burada (fees/manage-lottery kalıbı). `rate_limit_hit` dönüş sayacından
   `remaining = max(0, limit - count)` hesapla (429 fırlatmadan önceki artış dahil).
4. Girdi doğrulama (kapılardan SONRA): messages dizisi 1..10; her eleman
   `{role:'user'|'model', text:string}`; toplam text uzunluğu ≤8000; son eleman
   role='user'; ihlal → `gecersiz_girdi`.
5. Gemini REST: `POST https://generativelanguage.googleapis.com/v1beta/models/
   ${model}:generateContent?key=${key}` — `model = Deno.env.get('GEMINI_MODEL') ??
   'gemini-3.6-flash'`, `key = Deno.env.get('GEMINI_API_KEY')` (yoksa →
   `saglayici_hatasi`); gövde: `systemInstruction` (sabit Türkçe metin: anaokulu
   yönetim asistanı rolü, kısa-net Türkçe yanıt, çocuk/veli kişisel verisi paylaşımını
   nazikçe reddet-ve-hatırlat) + `contents` (messages → {role, parts:[{text}]});
   10 sn AbortController; ağ/HTTP hatası → `saglayici_hatasi`; yanıt
   `promptFeedback.blockReason` veya boş candidates/finishReason=SAFETY →
   `icerik_engellendi`; normal → `candidates[0].content.parts[].text` birleşimi.
6. Genel catch → `reportError(e, {function:'ai-assistant'})` + `bilinmeyen` 500.
CORS: mevcut ortak başlıklar. KANIT (canlı, `functions serve`, ANAHTARSIZ):
(i) teacher token → 401 yetkisiz; (ii) starter org owner → 402 ozellik_yok;
(iii) bozuk gövde (messages boş / son eleman model / 8001 karakter) → 400 ×3;
(iv) trial org: 20 istek → hepsi 503 saglayici_hatasi (sayaç arttı) + 21. → 429
hiz_siniri (SAYAÇ-ÖNCE tasarımının kanıtı); rate_limits satırı psql'le gösterilir.
EF Deno'dur — vitest yok; kanıtlar rapora.

---

### Görev 3: `/assistant` ekranı + sidebar + messages

**Files:**
- Create: `apps/web/src/features/assistant/{api.ts,messages.ts}`
- Create: `apps/web/src/routes/assistant.tsx`
- Modify: `apps/web/src/routes/router.tsx` (lazy rota `/assistant`),
  `apps/web/src/components/layout/sidebar.tsx` ("Asistan" — owner+admin),
  `packages/shared/src/permissions.ts` (`'assistant.use': ['owner','admin']`)
- Test: `apps/web/tests/routes/assistant.test.tsx`,
  `apps/web/tests/features/assistant-api.test.ts`

**Interfaces:**
- Consumes: Görev 2 sözleşmesi (`supabase.functions.invoke('ai-assistant', { body })`
  → `{ data: { text, remaining } }` / hata literal'leri); `orgFeaturesQueryOptions`
  (`.ai` bayrağı); `useOrganization`; components/ui.
- Produces: `sendAssistantMessage(orgId: string, messages: ChatMessage[]):
  Promise<{ text: string; remaining: number }>`; `ChatMessage = { role: 'user'|'model';
  text: string }`; `mapAssistantError(e): string` (messages sözlüğünden).

Gereksinimler (spec §3 AYNEN): balon listesi (user sağ/model sol; mevcut Card/token
kalıpları) · textarea Enter=gönder, Shift+Enter=satır, gönderimde disabled+spinner
balonu · 3 kısayol çipi (metinleri messages.ts'te: duyuru taslağı / veli mesajı /
gözlem notu düzeltme — tıklayınca textarea'ya kalıp yazar) · kalan-hak rozeti (son
yanıttan; `remaining===0` → girdi disabled + hiz_siniri metni) · kalıcı KVKK bilgi
şeridi ("Çocuk ve veli kişisel verilerini yazma; yazdıkların yapay zekâ sağlayıcısına
gider") · "geçmiş sayfa kapanınca silinir" notu · istemci konuşmayı EF'e SON 10
mesajla gönderir (eskileri kırpar — EF sınırıyla uyum) · 4 durum: yetkisiz
(`can('assistant.use')` değil) / ozellikYok (`.ai` false — veri/EF çağrısı ATILMAZ,
fees kalıbı) / hata (balon-altı hata satırı, mapAssistantError) / boş (karşılama +
çipler). Vitest: api parametre testi (ev deseni — invoke gövdesi + hata eşleme
tablosu: 401→yetkisiz metni, 402 ozellik_yok, 422 icerik_engellendi, 429 hiz_siniri,
503 saglayici_hatasi) + ekran testleri (4 durum, gönder akışı [mock: text+remaining],
çip tıklaması textarea'yı doldurur, remaining=0 kilidi, son-10 kırpması). RED-first.
Bundle: rota lazy; eager yalnız sidebar linki+permission — `check:bundle` ERKEN
(≤250KB ŞART; aşarsa çözümü kanıtla).

---

### Görev 4: Kabul kanıtı + doküman senkronu + kapanış

**Files:**
- Modify: `teknik-mimari.md` (§8.9 assistant satırı TAMAMLANDI + somut limitler;
  §19 karar satırları [Gemini teyidi 2026-08-04 · trial 20/pro 100 · `ai_daily_limit`
  KOLON kararı — "plans.features üzerinden" cümlesi düzeltilir · akışsız yaklaşım];
  #29 kartına uygulama notları [remaining rozeti, icerik_engellendi, son-10 kırpma];
  §14 W16 satırı TAMAMLANDI; §6.3/§11.2 gerekli küçük dokunuşlar)
- (kontrolör adımı: 🔒 GEMINI_API_KEY — prod `supabase secrets set` + yerel
  `supabase/functions/.env`)

Gereksinimler: (1) 🔒 anahtar kontrolörden hazır gelir — YEREL `.env`'e koy
(`git check-ignore` ile doğrula), `functions serve` yeniden başlat; (2) KABUL KANITI
canlı: trial org + gerçek anahtar → çipten "Duyuru taslağı" akışı — curl DEĞİL gerçek
UI (Playwright scratchpad scripti; e2e/'ye spec EKLENMEZ): mesaj gönder → asistan
balonunda Türkçe duyuru taslağı + remaining rozeti düşer — çıktı/DOM assert rapora;
ardından `icerik_engellendi`/hata yolu için anahtarı geçici boz → 503 metni balon-altı
görünür → geri al; (3) doküman senkronu (yukarıdaki liste — yanlış TAMAMLANDI yok,
🔒 uptime/SMTP borçları AÇIK kalır); (4) kapanış kapıları: db reset + pgTAP (725±) +
lint/typecheck/vitest (1372+N) + build+bundle+headers + E2E 3/3 (regresyon) —
hepsi raporda; toplu push + PR kontrolörün işi.

---

## Self-Review Notları

- Spec kapsaması: §1→G1 · §2→G2 · §3→G3 · §4 test/kanıt→G2(canlı)+G3(vitest)+G4(kabul) ·
  §5 anahtar→G4 · §6 doküman→G4. BOŞLUK YOK; kapsam-dışı listesi plana taşınmadı (YAGNI).
- Tip tutarlılığı: `ChatMessage`/`sendAssistantMessage`/`remaining` G2 sözleşmesi ↔ G3
  imzaları eşleşiyor; hata literalleri Global Kısıtlar tablosuyla tekil.
- `icerik_engellendi` 422 yeni literal — hem EF (G2) hem messages (G3) hem doküman
  (G4) kapsıyor.
