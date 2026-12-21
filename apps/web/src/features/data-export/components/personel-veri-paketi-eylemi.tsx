import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { Button } from '../../../components/ui/button';
import { DATA_EXPORT_METIN } from '../messages';

// features/data-export/components/personel-veri-paketi-eylemi.tsx — G69-C/B
// Görev 2(b) (Sonnet-B). SAF bileşen — `/staff` personel listesinde
// satır eylem grubuna eklenir (Arşivle/Aktif Et'in yanına). Onay
// diyaloğu (`ConfirmDialog`) ONAYLANMADAN indirme BAŞLAMAZ; onaylanınca
// xlsx biçimiyle indirir (liste satırında JSON seçeneği YOK — görev kartı
// kabul ölçütü, JSON yalnız personelin KENDİ profil kartında).
export interface PersonelVeriPaketiEylemiProps {
  personel: { id: string; name: string };
  onIndir: (staffId: string, ad: string, bicim: 'xlsx' | 'json') => void;
  indiriliyor: boolean;
}

export function PersonelVeriPaketiEylemi({ personel, onIndir, indiriliyor }: PersonelVeriPaketiEylemiProps) {
  const { onay, eylem } = DATA_EXPORT_METIN.personelPaketi;

  return (
    <ConfirmDialog
      title={onay.baslik}
      description={onay.aciklama}
      confirmLabel={onay.onayla}
      loading={indiriliyor}
      onConfirm={() => onIndir(personel.id, personel.name, 'xlsx')}
      trigger={
        <Button type="button" variant="secondary" size="md">
          {eylem}
        </Button>
      }
    />
  );
}
