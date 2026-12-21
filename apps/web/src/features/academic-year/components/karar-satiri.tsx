import type { ReactElement } from 'react';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Badge } from '../../../components/ui/badge';
import { ACADEMIC_YEAR_METIN } from '../messages';
import type { KararSatiriProps, DevirKarari, YerlesemeSebebi } from '../tipler';

// features/academic-year/components/karar-satiri.tsx — G67-C Görev 1
// (Sonnet-A; spec §4). Karar adımının tek satırı: ad soyad + yaş + rozetler
// (Kardeş — kategori/kimlik etiketi, §9.4 gereği Badge ALMAZ, accent pill;
// Özel eğitim/İzinli — Badge, mevcut 5 tone içinden yalnız neutral/info) +
// karar Select'i (terfi hedefleri + sınıfsız/mezun/ayrıldı sentinel'leri,
// kilitli hedefler `devirKarariUygunMu` sebebiyle disabled + sebep metni).
// SAF bileşen — hook/context YOK.
const SENTINEL_SINIFSIZ = '__sinifsiz__';
const SENTINEL_MEZUN = '__mezun__';
const SENTINEL_AYRILDI = '__ayrildi__';

// `devirKarariUygunMu` yalnız 'kapasite' | 'yas_grubu' | null döner
// (`YerlesemeSebebi` tipi 'kardes'i de taşır ama bu fonksiyon HİÇ üretmez) —
// messages.ts'in `karar.kilit` sözlüğü de bu yüzden yalnız İKİ anahtar taşır
// (görev kartı arayüzler notu AYNEN).
const KILIT_METNI: Partial<Record<YerlesemeSebebi, string>> = ACADEMIC_YEAR_METIN.karar.kilit;

function degerHesapla(karar: DevirKarari, classKey: string | null): string {
  if (karar === 'terfi') return classKey ?? SENTINEL_SINIFSIZ;
  if (karar === 'mezun') return SENTINEL_MEZUN;
  if (karar === 'ayrildi') return SENTINEL_AYRILDI;
  return SENTINEL_SINIFSIZ;
}

function degerCoz(deger: string): { karar: DevirKarari; classKey: string | null } {
  if (deger === SENTINEL_SINIFSIZ) return { karar: 'sinifsiz', classKey: null };
  if (deger === SENTINEL_MEZUN) return { karar: 'mezun', classKey: null };
  if (deger === SENTINEL_AYRILDI) return { karar: 'ayrildi', classKey: null };
  return { karar: 'terfi', classKey: deger };
}

export function KararSatiri({ gorunum, plan, kararKilidi, onKarar }: KararSatiriProps): ReactElement {
  const M = ACADEMIC_YEAR_METIN;
  const { cocuk } = gorunum;
  const adSoyad = `${cocuk.firstName} ${cocuk.lastName}`;

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
      <div className="flex min-w-0 flex-col">
        <span className="text-body font-semibold text-natural-text">{adSoyad}</span>
        <span className="text-caption text-natural-text-muted">{M.karar.satir.yas(gorunum.yas)}</span>
      </div>
      <div className="flex items-center gap-1.5">
        {gorunum.kardes ? (
          <span className="inline-flex h-6 items-center rounded-lg bg-natural-accent/10 px-2 text-caption font-semibold text-natural-accent">
            {M.karar.satir.kardes}
          </span>
        ) : null}
        {cocuk.specialEducation ? <Badge tone="info">{M.karar.satir.ozelEgitim}</Badge> : null}
        {gorunum.izinli ? <Badge tone="neutral">{M.karar.satir.izinli}</Badge> : null}
      </div>
      <div className="ml-auto">
        <Select
          value={degerHesapla(gorunum.karar, gorunum.classKey)}
          onValueChange={(deger) => {
            const cozum = degerCoz(deger);
            onKarar(cocuk.childId, cozum.karar, cozum.classKey);
          }}
        >
          <SelectTrigger aria-label={M.karar.satir.kararEtiketi(adSoyad)} className="w-44 shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {plan.map((p) => {
              const sebep = kararKilidi(cocuk.childId, 'terfi', p.key);
              const kilitMetni = sebep ? KILIT_METNI[sebep] : undefined;
              return (
                <SelectItem key={p.key} value={p.key} disabled={sebep !== null}>
                  {kilitMetni ? `${p.name} — ${kilitMetni}` : p.name}
                </SelectItem>
              );
            })}
            <SelectItem value={SENTINEL_SINIFSIZ}>{M.karar.secenekler.sinifsiz}</SelectItem>
            <SelectItem value={SENTINEL_MEZUN}>{M.karar.secenekler.mezun}</SelectItem>
            <SelectItem value={SENTINEL_AYRILDI}>{M.karar.secenekler.ayrildi}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </li>
  );
}
