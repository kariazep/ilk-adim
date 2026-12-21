import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { Button } from '../../../components/ui/button';
import { DATA_EXPORT_METIN } from '../messages';
import { MASAUSTU_METIN } from '../../masaustu/messages';

// features/data-export/components/cocuk-veri-paketi-eylemi.tsx — Y4-1. SAF
// bileşen (`PersonelVeriPaketiEylemi` kalıbı): çocuk detayının başlık
// eylemlerinde render edilir. Onay penceresi ONAYLANMADAN indirme başlamaz; onaylanınca pencere
// kapanır ve indirme sürerken düğme yükleniyor durumunu gösterir.
export interface CocukVeriPaketiEylemiProps {
  cocuk: { id: string; ad: string };
  onIndir: (childId: string, ad: string) => void;
  indiriliyor: boolean;
  // Y6-7 envanter 9 — disk şifrelemesi açık değilken onay penceresi "sağlık bölümü eklenmedi" notunu taşır.
  saglikKilitli?: boolean;
}

export function CocukVeriPaketiEylemi({ cocuk, onIndir, indiriliyor, saglikKilitli = false }: CocukVeriPaketiEylemiProps) {
  const { onay, eylem } = DATA_EXPORT_METIN.cocukPaketi;
  const [acik, setAcik] = useState(false);

  return (
    <ConfirmDialog
      title={onay.baslik}
      description={saglikKilitli ? `${onay.aciklama} ${MASAUSTU_METIN.diskSifreleme.saglikEklenmedi}` : onay.aciklama}
      confirmLabel={onay.onayla}
      open={acik}
      onOpenChange={setAcik}
      onConfirm={() => {
        setAcik(false);
        onIndir(cocuk.id, cocuk.ad);
      }}
      trigger={
        <Button type="button" variant="secondary" loading={indiriliyor}>
          <FileDown size={14} aria-hidden /> {eylem}
        </Button>
      }
    />
  );
}
