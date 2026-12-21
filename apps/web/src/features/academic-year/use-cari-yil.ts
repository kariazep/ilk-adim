import { useQuery } from '@tanstack/react-query';
import { defaultAcademicYear } from '@shared/onboarding';
import { academicYearKeys, fetchOrganizationSettings } from './api';

// features/academic-year/use-cari-yil.ts — G67-B Görev 2 (spec §4). Üç
// tüketicinin (sınıf formu varsayılanı, şube dağıtımı varsayılanı, kura
// dönemi varsayılanı) PAYLAŞTIĞI TEK kaynak: org'un cari akademik yılı.
// `organization_settings` satırı VARSA (owner/admin bir kez kaydettiyse) o
// değer otoritedir (`kaynak: 'ayar'`); satır YOKSA (org henüz hiç kaydetmedi)
// ya da SORGU HATA/BEKLEME durumundaysa bugünün tarihinden türetilir
// (`kaynak: 'turetilmis'`, `@shared/onboarding` `defaultAcademicYear` — bu
// tüketicilerin ESKİ, hook ÖNCESİ davranışıyla AYNI türetim, geri uyumlu).
//
// Hata durumunda toast BASILMAZ, konsola YAZILMAZ — bu SESSİZ bir yedek
// değerdir (bir ortam bilgisinin okunamaması ekranı KİLİTLEMEMELİ, yalnız
// türetilmiş bir varsayılana düşer; kullanıcı `/settings/okul/egitim-yili`
// üzerinden elle düzeltebilir — Dalga C).
export interface CariYil {
  yil: string;
  kaynak: 'ayar' | 'turetilmis';
  isPending: boolean;
}

export function useCariYil(organizationId: string | null | undefined): CariYil {
  const query = useQuery({
    queryKey: academicYearKeys.settings(organizationId ?? 'yok'),
    queryFn: () => fetchOrganizationSettings(organizationId as string),
    enabled: Boolean(organizationId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (query.data) {
    return { yil: query.data.currentAcademicYear, kaynak: 'ayar', isPending: false };
  }
  return {
    yil: defaultAcademicYear(new Date()),
    kaynak: 'turetilmis',
    isPending: Boolean(organizationId) && query.isPending,
  };
}
