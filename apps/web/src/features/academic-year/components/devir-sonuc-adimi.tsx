import type { ReactElement } from 'react';
import { Button } from '../../../components/ui/button';
import { ACADEMIC_YEAR_METIN } from '../messages';
import type { DevirSonucAdimiProps } from '../tipler';

// features/academic-year/components/devir-sonuc-adimi.tsx — G67-C Görev 1
// (Sonnet-A; spec §4). Sihirbazın 4. (son) adımı: sonuç özeti metni + dört
// gezinme düğmesi ("Şube dağıtımına git" YALNIZ `sonuc.sinifsiz > 0` iken
// render edilir — sınıfsız kalan yoksa dağıtım sihirbazına gitmenin anlamı
// yok). SAF bileşen — hook/context YOK.
//
// G67-D1 (Sonnet-B; B3) — `toYear` PROP'U KALDIRILDI, `sonuc.toYear` okunur:
// apply ÇAĞRISINDAN ÖNCE roster'dan yakalanmış GERÇEK hedef yıl (use-devir.ts
// `uygula()`), `academicYearKeys.all` invalidasyonunun tetiklediği roster
// refetch'inden ETKİLENMEZ.
//
// G86-B (Sonnet-B; C8) — "Kura dönemini aç" düğmesi YALNIZ `onKuraGit` prop'u
// verilmişse render edilir ("Şube dağıtımına git"ten SONRA) — kapı kararı
// (yetki + özellik) kabukta (devir-sihirbazi.tsx) verilir, bu SAF bileşen
// yalnız prop varlığına bakar.
export function DevirSonucAdimi(props: DevirSonucAdimiProps): ReactElement {
  const M = ACADEMIC_YEAR_METIN;
  const { sonuc, onSiniflaraGit, onDagitimaGit, onListeyeDon, onYeniDevir, onKuraGit } = props;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-natural-text">
        {M.sonuc.metin(
          { terfi: sonuc.terfi, sinifsiz: sonuc.sinifsiz, mezun: sonuc.mezun, ayrildi: sonuc.ayrildi },
          sonuc.yeniSinif,
          sonuc.toYear,
        )}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onSiniflaraGit}>{M.sonuc.siniflaraGit}</Button>
        {sonuc.sinifsiz > 0 ? (
          <Button variant="secondary" onClick={onDagitimaGit}>
            {M.sonuc.dagitimaGit}
          </Button>
        ) : null}
        {onKuraGit ? (
          <Button variant="secondary" onClick={onKuraGit}>
            {M.sonuc.kuraGit}
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onListeyeDon}>
          {M.sonuc.listeyeDon}
        </Button>
        <Button variant="ghost" onClick={onYeniDevir}>
          {M.sonuc.yeniDevir}
        </Button>
      </div>
    </div>
  );
}
