import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useOrganization } from '../../hooks/use-organization';

export interface ShiftCounts {
  sabah: number;
  ogle: number;
}

interface ShiftCountsQueryRow {
  id: string;
  class: { shift: string | null } | null;
}

// task-5-brief.md Adım 3 — İlkadım üst-panel Sabah/Öğle sayaçları: vardiyalı
// şubelerdeki (classes.shift) AKTİF öğrenci toplamları (RLS süzer; shift'i
// null şubeler sayaca hiç girmez).
//
// KAPSAM KARARI (kontrolör devri, Aşama 16 Dalga 0.5 Görev 5): sayaç TÜM
// rollerde (owner/admin/teacher/parent) render edilir; sorgu doğrudan RLS
// süzgecinden geçer — parent rolünde RLS yalnız kendi çocuğunu döndürdüğü
// için bu durumda sayaç "okul geneli" değil "kendi çocuğunun vardiyası"
// anlamına gelir (İlkadım'daki okul-geneli anlamdan BİLİNÇLİ bir sapma).
// Veli portalı dalgasında (Dalga 1) ele alınacak, şimdilik belgeli/kabul
// edilmiş bir davranış — burada DÜZELTİLMEZ.
export function useShiftCounts() {
  const { organization } = useOrganization();
  const orgId = organization?.organization.id;
  return useQuery({
    queryKey: ['shift-counts', orgId],
    enabled: Boolean(orgId),
    queryFn: async (): Promise<ShiftCounts> => {
      const { data, error } = await supabase
        .from('children')
        .select('id, class:classes(shift)')
        .eq('status', 'active')
        .is('deleted_at', null);
      if (error) throw new Error(error.message);

      // `unknown` köprüsü — features/children/api.ts'teki AYNI sebep:
      // Database generic'i olmadan select-string tabanlı tip çıkarımı
      // to-one gömmeyi de dizi sayabiliyor; gerçek PostgREST yanıtı tekil
      // nesne döner.
      let sabah = 0;
      let ogle = 0;
      for (const satir of (data as unknown as ShiftCountsQueryRow[] | null) ?? []) {
        const shift = satir.class?.shift;
        if (shift === 'sabah') sabah += 1;
        else if (shift === 'ogle') ogle += 1;
      }
      return { sabah, ogle };
    },
  });
}
