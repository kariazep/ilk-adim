import { toast } from '../components/ui/toast';

// Pano yazımı tarayıcı izni/güvensiz bağlam nedeniyle reddedilebilir; sekiz
// ekrandaki kopyala butonu bu tek yardımcıyı kullanır (denetim 04 §2, G18).
export async function panoyaKopyala(
  metin: string,
  basariMesaji: string,
  hataMesaji: string,
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(metin);
    toast.success(basariMesaji);
    return true;
  } catch {
    toast.error(hataMesaji);
    return false;
  }
}
