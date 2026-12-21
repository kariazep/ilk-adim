import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageContainer } from '../components/layout/page-container';
import { ekranaGoreKonuBul, konuyuBul, yardimKatalogu } from '../features/help/api';
import { KonuListesi } from '../features/help/components/konu-listesi';
import { YanSutun } from '../features/help/components/yan-sutun';
import { YARDIM_METIN } from '../features/help/messages';
import { useOrganization } from '../hooks/use-organization';

// routes/help.tsx — Yardım Merkezi sayfası: TEK görünüm. Konu rehberi uygulamaya
// gömülüdür (features/help/api.ts yerel ve eşzamanlı), bu yüzden bekleyen iş
// yoktur; sayfanın durumları: içerik · boş arama sonucu (okul yokken sayfa
// boş döner). Düzen 1024 pikselden itibaren iki sütundur — solda arama +
// konular, sağda "Sık sorulanlar"; daha dar pencerede sıra
// DOM sırasıdır (konular üstte, yan sütun altta).
//
// Açık konu URL'DEN TÜRETİLİR (ayrı useState YOK — Y4-6'da kaldırılan eski Öğretmen Odası sayfasının
// adres-türevli kalıbının AYNISI): `konu` parametresi > çözülen `ekran` > yok.
// Eski yer imlerindeki sekme parametresi OKUNMAZ; açık konu değişince adresten
// silinir. Arama metni sayfada tutulur.
//
// Sık sorulan bir soru seçilince (soruSec) üç şey olur: arama temizlenir (konu
// süzgeçte gizli kalmasın), konu AÇILIR (aç / kapa DEĞİL — zaten açıksa açık
// kalır) ve konu listesine yeni bir odak isteği yazılır; başlık düğmesi odağı
// konu gerçekten açıldığında alır (bkz. KonuListesi).
export default function HelpPage() {
  const { organization } = useOrganization();
  // Tek katalog (Y4-9b), koşulsuz kurulur.
  const katalog = useMemo(() => yardimKatalogu(), []);

  const [searchParams, setSearchParams] = useSearchParams();
  const [arama, setArama] = useState('');
  const [odakIstegi, setOdakIstegi] = useState<{ konuId: string } | null>(null);

  const konuParam = searchParams.get('konu');
  const ekranParam = searchParams.get('ekran');
  const ekranKonuId = ekranParam ? ekranaGoreKonuBul(ekranParam, katalog.gruplar) : null;
  const acikKonu = konuParam ?? ekranKonuId;

  function acikKonuDegisti(id: string | null) {
    const p = new URLSearchParams(searchParams);
    if (id) p.set('konu', id);
    else p.delete('konu');
    p.delete('ekran');
    p.delete('sekme');
    setSearchParams(p, { replace: true });
  }

  function soruSec(konuId: string) {
    if (!konuyuBul(konuId, katalog.gruplar)) return;
    setArama('');
    acikKonuDegisti(konuId);
    setOdakIstegi({ konuId });
  }

  if (!organization) return null;

  return (
    <PageContainer title={YARDIM_METIN.baslik} description={YARDIM_METIN.aciklama}>
      <div className="grid min-w-0 gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <KonuListesi
            gruplar={katalog.gruplar}
            arama={arama}
            onAramaDegisti={setArama}
            acikKonu={acikKonu}
            onAcikKonu={acikKonuDegisti}
            odakIstegi={odakIstegi}
          />
        </div>
        <div className="min-w-0 lg:col-span-1">
          <YanSutun sss={katalog.sss} onSoruSec={soruSec} />
        </div>
      </div>
    </PageContainer>
  );
}
