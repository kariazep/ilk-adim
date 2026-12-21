// Idempotency-Key altyapısı (teknik-mimari.md §8.10): kritik Edge yazmalarında
// ağ tekrarı, çift tıklama ve React StrictMode çift çağrısına karşı "aynı
// istek = aynı yanıt" güvencesi. `idempotency_keys` tablosu
// (20260803100000_saglamlastirma.sql) client'a TAMAMEN kapalı (RLS açık,
// HİÇ policy yok) — bu yüzden burası yalnız service_role client ile çalışır
// (çağıran EF servis anahtarıyla oluşturduğu client'ı geçirir).
//
// Not: idempotency_keys veri bütünlüğü çözümünün YERİNE GEÇMEZ (§7.1a) —
// mükerrer yazımı fiziksel olarak engelleyen şey DB kısıtlarıdır (kısmi
// unique index'ler, FOR UPDATE). Bu katman yalnız "tekrarlanan aynı isteğe
// tutarlı yanıt" katkısıdır.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';

// İstemci UUID'si — sürüm/varyant bitleri ZORLANMAZ (yalnız 8-4-4-4-12 hex
// deseni), farklı istemci kütüphaneleri (crypto.randomUUID, uuid paketleri vb.)
// arasında taşınabilirlik için.
//
// G41 Kura v2 Görev 11 düzeltme turu 2 (Y1, kontrolör kararı) — bu desen
// KATI KALIR (Görev 11'in ilk turunda BURAYA eklenen isteğe bağlı `:<sayı>`
// soneki GERİ ALINDI): İSTEMCİNİN gönderdiği Idempotency-Key başlığı HER
// ZAMAN ÇIPLAK bir UUID olmalı — ':' içeren HİÇBİR istemci başlığı (yalnız
// manage-lottery'de DEĞİL, `create-organization` dahil TÜM EF'lerde)
// KABUL EDİLMEZ. `manage-lottery`nin `lock` aksiyonunun ihtiyaç duyduğu
// `${key}:${lock_no}` BİLEŞİK SAKLAMA anahtarı artık `withIdempotency`nin
// AYRI `storageKey` parametresiyle taşınır (aşağıda) — istemci doğrulaması
// İLE saklama anahtarı BİLEREK AYRIŞTIRILDI (anahtar UZAYI ayrışması: bir
// istemci KENDİ başlığına ':' yazarak sunucu-türetilmiş bir sonek TAKLİT
// EDEMEZ, çünkü doğrulama HER ZAMAN ham istemci değerine uygulanır).
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidIdempotencyKey(key: string): boolean {
  return UUID_PATTERN.test(key);
}

export interface IdempotentResponse {
  status: number;
  body: Record<string, unknown>;
}

// withIdempotency: `key` biçimi geçersizse RPC'ye HİÇ gidilmez —
// `gecersiz_idempotency_key` (400) döner. Anahtar daha önce görüldüyse
// saklanan yanıt (status + gövde) AYNEN döner — `fn()` TEKRAR ÇALIŞTIRILMAZ,
// hiçbir "cached" işareti EKLENMEZ (istemci için ilk çağrıyla ikinci çağrı
// ayırt edilemez olmalı). Görülmediyse `fn()` çalıştırılır; yalnız BAŞARILI
// (2xx) yanıt kalıcı hale getirilir — başarısız denemeler saklanmaz, aynı
// anahtarla tekrar denenebilir kalır.
//
// Yarış: eşzamanlı iki çağrı aynı anahtarla ikisi de "yok" görüp `fn()`'i
// çalıştırabilir. `key` PRIMARY KEY olduğundan ikinci INSERT unique_violation
// (23505) alır — bu durumda kendi (muhtemelen mükerrer) çalıştırmamızın
// sonucu ATILIR, DB'de GERÇEKTEN saklanan yanıt yeniden okunup o döndürülür.
// Çift-çalıştırmanın etkisi (varsa) asla istemciye YANSITILMAZ.
//
// Org izolasyonu (Final düzeltme turu — Aşama 12 dal-geneli inceleme F2):
// hem ilk okuma hem yarış-okuması `organizationId` VERİLMİŞSE (`create-organization`
// gibi org-öncesi akışlarda null geçilir, o yol filtresiz KALIR — regressionsuz)
// `.eq('organization_id', organizationId)` ile SINIRLANIR. Anahtar başka bir
// org'a ait bir satırda ZATEN VARSA bu iki durumdan biridir: (a) ilk okumada —
// sıradan "önbellek ıskası" sayılır, `fn()` TAZE çalışır (RPC'nin ÜÇ KAPI'sı bu
// org için yeniden devreye girer); (b) yarış-okumasında (insert 23505) — PK
// slotu zaten başka org'un satırı tarafından dolu olduğundan bu org için
// SAKLANAMAZ da; başka org'un yanıtı ASLA döndürülmez, yalnız kendi taze
// `fn()` sonucu (önbelleğe alınmadan) döner.
//
// `storageKey` (G41 Kura v2 Görev 11 düzeltme turu 2, Y1 EKİ) — OPSİYONEL:
// verilmezse `key` İLE AYNIDIR (mevcut TÜM çağıranların davranışı BİREBİR
// KORUNUR). Verilirse DOĞRULAMA yine `key`e (istemcinin ham başlığı) uygulanır
// — YALNIZ okuma/yazma bu FARKLI anahtarla yapılır. `manage-lottery`nin `lock`
// aksiyonu böyle kullanır: istemci başlığı KATI UUID desenine uyar (aksi 400),
// gerçek saklama `${key}:${sunucu_lock_no}` altında olur — istemci KENDİ
// başlığına ':' EKLEYEREK bu soneki asla TAKLİT EDEMEZ (doğrulama HAM değere).
export async function withIdempotency(
  service: SupabaseClient,
  key: string,
  organizationId: string | null,
  fn: () => Promise<IdempotentResponse>,
  storageKey?: string,
): Promise<IdempotentResponse> {
  if (!isValidIdempotencyKey(key)) {
    return { status: 400, body: { error: 'gecersiz_idempotency_key' } };
  }

  const depoAnahtari = storageKey ?? key;

  const selectExisting = () => {
    const query = service.from('idempotency_keys').select('response').eq('key', depoAnahtari);
    return (organizationId !== null ? query.eq('organization_id', organizationId) : query).maybeSingle();
  };

  const { data: existing } = await selectExisting();

  if (existing?.response) {
    const stored = existing.response as IdempotentResponse;
    return { status: stored.status, body: stored.body };
  }

  const result = await fn();

  if (result.status >= 200 && result.status < 300) {
    const { error: insertError } = await service
      .from('idempotency_keys')
      .insert({ key: depoAnahtari, organization_id: organizationId, response: result });

    if (insertError?.code === '23505') {
      const { data: stored } = await selectExisting();
      if (stored?.response) {
        const storedResponse = stored.response as IdempotentResponse;
        return { status: storedResponse.status, body: storedResponse.body };
      }
      // stored yok = anahtar BAŞKA bir org'a ait satırda dolu (org-filtreli
      // okuma 0 satır döndürdü) — o yanıt bu org'a ASLA sızdırılmaz; kendi
      // taze `fn()` sonucu (aşağıda) önbelleğe alınmadan döner.
    }
    // Başka bir insert hatası (örn. geçici bağlantı sorunu) sessizce yutulur:
    // idempotency altyapısının kendi arızası, kullanıcının GERÇEK işlemini
    // (zaten başarıyla tamamlanmış olan `fn()` sonucunu) BOZMAMALI.
  }

  return result;
}
