import type { ReactElement } from 'react';
import { tasimaUygunMu, type Cinsiyet } from '@shared/class-distribution';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge, ROZET_BICIM } from '../../../components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { cn } from '../../../lib/cn';
import { DISTRIBUTION_METIN } from '../messages';
import type { SinifGorunumu, SatirGorunumu, TasimaHedefi, YerlesemeSebebi } from '../tipler';

// features/distribution/components/sinif-karti.tsx — G66 Dalga C Görev C
// (Sonnet-A; spec §1 K2/F6, §4). Bir sınıfın özet kartı: doluluk + kız/erkek/
// özel eğitim sayıları + kova rozetleri (accent pill — kategori/kimlik
// etiketi, SEMANTIC tone ALMAZ, §9.4) ve öğrenci satırları. Her satırda,
// sabit OLMAYAN çocuklar için elle taşıma `Select`'i: ihlal eden hedefler
// (kapasite/yaş grubu — K2 "sert") `disabled` + sebep metni taşır (F6:
// sürükle-bırak YOK, satırdaki Select ile taşıma). SAF bileşen — hook/context
// YOK, yalnız prop.
export interface SinifKartiProps {
  gorunum: SinifGorunumu;
  hedefler: TasimaHedefi[];
  referans: string;
  onTasi: (childId: string, classId: string | null) => void;
}

// Kova rozeti — sınıfın yaş dağılımı bir KATEGORİDİR, DURUM değil (§9.4
// kategori-kimlik ilkesi): Badge (semantic tone) KULLANILMAZ,
// belge-karti.tsx İLE AYNI accent pill deseni (ROZET_BICIM + sabit accent
// çifti).
const KOVA_ACCENT = 'bg-accent-sky-bg text-accent-sky';

// Radix Select `value=""` KABUL ETMEZ —
// sentinel kalıbı kapsam-adimi.tsx (SENTINEL_KAMPUS_TUMU) İLE AYNI; sınıf
// id'leri uuid olduğundan asla çakışmaz. `satir.classId` bugün hep dolu
// (satırlar sınıfa göre gruplandığı için), ama tetikleyicinin boş-dize
// yüzünden sessizce metinsiz kalmasını önlemek için AYNI kalıp uygulanır.
const SENTINEL_SINIFSIZ = '__sinifsiz__';

function cinsiyetMetni(cinsiyet: Cinsiyet): string {
  return DISTRIBUTION_METIN.cinsiyet[cinsiyet ?? 'unspecified'];
}

// tasimaUygunMu'nun dönüş tipi (`YerlesemeSebebi | null`) 'kardes'i de
// kapsar, ama elle taşıma kilidi (spec §2 madde 3 — kardeş yalnız ÖNERİ
// motorunun ürettiği bir yerleşemedi sebebidir) bu değeri HİÇ üretmez;
// DISTRIBUTION_METIN.tasimaEngeli bu yüzden yalnız 2 anahtar taşır
// (messages.ts yorumu AYNEN). Savunma amaçlı switch — 'kardes' pratikte
// hiç çağrılmaz.
function tasimaEngelMetni(sebep: YerlesemeSebebi): string {
  switch (sebep) {
    case 'kapasite':
      return DISTRIBUTION_METIN.tasimaEngeli.kapasite;
    case 'yas_grubu':
      return DISTRIBUTION_METIN.tasimaEngeli.yas_grubu;
    default:
      return '';
  }
}

function TasimaSecici({
  satir,
  hedefler,
  referans,
  onTasi,
}: {
  satir: SatirGorunumu;
  hedefler: TasimaHedefi[];
  referans: string;
  onTasi: (childId: string, classId: string | null) => void;
}): ReactElement {
  const M = DISTRIBUTION_METIN;
  return (
    <Select
      value={satir.classId ?? SENTINEL_SINIFSIZ}
      onValueChange={(deger) => onTasi(satir.cocuk.childId, deger === SENTINEL_SINIFSIZ ? null : deger)}
    >
      <SelectTrigger aria-label={M.satir.tasiSeciciEtiket} className="w-44 shrink-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {hedefler.map((hedef) => {
          const engel = tasimaUygunMu(satir.cocuk, hedef.sinif, hedef.sayi, referans);
          return (
            <SelectItem key={hedef.sinif.classId} value={hedef.sinif.classId} disabled={engel !== null}>
              {engel !== null ? `${hedef.sinif.ad} — ${tasimaEngelMetni(engel)}` : hedef.sinif.ad}
            </SelectItem>
          );
        })}
        <SelectItem value={SENTINEL_SINIFSIZ}>{M.satir.sinifsiz}</SelectItem>
      </SelectContent>
    </Select>
  );
}

function SatirItem({
  satir,
  hedefler,
  referans,
  onTasi,
}: {
  satir: SatirGorunumu;
  hedefler: TasimaHedefi[];
  referans: string;
  onTasi: (childId: string, classId: string | null) => void;
}): ReactElement {
  const M = DISTRIBUTION_METIN;
  const { cocuk } = satir;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
      <div className="flex min-w-0 flex-col">
        <span
          className="text-body font-semibold text-natural-text"
          aria-label={`${M.satir.adSoyad}: ${cocuk.ad} ${cocuk.soyad}`}
        >
          {cocuk.ad} {cocuk.soyad}
        </span>
        <div className="flex flex-wrap gap-x-2 text-caption text-natural-text-muted">
          <span>
            {M.satir.yas}: {satir.yas}
          </span>
          <span aria-label={`${M.satir.cinsiyetEtiket}: ${cinsiyetMetni(cocuk.cinsiyet)}`}>
            {cinsiyetMetni(cocuk.cinsiyet)}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {satir.kardes ? <Badge tone="info">{M.satir.kardesRozeti}</Badge> : null}
        {cocuk.ozelEgitim ? <Badge tone="warning">{M.satir.ozelEgitimRozeti}</Badge> : null}
      </div>
      {!satir.sabit ? (
        <div className="ml-auto">
          <TasimaSecici satir={satir} hedefler={hedefler} referans={referans} onTasi={onTasi} />
        </div>
      ) : null}
    </li>
  );
}

export function SinifKarti({ gorunum, hedefler, referans, onTasi }: SinifKartiProps): ReactElement {
  const M = DISTRIBUTION_METIN;
  const { sinif, satirlar, ozet } = gorunum;
  const kovaGirdileri = Object.entries(ozet.kovalar);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{sinif.ad}</CardTitle>
          <span className="text-body font-semibold text-natural-text">{M.sinifKarti.doluluk(ozet.sayi, sinif.kapasite)}</span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-natural-text-secondary">
          <span>
            {M.sinifKarti.kiz}: {ozet.kiz}
          </span>
          <span>
            {M.sinifKarti.erkek}: {ozet.erkek}
          </span>
          <span>
            {M.sinifKarti.ozelEgitim}: {ozet.ozelEgitim}
          </span>
        </div>
        {kovaGirdileri.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {kovaGirdileri.map(([kova, sayi]) => (
              <span key={kova} className={cn(ROZET_BICIM, KOVA_ACCENT)}>
                {M.sinifKarti.kovaOgesi(kova, sayi)}
              </span>
            ))}
          </div>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto relative">
          <ul className="flex flex-col divide-y divide-natural-border-subtle">
            {satirlar.map((satir) => (
              <SatirItem key={satir.cocuk.childId} satir={satir} hedefler={hedefler} referans={referans} onTasi={onTasi} />
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
