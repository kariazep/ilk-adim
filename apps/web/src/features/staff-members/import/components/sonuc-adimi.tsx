import { Link } from 'react-router';
import { Card, CardContent } from '../../../../components/ui/card';
import { Button } from '../../../../components/ui/button';
import { STAFF_MEMBERS_METIN } from '../../messages';
import type { StaffImportYazmaSonucu } from '../tipler';

// features/staff-members/import/components/sonuc-adimi.tsx — G85-B (Dalga B,
// görev kartı adım 7). children/import/components/sonuc-adimi.tsx'in
// SADELEŞTİRİLMİŞ ikizi — parti tablosu YOK (bu sihirbazda büyük dosya
// partileme yok). Sihirbazın 3. (son) adımı: yazma sonucu tek paragraf
// özeti + "Listeye dön" / "Yeni dosya yükle" (sihirbazı 1. adıma sıfırlar).
export function SonucAdimi({
  sonuc,
  sifirla,
}: {
  sonuc: StaffImportYazmaSonucu;
  sifirla: () => void;
}) {
  const M = STAFF_MEMBERS_METIN.iceAktar;

  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-4 pt-6">
        <h2 className="text-subtitle font-semibold text-natural-text">{M.sonuc.baslik}</h2>
        <p className="text-body text-natural-text-secondary">{M.sonuc.ozet(sonuc.eklenen, sonuc.atlanan)}</p>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/staff">{M.sonuc.listeyeDon}</Link>
          </Button>
          <Button variant="secondary" onClick={sifirla}>
            {M.yukle.yeniDosya}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
