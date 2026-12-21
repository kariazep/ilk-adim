// apps/web/src/routes/dev/showcase/ice-aktar-section.tsx — G64 Dalga C Görev
// C5 (Sonnet-B). `OnizlemeTablosu`'nun 3 sabit fikstürle sergilenmesi: hazır /
// hata (Veli 1 Telefon geçersiz) / zaten kayıtlı + veli adı farklı uyarısı.
// Sabit fikstür YALNIZ bu dosyaya özel — showcase dev-only'dir, hiçbir
// üretim rotasından import EDİLMEZ.
import { OnizlemeTablosu } from '../../../features/children/import/components/onizleme-tablosu';
import type { OnizlemeSatiri } from '../../../features/children/import/tipler';

const SATIRLAR: OnizlemeSatiri[] = [
  {
    index: 2,
    ozet: {
      adSoyad: 'Ayşe Yılmaz',
      dogumTarihi: '15.03.2021',
      sinif: 'Lale',
      veli1: 'Elif Yılmaz',
      veli2: 'Mehmet Yılmaz',
    },
    durum: 'hazir',
    hatalar: [],
  },
  {
    index: 3,
    ozet: {
      adSoyad: 'Can Demir',
      dogumTarihi: '02.11.2020',
      sinif: 'Papatya',
      veli1: 'Zeynep Demir',
      veli2: '',
    },
    durum: 'hata',
    hatalar: [{ alan: 'veli1Telefon', kod: 'veliTelefon' }],
  },
  {
    index: 4,
    ozet: {
      adSoyad: 'Deniz Kaya',
      dogumTarihi: '20.07.2019',
      sinif: 'Menekşe',
      veli1: 'Ahmet Kaya',
      veli2: '',
    },
    durum: 'zaten_kayitli',
    hatalar: [],
    uyari: { kod: 'veli_adi_farkli', mevcutAd: 'Ahmet K.' },
  },
];

export default function IceAktarSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        G64 — Excel'den öğrenci toplu içe aktarma önizleme tablosu. Sabit örnek satırlarla üç durum
        (hazır / hata / zaten kayıtlı + uyarı) sergilenir.
      </p>
      <div className="mt-4">
        <OnizlemeTablosu satirlar={SATIRLAR} />
      </div>
    </div>
  );
}
