import { Stat } from '../../../components/ui/stat';
import { SUMMARIES_METIN } from '../messages';

// features/summaries/components/veli-ozet-bloklari.tsx — G30 Faz 6:
// /ozet/veli'nin üç Stat kartı (Kayıtlı Veli · KVKK Onayı · Aidatı Güncel).
// Hesaplar ÇAĞIRANDA (route) yapılır — SAF SUNUM. Y4-5a: "Günlük Akış Okuma
// Oranı" kartı okundu izleriyle birlikte kalktı (dört kart → üç). Y4-8 F11:
// "Kayıtlı Veli" kartı yalnız veli sayısını yazar (davet sayısı kalktı).
export interface VeliOzetBloklariProps {
  veliSayisi: number;
  kvkkBekleyenSayisi: number;
  aidatGuncelOrani: number | null;
}

export function VeliOzetBloklari({ veliSayisi, kvkkBekleyenSayisi, aidatGuncelOrani }: VeliOzetBloklariProps) {
  const K = SUMMARIES_METIN.veli;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <Stat label={K.kayit.baslik} value={K.kayit.ozet(veliSayisi)} />
      <Stat
        label={K.kvkk.baslik}
        value={kvkkBekleyenSayisi}
        hint={K.kvkk.bekleyen(kvkkBekleyenSayisi)}
        tone={kvkkBekleyenSayisi > 0 ? 'warning' : 'default'}
      />
      <Stat
        label={K.aidat.baslik}
        value={aidatGuncelOrani === null ? '—' : `%${aidatGuncelOrani}`}
        hint={aidatGuncelOrani === null ? K.aidat.hesaplanamadi : undefined}
      />
    </div>
  );
}
