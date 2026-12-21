import { useQuery, keepPreviousData, type UseQueryResult } from '@tanstack/react-query';
import type {
  AnalyticsAttendance,
  AnalyticsChildren,
  AnalyticsCards,
  TarihAraligi,
} from '@shared/analytics';
import { useOrganization } from '../../hooks/use-organization';
import {
  analyticsKeys,
  fetchAnalyticsAttendance,
  fetchAnalyticsChildren,
  fetchAnalyticsCards,
} from './api';

// features/analytics/use-analitik.ts — G87 Dalga B Sonnet-A (plan
// "Arayüzler" + "Dalga B — Sonnet-A"). `/reports/analytics`in üç bloğunun
// TEK veri kaynağı — üç bağımsız `useQuery` (blok başına, `keepPreviousData`
// ile dönem/kampüs değişiminde eski veri ekranda kalır, staleTime 60 s).
//
// Dosya başı notu (görev kartı adım 8 ZORUNLU) — queryKey'deki `locationId ??
// 'all'` segmenti `kampusAnahtari(activeLocationId)`nin (features/locations/
// filter.ts) ÜRETTİĞİ DEĞERLE BİREBİR AYNIDIR: Sonnet-B bu hook'u
// `useAnalitik(aralik, kampusFiltresi(activeLocationId))` ile çağırır —
// `kampusFiltresi('all') → undefined`, burada `locationId ?? 'all'` bunu
// TEKRAR `'all'`e çevirir; `kampusFiltresi(locId) → locId`, burada AYNEN
// korunur. İki fonksiyon (`kampusFiltresi`/`kampusAnahtari`) TAM OLARAK bu
// eşleşmeyi garanti etmek İÇİN VAR (features/locations/filter.ts dosya başı
// yorumu: "Query key YALNIZ kampusAnahtari ile üretilir; kampusFiltresi
// YALNIZ .eq() yüklemi içindir — ikisini KARIŞTIRMAK 'all' durumunda İKİ
// FARKLI anahtar üretir"). BU FEATURE `setQueryData`/`getQueryData` HİÇ
// KULLANMAZ (yalnız üç salt-okunur `useQuery` — optimistic güncelleme
// YOK) — kuralın koruduğu "iki farklı anahtar üretip cache'e YANLIŞ yazma"
// tehlikesi bu dosyada hiç DOĞMAZ.
export interface UseAnalitikSonuc {
  attendance: UseQueryResult<AnalyticsAttendance, Error>;
  children: UseQueryResult<AnalyticsChildren, Error>;
  cards: UseQueryResult<AnalyticsCards, Error>;
}

export function useAnalitik(aralik: TarihAraligi, locationId?: string): UseAnalitikSonuc {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const kampus = locationId ?? 'all';
  const enabled = Boolean(orgId);

  const attendance = useQuery({
    queryKey: analyticsKeys.blok(orgId ?? 'yok', 'attendance', aralik.from, aralik.to, kampus),
    queryFn: () => fetchAnalyticsAttendance(orgId as string, aralik, locationId),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const children = useQuery({
    queryKey: analyticsKeys.blok(orgId ?? 'yok', 'children', aralik.from, aralik.to, kampus),
    queryFn: () => fetchAnalyticsChildren(orgId as string, aralik, locationId),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const cards = useQuery({
    queryKey: analyticsKeys.blok(orgId ?? 'yok', 'cards', aralik.from, aralik.to, kampus),
    queryFn: () => fetchAnalyticsCards(orgId as string, aralik, locationId),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  return { attendance, children, cards };
}
