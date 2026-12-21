// features/lottery/sahne/components/sonuc-listesi.tsx — G41 Görev 18, Faz C
// (§6.2 "grup bazında listeler (aday no + sınıf adı)"). Ceremony devri
// (kontrolör eki): kader-bağlı yedek biletler sahnede `ticket` adımı ALMAZ,
// ama BURADA — PUBLIC `results`ten okunduğu için — otomatik olarak yer alır
// (sunucu motoru zaten onları `reserve`/`placed` bir sonuç satırı olarak
// yazmıştı). `class_name`/`rank`/`direct_block` HER ZAMAN `results`ten —
// yerel motor koşumundan DEĞİL (bu bileşen `dogrulama.ts`i hiç import etmez).
import { useMemo, useState } from 'react';
import { SearchX } from 'lucide-react';
import { Badge } from '../../../../components/ui/badge';
import { Input } from '../../../../components/ui/input';
import { EmptyState } from '../../../../components/ui/empty-state';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { VeriTablosu, VeriKarti } from '../../../../components/ui/veri-tablosu';
import type { KuraPublicResultRow } from '../api';
import { KURA_PUBLIC_METIN } from '../messages';

export interface SonucListesiProps {
  results: readonly KuraPublicResultRow[];
  gruplar: readonly { key: string; label: string }[];
}

function durumEtiketi(row: KuraPublicResultRow): { metin: string; tone: 'info' | 'success' | 'neutral' } {
  const t = KURA_PUBLIC_METIN.sonuc;
  if (row.kind === 'dogrudan') return { metin: t.durumDogrudan, tone: 'info' };
  if (row.outcome === 'placed') return { metin: t.durumAsil, tone: 'success' };
  return { metin: t.durumYedek, tone: 'neutral' };
}

function GrupTablosu({ satirlar, suzgecAktif }: { satirlar: readonly KuraPublicResultRow[]; suzgecAktif: boolean }) {
  const t = KURA_PUBLIC_METIN.sonuc;
  if (satirlar.length === 0) {
    // Düzeltme turu 1 (Orta/Düşük #16) — süzgeç ETKİNKEN boş sonuç "bu grupta
    // aday yok" DEĞİL, "bu numarada eşleşen aday yok" demeli (iki farklı
    // durum, iki farklı mesaj).
    return (
      <EmptyState
        icon={<SearchX size={28} aria-hidden />}
        title={suzgecAktif ? t.adayNoSuzgecBulunamadi : t.bosGrup}
      />
    );
  }
  return (
    // G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`. KAMU
    // sayfası: kart baslik YALNIZ aday no, rozet sonuç Badge'i (mevcut
    // `durumEtiketi` tone/metin AYNEN), alan Sınıf.
    <VeriTablosu
      etiket={t.baslik}
      kolonlar={[t.kolonAdayNo, t.kolonDurum, t.kolonSinif]}
      kartlar={satirlar.map((row) => {
        const durum = durumEtiketi(row);
        return (
          <VeriKarti
            key={`${row.group}-${row.candidateNo}`}
            baslik={<span className="tabular-mono">{row.candidateNo}</span>}
            ariaLabel={`${t.kolonAdayNo} ${row.candidateNo}`}
            rozet={<Badge tone={durum.tone}>{durum.metin}</Badge>}
            alanlar={[{ etiket: t.kolonSinif, deger: row.className ?? '—' }]}
          />
        );
      })}
    >
      {satirlar.map((row) => {
        const durum = durumEtiketi(row);
        return (
          <tr key={`${row.group}-${row.candidateNo}`} className="border-b border-natural-border-subtle last:border-0">
            <td className="tabular-mono py-2 pr-4 text-natural-text">{row.candidateNo}</td>
            <td className="py-2 pr-4">
              <Badge tone={durum.tone}>{durum.metin}</Badge>
            </td>
            <td className="py-2 text-natural-text-secondary">{row.className ?? '—'}</td>
          </tr>
        );
      })}
    </VeriTablosu>
  );
}

export function SonucListesi({ results, gruplar }: SonucListesiProps) {
  const t = KURA_PUBLIC_METIN.sonuc;
  const [suzgec, setSuzgec] = useState('');

  const suzulmusSonuclar = useMemo(() => {
    const kirpilmis = suzgec.trim();
    if (kirpilmis === '') return results;
    return results.filter((r) => String(r.candidateNo).includes(kirpilmis));
  }, [results, suzgec]);

  if (gruplar.length === 0) {
    return <EmptyState title={t.bosGrup} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <Input
        value={suzgec}
        onChange={(e) => setSuzgec(e.target.value)}
        placeholder={t.adayNoSuzgecPlaceholder}
        inputMode="numeric"
        aria-label={t.adayNoSuzgecPlaceholder}
      />
      <Tabs defaultValue={gruplar[0]?.key}>
        <TabsList>
          {gruplar.map((g) => (
            <TabsTrigger key={g.key} value={g.key}>
              {t.grupSekmesi(g.label)}
            </TabsTrigger>
          ))}
        </TabsList>
        {gruplar.map((g) => (
          <TabsContent key={g.key} value={g.key}>
            <GrupTablosu
              satirlar={suzulmusSonuclar.filter((r) => r.group === g.key).sort((a, b) => a.rank - b.rank)}
              suzgecAktif={suzgec.trim() !== ''}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
