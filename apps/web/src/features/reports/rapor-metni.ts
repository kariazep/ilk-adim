// features/reports/rapor-metni.ts — Y4-5b P2 (F4). Günlük raporun çıktı alanları
// TEK kaynaktan üretilir: "Metni kopyala" düz metni (raporDuzMetni) ve basılı
// çıktı (components/rapor-cikti.tsx) aynı `raporAlanlari` listesini kullanır.
// Boş alan listeye girmez (etiketi de yazılmaz). Veritabanı değerleri (ruh hâli,
// öğün düzeyi) REPORTS_METIN etiket eşlemeleriyle yazılır; fotoğraflar çıktıya girmez.
import { MEAL_KEYS } from '@shared/reports';
import type { ChildReportDetail } from './api';
import { REPORTS_METIN } from './messages';

export type RaporCiktiVerisi = Pick<
  ChildReportDetail,
  'mood' | 'meals' | 'napStart' | 'napEnd' | 'activities' | 'teacherNote'
>;

export interface RaporMetniArgs {
  cocukAdi: string;
  sinif: string | null;
  // Ekrana basılmış biçimde (gg.aa.yyyy).
  tarih: string;
  rapor: RaporCiktiVerisi;
}

export interface RaporAltSatiri {
  etiket: string;
  deger: string;
}

// Tek değerli alan `deger` taşır; öğünler gibi çok satırlı alan `satirlar` taşır.
export type RaporAlani = { etiket: string; deger: string } | { etiket: string; satirlar: RaporAltSatiri[] };

function dolu(metin: string | null): string | null {
  const kirpik = metin?.trim();
  return kirpik ? kirpik : null;
}

export function raporAlanlari(rapor: RaporCiktiVerisi): RaporAlani[] {
  const A = REPORTS_METIN.alanlar;
  const alanlar: RaporAlani[] = [];

  if (rapor.mood) alanlar.push({ etiket: A.ruhHali, deger: A.ruhHaliSecenekleri[rapor.mood] });

  const ogunler = MEAL_KEYS.flatMap((key) => {
    const seviye = rapor.meals[key];
    return seviye ? [{ etiket: A.ogunler.etiketler[key], deger: A.ogunler.seviyeler[seviye] }] : [];
  });
  if (ogunler.length > 0) alanlar.push({ etiket: A.ogunler.baslik, satirlar: ogunler });

  if (rapor.napStart || rapor.napEnd) {
    alanlar.push({ etiket: A.uyku.baslik, deger: `${rapor.napStart ?? '—'} - ${rapor.napEnd ?? '—'}` });
  }

  const etkinlik = dolu(rapor.activities);
  if (etkinlik) alanlar.push({ etiket: A.etkinlik, deger: etkinlik });

  const not = dolu(rapor.teacherNote);
  if (not) alanlar.push({ etiket: A.ogretmenNotu, deger: not });

  return alanlar;
}

export function raporDuzMetni({ cocukAdi, sinif, tarih, rapor }: RaporMetniArgs): string {
  const C = REPORTS_METIN.gorutuleme.cikti;
  const satirlar = [C.belgeAdi, `${C.cocuk}: ${cocukAdi}`];
  if (sinif) satirlar.push(`${C.sinif}: ${sinif}`);
  satirlar.push(`${C.tarih}: ${tarih}`, '');

  for (const alan of raporAlanlari(rapor)) {
    if ('satirlar' in alan) {
      satirlar.push(`${alan.etiket}:`, ...alan.satirlar.map((s) => `  ${s.etiket}: ${s.deger}`));
    } else {
      satirlar.push(`${alan.etiket}: ${alan.deger}`);
    }
  }
  return satirlar.join('\n').trimEnd();
}
