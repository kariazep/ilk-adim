import { useSearchParams } from 'react-router';
import {
  ANALITIK_DONEMLER,
  donemAraligi,
  araligiKirp,
  type AnalitikDonem,
  type TarihAraligi,
} from '@shared/analytics';
import { istanbulBugun } from '@shared/date-utils';
import { useOrganization } from '../../hooks/use-organization';
import { useCariYil } from '../academic-year/use-cari-yil';

// features/analytics/donem.ts — G87 Dalga B Sonnet-A (plan "Arayüzler" +
// spec §0 K3). Dönem seçicinin durum makinesi — `features/guardians/
// use-veliler.ts`daki "sekme URL parametresi" kalıbı AYNEN: URL TEK doğruluk
// kaynağıdır, ayrı bir `useState` + senkron efekt YOK. Argümansız (org/cari
// yıl İÇERİDE okunur — plan "Arayüzler").
//
// G87-D1 (K1, ürün kusuru düzeltmesi): "bugün" ham `new Date()` ile
// okunuyordu — her gün 00:00-03:00 İstanbul (21:00-24:00 UTC) aralığında
// istemcinin "bugün"ü bir gün geride kalıyor, beş `analytics_*` RPC'si ise
// `Europe/Istanbul` takvim gününe göre süzüyordu (kayma). `@shared/
// date-utils` `istanbulBugun` ile İstanbul takvim gününe çapalandı.
const VARSAYILAN_DONEM: AnalitikDonem = 'buAy';
const ISO_GUN_DESENI = /^\d{4}-\d{2}-\d{2}$/;

function gecerliDonemMi(deger: string | null): deger is AnalitikDonem {
  return deger !== null && (ANALITIK_DONEMLER as readonly string[]).includes(deger);
}

function isoGunMu(deger: string | null): deger is string {
  return deger !== null && ISO_GUN_DESENI.test(deger);
}

export interface UseDonemSecimiSonuc {
  secim: AnalitikDonem;
  aralik: TarihAraligi;
  kirpildi: boolean;
  setSecim: (s: AnalitikDonem) => void;
  setOzel: (a: TarihAraligi) => void;
}

export function useDonemSecimi(): UseDonemSecimiSonuc {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const { yil: cariYil } = useCariYil(orgId);
  const [searchParams, setSearchParams] = useSearchParams();

  const secimParam = searchParams.get('donem');
  // Tanınmayan/eksik değer sessizce 'buAy'a düşer (görev kartı adım 7).
  const secim: AnalitikDonem = gecerliDonemMi(secimParam) ? secimParam : VARSAYILAN_DONEM;

  const bugun = istanbulBugun();
  const fromParam = searchParams.get('from');
  const toParam = searchParams.get('to');
  const hamAralik: TarihAraligi =
    secim === 'ozel'
      ? isoGunMu(fromParam) && isoGunMu(toParam)
        ? { from: fromParam, to: toParam }
        : donemAraligi('buAy', bugun, cariYil)
      : donemAraligi(secim, bugun, cariYil);

  // 400 günü aşan HER aralık (özel DAHİL) burada kırpılır (spec §0 K3,
  // `@shared/analytics:ANALITIK_ARALIK_TAVAN_GUN` — RPC'nin ortak kapı
  // sırasındaki eşikle BİREBİR aynı).
  const { aralik, kirpildi } = araligiKirp(hamAralik);

  function setSecim(s: AnalitikDonem): void {
    setSearchParams(
      (prev) => {
        prev.set('donem', s);
        if (s !== 'ozel') {
          prev.delete('from');
          prev.delete('to');
        }
        return prev;
      },
      { replace: true },
    );
  }

  function setOzel(a: TarihAraligi): void {
    setSearchParams(
      (prev) => {
        prev.set('donem', 'ozel');
        prev.set('from', a.from);
        prev.set('to', a.to);
        return prev;
      },
      { replace: true },
    );
  }

  return { secim, aralik, kirpildi, setSecim, setOzel };
}
