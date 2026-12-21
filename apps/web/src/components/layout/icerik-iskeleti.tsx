import { Skeleton } from '../ui/skeleton';
import { ROTA_METIN } from '../../routes/route-messages';

// components/layout/icerik-iskeleti.tsx — G113 dalga 1 · T9. İçerik düzeyi yükleme iskeleti:
// kabuk (menü, üst çubuk) ya da giriş kartı görünür kalırken yalnız içerik alanı bekler. Tam
// sayfa iskeletin (`FullPageLoading`, `min-h-dvh`) tersine yükseklik zorlamaz; böylece kart
// bir an ekran boyuna şişip yüklenince küçülmez (P16 KP02).
//
// Genişlik sınıflarını PageContainer ile aynı değerlerle KENDİSİ taşır; PageContainer'ı içe aktarmaz
// (giriş paketine girmez, belge başlığı ve odak yan etkileri bu geçici iskelete bulaşmaz).
// Kök `role=status` + `aria-busy`: yükleme durumu ekran okuyucuya duyurulur (P16 KP05).
export function IcerikIskeleti() {
  return (
    <div role="status" aria-busy="true" className="mx-auto flex w-full max-w-icerik flex-col gap-6 p-4 md:p-6">
      <span className="sr-only">{ROTA_METIN.yukleniyor}</span>
      <Skeleton className="h-8 w-1/3" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}
