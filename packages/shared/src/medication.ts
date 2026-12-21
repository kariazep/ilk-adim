import { z } from 'zod';

// Dalga 3 (sağlık & kayıt) Görev 5 — log_medication RPC'sinin (supabase/
// migrations/20260805190000_ilac_sema.sql) girdi sözleşmesiyle BİREBİR:
// medication (ilaç adı) zorunlu ≤200, note (opsiyonel not) ≤500 — RPC'deki
// `v_medication`/`v_note` doğrulamasının aynası (istemci tarafı UX kolaylığı,
// gerçek kapı SQL'de — Global Kısıtlar: ÜÇ KAPI + health_data rıza kapısı).
// Tüketici: apps/web/src/features/medication/components/ilac-kayitlari.tsx
// (OgrenciSatiri formu) bu şemayı zod resolver'ı olarak kullanır — G33 P-4
// (2026-08-21) ile bağlandı, önceden tanımlıydı ama hiçbir ekran tüketmiyordu.

export const ilacKaydiSchema = z.object({
  medication: z
    .string()
    .trim()
    .min(1, 'İlaç adı gerekli')
    .max(200, 'İlaç adı en fazla 200 karakter olabilir'),
  note: z
    .string()
    .trim()
    .max(500, 'Not en fazla 500 karakter olabilir')
    .nullable()
    .optional(),
  // Y5-6 (K-Y5-18 (a)) — "İlacı veren": isteğe bağlı serbest metin, en çok
  // 120 karakter (log_medication `p_given_by_name` girdi kapısının aynası).
  givenByName: z.string().trim().max(120, 'Ad en fazla 120 karakter olabilir').optional(),
});

export type IlacKaydiInput = z.infer<typeof ilacKaydiSchema>;
