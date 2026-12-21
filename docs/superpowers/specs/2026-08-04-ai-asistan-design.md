# AI Asistan Tasarımı — Aşama 14 (Hafta 16)

Onay: kullanıcı, 2026-08-04. Bağlayıcı çerçeve: teknik-mimari.md §14 W16, ekran #29
(`/assistant`), §6.4 (`ai` bayrağı — pro + trial), §8.9 (`assistant:{org_id}` gün limiti),
§16 (KVKK kısıtları), §17 (anahtar client'a sızamaz). Kabul ölçütü: **duyuru metni
taslağı ürettirilebiliyor.**

## Kullanıcı kararları (2026-08-04)

- **Sağlayıcı: Gemini** (doküman-uyumlu; AI Studio ücretsiz anahtarı; anahtar YALNIZ
  sunucuda). Model varsayılanı `gemini-3.6-flash`, `GEMINI_MODEL` env ile değiştirilebilir.
- **Günlük limitler: trial 20 · pro 100** (enterprise 100; starter'da `ai` bayrağı zaten
  kapalı). Ücretsiz Gemini kotası anahtar-başına toplam olduğundan temkinli sayılar;
  artırma = seed/migration.
- **Yaklaşım: akışsız (non-streaming) sohbet proxy'si** — streaming (SSE) YAGNI ile
  elendi; sohbetsiz form dokümanla ("sohbet arayüzü") çeliştiği için elendi.

## 1) Veri modeli

- `plans` tablosuna kolon: `ai_daily_limit int` (trial=20, pro=100, enterprise=100,
  starter=null). Gerekçe: sayısal limitler `max_children/max_staff` KOLON desenini izler;
  boolean `plans.features` kataloğu kirletilmez. Dokümandaki "limit plans.features
  üzerinden" cümlesi bu karara göre düzeltilir (§19 karar satırı).
- Yeni tablo YOK. Oran sınırı altyapısı Aşama 12'nin `rate_limits` + `rate_limit_hit`
  DEFINER RPC'sidir (pencere: 86400 sn sabit-pencere).
- Sohbet geçmişi SAKLANMAZ (client state; #29 kararı — YAGNI + KVKK yüzeyi).

## 2) `ai-assistant` Edge Function

Sıra (KRİTİK — sayaç Gemini'den ÖNCE artar; anahtarsız ortamda bile 429 zinciri
kanıtlanabilir):

1. **ÜÇ KAPI:** `yetkisiz` (owner/admin — user-JWT client'la `organization_members`
   üzerinden; EF-seviyesi kontrol + istemci `can()` yalnız UX) → `abonelik_yok`
   (aktif/trialing subscription FOUND) → `ozellik_yok` (`effectiveFeatures.ai` —
   subscriptions→plans join + feature_overrides birleşimi).
2. **Limit okuma:** aynı join'den `plans.ai_daily_limit`; null → `ozellik_yok`
   (savunmacı: bayrak açık ama limit tanımsızsa kapalı say — fail-closed).
3. **Oran sınırı:** `assertRate(service, \`assistant:${orgId}\`, limit, 86400)` →
   aşımda `hiz_siniri` (429).
4. **Girdi doğrulama** (kapılardan sonra): gövde `{ organization_id, messages }`;
   `messages: Array<{role:'user'|'model', text:string}>`, 1..10 eleman, toplam metin
   ≤ 8000 karakter, son eleman role='user'; ihlal → `gecersiz_girdi` (400).
5. **Gemini çağrısı:** `generateContent` (REST, `GEMINI_API_KEY` — Supabase secret;
   yerelde `supabase/functions/.env`, git'e girmez), 10 sn AbortController;
   `systemInstruction` EF'te sabit Türkçe metin: anaokulu yönetim asistanı rolü +
   "çocuk/veli kişisel verisi paylaşımını nazikçe reddet ve hatırlat" yönergesi.
   Hata/zaman aşımı/anahtar-yok → `saglayici_hatasi` (503). Yanıt filtrelenmişse
   (safety block) → `saglayici_hatasi` yerine `icerik_engellendi` (422) — istemci
   ayrı mesaj gösterir.
6. **Yanıt:** `{ data: { text, remaining } }` — `remaining` = limit − bugünkü sayaç
   (rate_limits satırından; assertRate dönüşü/ek okuma).

Hata sözleşmesi (EF eşlemesi): `yetkisiz→401 · gecersiz_girdi→400 · abonelik_yok/
ozellik_yok→402 · icerik_engellendi→422 · hiz_siniri→429 · saglayici_hatasi→503 ·
bilinmeyen→500`. Genel catch → `reportError` (Aşama 13 Sentry sarmalayıcısı).

## 3) `/assistant` ekranı (#29)

- Lazy rota; sidebar'da yeni "Asistan" linki (owner+admin — `can()` kalıbı; eager
  maliyet yalnız link+ikon; bundle marjı ~2.0KB — sıkı takip, `check:bundle` her görevde).
- Feature kapısı: `orgFeaturesQueryOptions` → `ai` false ise "Paket yükselt" EmptyState
  (veri/EF çağrısı atılmaz — fees kalıbı).
- Sohbet: balon listesi (kullanıcı sağ/asistan sol; `role:'model'` = asistan), client
  state (`useState` — sayfadan çıkınca gider; ekranda küçük "geçmiş saklanmaz" notu).
- Girdi: textarea — Enter=gönder, Shift+Enter=yeni satır; gönderim sırasında disabled +
  spinner balonu.
- 3 kısayol çipi (#29 kullanım örnekleri): "Duyuru taslağı" · "Veli mesajı önerisi" ·
  "Gözlem notu düzeltme" — tıklanınca textarea'ya hazır başlangıç kalıbı yazar
  (metinler messages.ts'te).
- Kalan hak rozeti: son yanıttaki `remaining` (ilk yüklemede gösterilmez — ilk
  yanıtla gelir; `remaining=0` sonrası girdi disabled + hiz_siniri metni).
- Kalıcı KVKK uyarısı (Alert/EmptyState değil — ince bilgi şeridi): "Çocuk ve veli
  kişisel verilerini yazma; yazdığın her şey yapay zekâ sağlayıcısına gider" (§16).
- 4 durum: yetkisiz (rol) / ozellikYok (paket) / hata (EF hataları messages
  eşlemesiyle balon-altı hata satırı) / boş (karşılama mesajı + çipler).
- Metinler `features/assistant/messages.ts`; `AI_METIN` yalnız lazy chunk'ta
  (SUBSCRIPTION_METIN bölme dersi).

## 4) Test ve kanıt

- **pgTAP:** `ai_daily_limit` kolonu + seed değerleri (trial 20/pro 100/enterprise 100/
  starter null) + mevcut 719 setin yeşil kalması.
- **vitest:** ekran 4 durum + gönder akışı (api mock: text+remaining) + çipler +
  remaining=0 kilidi + hata eşlemeleri; `features/assistant/api.ts` parametre testi
  (ev deseni).
- **Canlı kanıt (EF):** ÜÇ KAPI curl matrisi (teacher 401 · starter org 402 ·
  geçersiz gövde 400) + ANAHTARSIZ ortamda limit zinciri (trial org, 20×503
  saglayici_hatasi + 21.'de 429 hiz_siniri — sayaç-önce tasarımının kanıtı) +
  GERÇEK anahtarla duyuru taslağı üretimi (kabul ölçütü; 🔒 anahtar kullanıcıdan).
- **E2E:** yeni spec EKLENMEZ (§12.3 dakika disiplini); kabul canlı script kanıtıyla.

## 5) 🔒 Kullanıcı adımı

- aistudio.google.com → ücretsiz API anahtarı → bana yapıştırır; ben: prod'a
  `supabase secrets set GEMINI_API_KEY=…`, yerele `supabase/functions/.env`
  (git-ignored). Anahtar repoya/istemciye ASLA girmez (§17).

## 6) Doküman güncellemeleri (kapanış görevi)

- §8.9 `assistant:{org_id}` satırı → TAMAMLANDI + somut limitler.
- §19 karar satırı: Gemini teyidi (2026-08-04) + trial 20/pro 100 + `ai_daily_limit`
  KOLON kararı ("plans.features üzerinden" cümlesinin düzeltilmesi) + akışsız yaklaşım.
- #29 kartına uygulama notları (remaining rozeti, icerik_engellendi, geçmiş-saklanmaz
  notu); §14 W16 satırı TAMAMLANDI.

## Kapsam dışı (YAGNI)

Streaming · sohbet geçmişi kalıcılığı · çoklu-sohbet sekmeleri · dosya/görsel girdisi ·
teacher erişimi · prompt şablon yönetim ekranı · kullanım istatistik paneli.
