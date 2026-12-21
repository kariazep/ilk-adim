// supabase/functions/_shared/cors.ts — G27 DÜŞÜK turu Faz 3: paylaşımlı CORS
// origin-allowlist modülü. Kaynak: docs/audit/09-guvenlik-denetimi.md §1
// bulgu #12 (DÜŞÜK).
//
// KÖK NEDEN: 18 Edge Function'ın HER BİRİ, ACAO alanı için HERKESE açık
// joker karakter döndüren birebir aynı bir başlık satırını kendi dosyasında
// tekrarlıyordu — ortak bir modül YOKTU. Kimlik doğrulaması `Authorization`
// başlığıyla yapıldığından
// (çerez YOK) bu CSRF'e DÖNÜŞMEZ (09 raporu §1 #12 "Sömürü senaryosu"
// sütunu) — bu bir daraltma, kritik bir açık kapatma değil; savunma
// derinliği.
//
// KEŞİF DÜZELTMESİ (bu tur, envanterle çürütüldü): önceki bir keşif ajanı
// "OPTIONS preflight handler bulunamadı" iddia etmişti — bu YANLIŞTIR.
// 18/18 EF'in TAMAMINDA `if (req.method === 'OPTIONS') return new
// Response('ok', { headers: corsHeaders });` satırı zaten mevcut (envanter
// kanıtı G27 Faz 3 kartının bitiş raporunda dosya:satır tablosuyla
// belgelenmiştir). Bu modül o satırı SİLMEZ/DEĞİŞTİRMEZ — yalnız EF'in
// KENDİ `corsHeaders` nesnesinden `Access-Control-Allow-Origin` alanı
// çıkarılır (`Access-Control-Allow-Headers` YERİNDE kalır) ve gerçek origin
// değeri, isteğin SINIRINDA (`Deno.serve` sarmalayıcısında) `corsUygula` ile
// eklenir — bkz. aşağıda.
//
// AŞAMA 2 (D3 Aşama 2, Opus hükmü) — `corsUygula`: pilot turdaki (Aşama 1,
// yalnız sağlık ucu programı [silindi (Y3-3)]) closure yaklaşımı `json()`'ı `Deno.serve` gövdesinin
// İÇİNE taşıyordu; bu yalnız `json()`'ın TEK bir yerden (doğrudan
// `Deno.serve` gövdesi) çağrıldığı EF'lerde işliyordu. 18 EF'in 9'unda
// (yazı taslağı programı [silindi (Y3-5a)], `manage-media`, `manage-child-documents`, `manage-driver-
// documents`, `manage-guardian-documents`, `manage-bulletin-photos`,
// `manage-attendance-alerts`, `manage-mfa` [silindi (Y3-4a)], `lottery-report`) `json()`
// MODÜL seviyesinde tanımlı `handleXxx` fonksiyonlarından da çağrılıyor —
// closure bu 9'da UYGULANAMAZDI (kardeş kapsam). `corsUygula` bu ayrımı
// TAMAMEN ORTADAN KALDIRIR: EF'in İÇ mantığına (json(), handleXxx,
// OPTIONS satırı, çağrı yerleri) HİÇ dokunulmaz — yalnız `Deno.serve`'in
// TEK ÇIKIŞ noktası (geri çağrının döndürdüğü `Response`) sarmalanır.
// MUTASYON DEĞİL, YENİDEN KURMA (Opus hükmü, bilinçli tercih): gelen
// `Response`'un `body`/`status`/`statusText`'i KORUNARAK yeni bir `Headers`
// nesnesine EF'in kendi başlıkları + origin/Vary birleştirilir, TAZE bir
// `Response` döner — bazı Deno/Fetch API bağlamlarında (ör. belirli
// runtime'ların "guarded" `Headers`) gelen yanıtın `.headers`'ı salt-okunur
// olabilir; yeniden kurmak bu belirsizliğe bağımlı KALMAZ, HER ZAMAN
// güvenle çalışır.
//
// TASARIM (Y7-8, kart G5):
//   - Tek kabul edilen kaynak masaüstü uygulamasının kökenidir
//     (`UYGULAMA_KOKENI`; `apps/desktop/src/ana/kurallar/sema.ts` içindeki
//     aynı adlı sabitle aynı değer, eşitliği `ef-cors-guard` ölçer). Silinen
//     web sitesinin kökeni, Vite geliştirme sunucusu (`5173`) ve
//     `CORS_EK_ORIGIN` genişlemesi kalktı; `'*'` gibi HERKESİ kabul eden bir
//     davranışa asla düşülmez. Masaüstü ağ geçidi bu başlığı zaten düşürüp
//     kendisininkini yazar; bu modül tek başına da yalnız uygulama kökenine
//     izin verir.
//   - Modül kapsamında değişken durum YOKTUR (yalnız sabit): Deno'da
//     eşzamanlı istekler AYNI modül örneğini paylaşır.
//   - `Vary: Origin` KALIR: yanıtın `Access-Control-Allow-Origin`'i bir
//     köken değeri taşıdığından ara önbelleklere yanıtın `Origin`'e göre
//     ayrıştığını bildirir (RFC 7231 §7.1.4).
//   - `Access-Control-Allow-Headers` BU MODÜLE DAHİL DEĞİLDİR: 18 EF'in
//     16'sı `'authorization, x-client-info, apikey, content-type'`, 2'si
//     (`create-organization`, `manage-lottery`) `idempotency-key` EKLENMİŞ
//     genişletilmiş bir liste taşıyor — her EF KENDİ mevcut değerini
//     BİREBİR korur, bu modül yalnız origin doğrulamasını merkezîleştirir.
//
// Bu dosya CRLF satır sonlarıyla yazılır (ORTA turu dersi — o tarihte
// maskeleme ikizinin CRLF/LF bekçi-kırılması [ikiz silindi (Y3-5b)],
// docs/audit/27-guvenlik-orta.md §4 not 3).

const UYGULAMA_KOKENI = 'app://ilkadim';

// İsteğin `Origin` başlığına bakılmaz: tek izinli köken sabittir.
export function corsBasliklari(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': UYGULAMA_KOKENI,
    'Vary': 'Origin',
  };
}

// Sınır sarmalayıcısı (D3 Aşama 2, Opus hükmü) — `Deno.serve(async (req) =>
// corsUygula(await handleRequest(req), req));` kalıbıyla HER EF'in TEK ÇIKIŞ
// noktasında kullanılır. EF'in kendi `corsHeaders`'ından `Access-Control-
// Allow-Origin` ÇIKARILDIĞINDAN (yalnız `Access-Control-Allow-Headers`
// kalır), `json()`/`handleXxx`/OPTIONS satırının ürettiği yanıtların HİÇBİRİ
// origin/Vary taşımaz — bu fonksiyon o eksik iki başlığı gerçek `Response`
// oluşturulduktan SONRA, isteğin SINIRINDA ekler. `yanit.body` bir
// `ReadableStream`'dir; bu noktaya kadar hiçbir yerde OKUNMADIĞINDAN (EF
// gövdesi `yanit`'i döndürür döndürmez BURAYA gelir) yeni `Response`'a
// güvenle aktarılabilir. İmza (`_istek` dahil) 15 programın çağrısı
// değişmesin diye korunur (Y7-8).
export function corsUygula(yanit: Response, _istek: Request): Response {
  const basliklar = new Headers(yanit.headers);
  for (const [ad, deger] of Object.entries(corsBasliklari())) basliklar.set(ad, deger);
  return new Response(yanit.body, { status: yanit.status, statusText: yanit.statusText, headers: basliklar });
}
