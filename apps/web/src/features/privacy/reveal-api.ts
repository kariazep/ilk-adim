import { supabase } from '../../lib/supabase';

// features/privacy/reveal-api.ts — G26 Bölüm 2 Görev S5: MaskeliDeger
// bileşeninin "Göster" aksiyonu için ince RPC sarmalayıcısı. `features/
// privacy/api.ts`/`PRIVACY_METIN` gibi KVKK modülleri BİLİNÇLİ OLARAK İTHAL EDİLMEZ —
// o modüller features/privacy dışında da tüketilir (children, lottery, guardians, data-export, ayarlar);
// amaç: MaskeliDeger'i kullanan ekranların (children, guardians, staff) chunk'larına sürüklenmemeleri
// (bundle bütçesi, teknik-mimari §10.4b; PRIVACY_METIN ölçüm 2026-10-06: giriş paketinde değil, ayrı messages chunk'ında).
// (G26 Bölüm 4 Görev 7 (M5) — bu yorum ÖNCEDEN artık kaldırılmış bir
// istemci-taraflı "aktif metin sürümü" sabitini anıyordu; aktif sürüm
// Bölüm 4 Görev 2'den beri sunucuda `legal_texts`'ten okunur — atıf
// güncellendi, KOD DEĞİŞMEDİ.) Bu dosya `log_pii_view`
// DEFINER RPC'sini (20260818130000_g26_maskeleme_log.sql) TÜKETİR — YENİ
// bir yazma yolu AÇMAZ, RPC zaten `audit_log`'a 'pii.viewed' aksiyonuyla
// (entity_type + entity_id + field) yazıyor.
//
// ⚠ `log_pii_view` `returns void` — bu sarmalayıcı hiçbir veri TAŞIMAZ/
// DÖNDÜRMEZ (features/drivers/api.ts `revealDriverNationalId` uyarı yorumu kalıbı AYNEN): açığa çıkan
// asıl DEĞER burada değil, çağıranın (MaskeliDeger tüketicisinin) elinde
// zaten hazır bulunur — bu fonksiyonun tek işi "şu alanı gördüm" niyetini
// denetlenebilir şekilde kaydetmektir. Dönen/işlenen hiçbir şey console/
// localStorage/panoya YAZILMAZ, bu sarmalayıcı İKİNCİ bir iz
// BIRAKMAZ.

// G80 K8 — katalog `guardian` entity'sini ve `contact_phone` alanını da
// kapsayacak şekilde genişletildi (`/guardians` ekranı, `log_pii_view`
// migration `20260923160000_g80_pii_katalog_veli_kisi.sql` ile BİREBİR).
export type PiiEntityType = 'child' | 'staff_member' | 'guardian';
export type PiiField = 'guardian_phone' | 'guardian_email' | 'phone' | 'email' | 'contact_phone';

export async function logPiiView(
  orgId: string,
  entityType: PiiEntityType,
  entityId: string,
  field: PiiField,
): Promise<void> {
  const { error } = await supabase.rpc('log_pii_view', {
    p_org: orgId,
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_field: field,
  });
  if (error) throw new Error(error.message);
}
