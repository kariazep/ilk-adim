import { supabase } from '../../lib/supabase';

// features/notifications/api.ts — G30 Faz 2: topbar bildirim zilinin
// (components/layout/notification-bell.tsx) TEK veri kaynağı.
// `get_pending_counts` (20260825100000_g30_bildirim_sayaclari.sql) jsonb döner.
// Zil kataloğu (features/notifications/satir-katalogu.ts `satirTanimlariniOlustur`)
// kurucu ve yönetici içindir. RPC'nin owner/admin dalı 7 anahtar döndürür (mazeret,
// izin, uyari, geciken_fatura, bayat_riza, eksik_evrak, gorusme_takip [Y4-2]); tip ve
// katalogla birebir eşleşir. Veli dalı ve üç veli anahtarı Y4-10'da, öğretmen ve
// muhasebe dalları Y5-3'te kalktı (yönetici olmayan çağıran boş nesne alır).
// Yine de TÜM alanlar opsiyoneldir — eksik anahtar "bu kalem YOK"
// demektir, `0` DEĞİL (RPC'nin kendi sözleşmesi: dönmeyen anahtar hiç yoktur).
//
// notification-bell.tsx AppShell'in DOĞRUDAN parçasıdır (Topbar → lazy
// DEĞİL) — bu dosya bilerek YALNIZ `lib/supabase`'i import eder (features/
// bulletins/unread.ts başlık yorumundaki AYNI "yaprak modül" gerekçesi): tek
// bir RPC çağrısından ibaret olduğundan burada zaten ayrıca bir "ağır komşu
// modül" yok, ama disiplin AYNI kalır — react-query/@shared/* buraya SIZMAZ.
export interface PendingCounts {
  mazeret?: number;
  izin?: number;
  uyari?: number;
  geciken_fatura?: number;
  bayat_riza?: number;
  // G45 Faz 3 — Faz 1'in get_pending_counts'a eklediği sayaç (20260903180000).
  // ⚠ Bu sayaç ÇOCUK sayar, belge DEĞİL (`count(distinct r.id)`, 20260903180000_g45_sayac_ve_kayit.sql:322) — etiket buna
  // göre yazılır (E28).
  eksik_evrak?: number;
  // Y4-2 — get_pending_counts'un owner/admin dalına eklenen anahtar: takip günü bugün ya da daha önce
  // olan, "Takip tamamlandı" işaretlenmemiş görüşme notu sayısı (guardian_meeting_notes).
  gorusme_takip?: number;
}

export const notificationKeys = {
  pending: (orgId: string, locationId: string | null) =>
    ['org', orgId, 'pending-counts', locationId ?? 'tum'] as const,
};

// p_location: RPC'nin `null` = org-geneli sözleşmesi AYNEN (useLocations'ın
// `'all'` sentineli burada `null`'a çevrilir — çağıran, hooks/use-locations.tsx
// başlıklı bileşenin işidir, bu fonksiyon yalnız uuid|null kabul eder).
export async function fetchPendingCounts(orgId: string, locationId: string | null): Promise<PendingCounts> {
  const { data, error } = await supabase.rpc('get_pending_counts', {
    p_org: orgId,
    p_location: locationId,
  });
  if (error) throw new Error(error.message);
  return (data ?? {}) as PendingCounts;
}
