import { useState } from 'react';
import { acDocumentDosyasi } from './api';
import { mapDocumentDosyasiError } from './messages';
import { toast } from '../../components/ui/toast';

// features/documents/use-dosya-goruntule.ts — G45 Faz 2 Görev 7, düzeltme
// turu 1 (Important #1). `evrak-hucre-menu.tsx`'in "Görüntüle" menü öğesi ve
// `evrak-satir-detay.tsx`'in "Görüntüle" düğmesi bu hook'un ÖNCESİNDE
// karakter karakter AYNI kodu (goruntuleniyor state'i + acDocumentDosyasi +
// window.open + mapDocumentDosyasiError toast'ı) taşıyordu — Görev 4'ün TAM
// bu yolda düzelttiği bir hata-eşleme hatasının (bkz. mapDocumentDosyasiError
// yorumu, messages.ts) bir daha İKİ yerde ayrı ayrı bozulma riski taşımaması
// için tek kaynağa çıkarıldı.
export function useDosyaGoruntule(orgId: string, childId: string, docType: string) {
  const [goruntuleniyor, setGoruntuleniyor] = useState(false);

  async function goruntule() {
    setGoruntuleniyor(true);
    try {
      const url = await acDocumentDosyasi(orgId, childId, docType);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapDocumentDosyasiError(error));
    } finally {
      setGoruntuleniyor(false);
    }
  }

  return { goruntuleniyor, goruntule };
}
