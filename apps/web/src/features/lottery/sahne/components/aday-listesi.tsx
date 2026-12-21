// features/lottery/sahne/components/aday-listesi.tsx — G41 Görev 18, Faz A
// (§6.2 "aday listesi (aday no + grup; ayar açıksa baş harf)"). İstemci-yerel
// aday no süzgeci (sunucuya HİÇBİR istek gitmez — dizi zaten sayfa yükünde).
import { useMemo, useState } from 'react';
import { SearchX } from 'lucide-react';
import { Input } from '../../../../components/ui/input';
import { EmptyState } from '../../../../components/ui/empty-state';
import { VeriTablosu, VeriKarti } from '../../../../components/ui/veri-tablosu';
import type { KuraPublicEntry } from '../api';
import { KURA_PUBLIC_METIN } from '../messages';

export interface AdayListesiProps {
  entries: readonly KuraPublicEntry[];
  grupEtiketleri: ReadonlyMap<string, string>;
}

export function AdayListesi({ entries, grupEtiketleri }: AdayListesiProps) {
  const t = KURA_PUBLIC_METIN.adayListesi;
  const [suzgec, setSuzgec] = useState('');

  const gosterilenler = useMemo(() => {
    const kirpilmis = suzgec.trim();
    if (kirpilmis === '') return entries;
    return entries.filter((e) => String(e.candidateNo).includes(kirpilmis));
  }, [entries, suzgec]);

  if (entries.length === 0) {
    return <EmptyState title={t.bos} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <Input
        value={suzgec}
        onChange={(e) => setSuzgec(e.target.value)}
        placeholder={t.suzgecPlaceholder}
        inputMode="numeric"
        aria-label={t.suzgecPlaceholder}
      />
      {gosterilenler.length === 0 ? (
        <EmptyState icon={<SearchX size={28} aria-hidden />} title={t.suzgecSonucYok} />
      ) : (
        // G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
        // KAMU sayfası: ad maskesi GEVŞETİLMEZ — kart baslik YALNIZ aday no
        // (`candidateNo`), İsim alanı YALNIZ `initials` varsa görünür (tam
        // ad hiçbir zaman gösterilmez, sütunlar/isterler AYNEN).
        <VeriTablosu
          etiket={t.baslik}
          kolonlar={[
            t.kolonAdayNo,
            t.kolonGrup,
            ...(gosterilenler.some((e) => e.initials) ? [t.kolonIsim] : []),
          ]}
          kartlar={gosterilenler.map((e) => (
            <VeriKarti
              key={e.candidateNo}
              baslik={<span className="tabular-mono">{e.candidateNo}</span>}
              ariaLabel={`${t.kolonAdayNo} ${e.candidateNo}`}
              alanlar={[
                { etiket: t.kolonGrup, deger: grupEtiketleri.get(e.group) ?? e.group },
                ...(e.initials ? [{ etiket: t.kolonIsim, deger: e.initials }] : []),
              ]}
            />
          ))}
        >
          {gosterilenler.map((e) => (
            <tr key={e.candidateNo} className="border-b border-natural-border-subtle last:border-0">
              <td className="tabular-mono py-2 pr-4 text-natural-text">{e.candidateNo}</td>
              <td className="py-2 pr-4 text-natural-text-secondary">{grupEtiketleri.get(e.group) ?? e.group}</td>
              {e.initials ? <td className="py-2 text-natural-text-secondary">{e.initials}</td> : null}
            </tr>
          ))}
        </VeriTablosu>
      )}
    </div>
  );
}
