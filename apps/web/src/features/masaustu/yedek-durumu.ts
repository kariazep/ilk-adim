import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { YedekAlmaSonucu, YedekDurumu, YedekKlasoruSonucu } from '@shared/masaustu-kopru';
import { toast } from '../../components/ui/toast';
import { masaustuKoprusu } from '../../lib/masaustu';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/yedek-durumu.ts — Y8-3 kartı P3-3, G14 – G16: yedeğin durumu. Ne zaman yedek alınacağını,
// kopyayı ve uyarıyı yalnız ana süreçteki yedek yöneticisi bilir; arayüz köprünün `yedekDurumu()` üyesine sorar, kural
// yazmaz. Uyarı şeridi ve Yedekleme sayfası aynı sorguyu paylaşır.
//
// Yedek sürerken durum saniyede bir, boştayken 5 dakikada bir sorulur. Köprü `null` dönerse (kilit açık değil) ya da
// fırlatırsa sorgu hata durumundadır: şerit çizilmez, sayfa "okunamadı" der. Bu modül kapı sayfasına GİRMEZ (sorgu
// önbelleği ister); kapı ekranları köprüyü doğrudan çağırır.

export const YEDEK_DURUMU_ANAHTARI = ['masaustu', 'yedek-durumu'] as const;

const SURERKEN_MS = 1_000;
const BOSTA_MS = 5 * 60_000;

const Y = MASAUSTU_METIN.yedek;

export function useYedekDurumu(): {
  durum: YedekDurumu | null;
  yukleniyor: boolean;
  hata: boolean;
  yenile(): Promise<void>;
} {
  const kopru = masaustuKoprusu();
  const queryClient = useQueryClient();
  const sorgu = useQuery({
    queryKey: YEDEK_DURUMU_ANAHTARI,
    queryFn: async (): Promise<YedekDurumu> => {
      const durum = await kopru?.yedekDurumu();
      if (!durum) throw new Error('yedek durumu yok');
      return durum;
    },
    enabled: kopru !== null,
    retry: false,
    refetchInterval: (q) => (q.state.data?.suren ? SURERKEN_MS : BOSTA_MS),
    // Köprü ağ istemez: bilgisayar internete bağlı değilken de sorulur.
    networkMode: 'always',
  });
  const yenile = useCallback(
    () => queryClient.invalidateQueries({ queryKey: YEDEK_DURUMU_ANAHTARI }),
    [queryClient],
  );
  return {
    durum: sorgu.data ?? null,
    yukleniyor: kopru !== null && sorgu.isPending && !sorgu.isError,
    hata: sorgu.isError,
    yenile,
  };
}

// ISO tarih → "16.12.2026 18:05" (İstanbul saati).
export function yedekTarihi(iso: string): string {
  const parcalar = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const al = (tur: string) => parcalar.find((p) => p.type === tur)?.value ?? '';
  return `${al('day')}.${al('month')}.${al('year')} ${al('hour')}:${al('minute')}`;
}

// Bayt → "5,0" (MB, tek ondalık).
export function yedekBoyutu(bayt: number): string {
  return (bayt / (1024 * 1024)).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// "Şimdi yedekle"nin sonucu → bildirim (sayfa ve şerit aynı metni kullanır).
export function yedekSonucunuBildir(sonuc: YedekAlmaSonucu): void {
  if (!sonuc.tamam) {
    toast.error(Y.hatalar[sonuc.hata]);
    return;
  }
  if (sonuc.kopya === 'tamam') toast.success(Y.sayfa.alindi);
  // Klasöre kopyalanmamış yedek "tamam" gibi görünmez: yeşil başarı değil, bilgi bildirimi.
  else if (sonuc.kopya === 'olmadi') toast.info(Y.sayfa.kopyaOlmadi);
  else toast.success(Y.sayfa.klasorsuzAlindi);
}

// Klasör penceresinin sonucu → bildirim; "vazgeçildi" sessizdir.
export function klasorSonucunuBildir(sonuc: YedekKlasoruSonucu): void {
  if (sonuc.durum === 'secildi') toast.success(Y.klasorSonuc.secildi);
  else if (sonuc.durum === 'hata') toast.error(Y.klasorSonuc[sonuc.neden]);
}

// Köprü çağrısı fırlatırsa "bilinmeyen" sonuç sayılır (hiçbir yol hata fırlatmaz).
export async function yedekAlGuvenli(al: () => Promise<YedekAlmaSonucu>): Promise<YedekAlmaSonucu> {
  try {
    return await al();
  } catch {
    return { tamam: false, hata: 'bilinmeyen' };
  }
}

export async function klasorSecGuvenli(sec: () => Promise<YedekKlasoruSonucu>): Promise<YedekKlasoruSonucu> {
  try {
    return await sec();
  } catch {
    return { durum: 'hata', neden: 'bilinmeyen' };
  }
}
