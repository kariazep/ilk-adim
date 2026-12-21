import { supabase } from '../../lib/supabase';
import type { CommunicationLogType, CommunicationAction } from '@shared/communication';

// features/communication/api.ts — Dalga 4 (operasyon) Görev 11:
// communication_logs (üretim-logu, APPEND-ONLY) NÖTR modülü. G11
// (documents/tebligat-modal.tsx) bu dosyayı TÜKETİR (yalnız logCommunication);
// G13'ün hatırlatma "Geçmiş" tablosu ve G14'ün resmi yazı logu HEM
// logCommunication HEM fetchCommunicationLogs'u tüketecek (brief "Interfaces/
// Produces" AYNEN). api MODÜLÜ NÖTR — staff-members/api.ts başlık
// yorumundaki AYNI ilke: başka bir feature'dan import EDİLMEZ, kendi başına
// communication_logs'un okuma/yazma sözleşmesini taşır.

// kampus — G20 Faz 5A: opsiyonel SON parça, koşullu atlama (logType'ın ZATEN
// VAR OLAN 'tumu' varsayımı BOZULMAZ — bu modülün TEK okuma tüketicisi
// routes/reminders/manual.tsx, invalidateQueries çağrısı YOK bu anahtar için,
// yine de codebase'in genel kalıbıyla tutarlı kalınır).
export const communicationKeys = {
  list: (orgId: string, logType?: CommunicationLogType, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'communication-logs', 'list', logType ?? 'tumu'] as const)
      : (['org', orgId, 'communication-logs', 'list', logType ?? 'tumu', kampus] as const),
};

export interface CommunicationLogRow {
  id: string;
  logType: CommunicationLogType;
  action: CommunicationAction;
  title: string;
  targetSummary: string;
  recipientCount: number;
  createdAt: string;
}

interface CommunicationLogQueryRow {
  id: string;
  log_type: CommunicationLogType;
  action: CommunicationAction;
  title: string;
  target_summary: string;
  recipient_count: number;
  created_at: string;
}

// Y5-7: `created_by` kolonu (FİX TURU 1'de `actor_id`ten yeniden adlandırıldı)
// hiçbir ekranca okunmadığından seçilmez.
const COMMUNICATION_LOG_SELECT = 'id,log_type,action,title,target_summary,recipient_count,created_at';

function toCommunicationLogRow(row: CommunicationLogQueryRow): CommunicationLogRow {
  return {
    id: row.id,
    logType: row.log_type,
    action: row.action,
    title: row.title,
    targetSummary: row.target_summary,
    recipientCount: row.recipient_count,
    createdAt: row.created_at,
  };
}

// log_communication RPC — owner/admin/teacher (tebligat/hatırlatma/resmi-yazı
// üretebilen roller); döner: yeni logun id'si. ÇAĞIRANIN SORUMLULUĞU (kod
// yorumu — tebligat-modal.tsx Görev 11 kablosu AYNEN): bu fonksiyon hatayı
// FIRLATIR (sessizce yutmaz) — bir log YAZMA hatası, çağıran ekranın asıl
// eylemini (kopyalama/yazdırma zaten gerçekleşmiş olabilir) BLOKLAMAMALI;
// çağıran try/catch ile sarıp yalnız bir uyarı toast'ı göstermeli, kendi
// birincil aksiyonunu geri almamalı.
export async function logCommunication(
  orgId: string,
  logType: CommunicationLogType,
  action: CommunicationAction,
  title: string,
  targetSummary: string,
  recipientCount: number,
): Promise<string> {
  const { data, error } = await supabase.rpc('log_communication', {
    p_org: orgId,
    p_type: logType,
    p_action: action,
    p_title: title,
    p_target: targetSummary,
    p_count: recipientCount,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// RLS zaten owner/admin+teacher'ı org-geneli görünürlüğe daraltıyor (G13'ün
// Geçmiş tablosu/G14'ün log görünümü BUNU tüketecek). En yeni önce — migration
// index (organization_id, created_at desc) İLE AYNI sıra.
// v1.1 G9 — tür-bazlı pencereleme (D4-G13 takip): limit TÜR-İÇİ uygulanır;
// parametresiz çağrı eski davranışla birebir (geriye-uyumlu).
export async function fetchCommunicationLogs(
  orgId: string,
  limit = 50,
  logType?: CommunicationLogType,
  locationId?: string,
): Promise<CommunicationLogRow[]> {
  let sorgu = supabase.from('communication_logs').select(COMMUNICATION_LOG_SELECT).eq('organization_id', orgId);
  if (logType) sorgu = sorgu.eq('log_type', logType);
  if (locationId) sorgu = sorgu.eq('location_id', locationId);
  const { data, error } = await sorgu.order('created_at', { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data as CommunicationLogQueryRow[]).map(toCommunicationLogRow);
}
