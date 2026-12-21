import type { Role } from './roles';

// Y5-5b (2026-12-08, K-Y5-17 (a)) — arayüz izin katmanı söküldü: rol-izin sorgu işlevi ve izin anahtarı tipi
// silindi, matris sunucu programlarının rol kümelerinin bağlı olduğu üç anahtara indi. Okuyanı yalnız iki
// bekçi testidir: `tests/shared/roller-bekci.test.ts` (`supabase/functions/_shared/roller.ts` aynası) ve
// `tests/shared/permissions-bekci.test.ts`. Veritabanındaki `role_can` ayrı yaşar ve pgTAP ile ölçülür.
export const PERMISSIONS = {
  'fees.manage': ['owner', 'admin'],
  // G03 Faz 1 (spec §2 eşleme kuralı) — DB merkezileştirme GENEL anahtarları:
  // alan-anahtarı olmayan kapıların eşlendiği iki küme; kümeler role_can SQL aynasıyla senkron durur.
  'org.admin': ['owner', 'admin'],
  'org.staff': ['owner', 'admin'],
} as const satisfies Record<string, readonly Role[]>;
