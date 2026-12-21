import { forwardRef } from 'react';
import { ShieldLock } from 'lucide-react';
import { EmptyState, type EmptyStateProps } from './empty-state';
import { UI_METIN } from './messages';

// components/ui/unauthorized-state.tsx — G16 devir temizliği: §10.3 dört
// durumdan "yetkisiz"in ORTAK gösterimiydi. `icon` bilinçli olarak dışa açık DEĞİL —
// farklı ikon gereken bir durum bu bileşenin değil EmptyState'in işidir.
//
// Y4-11a — 'kilitli' çeşidi disk şifrelemesi kapalıyken sağlık ekranlarında gösterilecek
// durumdur (ekranlara Y6'da bağlanır). Simgesi ve uyarı tonu sabittir; başlık ve açıklama
// verilmezse `UI_METIN.kilitli`den gelir. Y5-5b (2026-12-08) — 'yetkisiz' çeşidi kalktı
// (arayüz izin sormaz); bileşen yalnız `tur="kilitli"` ile çağrılır.
export type UnauthorizedStateProps = Omit<EmptyStateProps, 'icon' | 'title' | 'tone'> & {
  tur: 'kilitli';
  title?: string;
};

export const UnauthorizedState = forwardRef<HTMLDivElement, UnauthorizedStateProps>(
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- `tur` tek değerlidir; DOM'a taşınmasın diye ayıklanır.
  ({ tur, title, description, ...props }, ref) => (
    <EmptyState
      ref={ref}
      icon={<ShieldLock size={32} aria-hidden />}
      tone="warning"
      title={title ?? UI_METIN.kilitli.baslik}
      description={description ?? UI_METIN.kilitli.aciklama}
      {...props}
    />
  ),
);
UnauthorizedState.displayName = 'UnauthorizedState';
