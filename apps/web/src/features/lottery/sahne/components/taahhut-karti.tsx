// features/lottery/sahne/components/taahhut-karti.tsx — G41 Görev 18, Faz A
// (§6.2 "taahhüt kartı (hash'ler + beacon turu bağlantısı + lock_no)").
// Kilit anında dondurulmuş kanıtları gösterir — çekilişten ÖNCE, henüz
// `seed` açıklanmadan (yalnız `rules_hash`/`payload_hash`/`seed_hash`/
// `beacon_round` — locked'da `seed` HİÇ dönmez, §6.2 veri yolu notu).
import { drandRoundUrl } from '@shared/lottery-beacon';
import { Card, CardContent, CardHeader, CardTitle } from '../../../../components/ui/card';
import { KURA_PUBLIC_METIN } from '../messages';

export interface TaahhutKartiProps {
  lockNo: number;
  rulesHash: string | null;
  payloadHash: string | null;
  seedHash: string | null;
  beaconRound: number | string | null;
}

function HashSatiri({ etiket, deger }: { etiket: string; deger: string | null }) {
  return (
    <div>
      <dt className="text-caption text-natural-text-muted">{etiket}</dt>
      <dd className="break-all font-mono text-caption text-natural-text">{deger ?? '—'}</dd>
    </div>
  );
}

export function TaahhutKarti({ lockNo, rulesHash, payloadHash, seedHash, beaconRound }: TaahhutKartiProps) {
  const t = KURA_PUBLIC_METIN.taahhut;
  const beaconUrl = drandRoundUrl(beaconRound);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display font-bold">{t.baslik}</CardTitle>
        <p className="text-body text-natural-text-secondary">{t.aciklama}</p>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-caption text-natural-text-muted">{t.lockNo}</dt>
            <dd className="tabular-mono text-body text-natural-text">{lockNo}</dd>
          </div>
          <div>
            <dt className="text-caption text-natural-text-muted">{t.beaconRound}</dt>
            <dd className="text-body text-natural-text">
              {beaconUrl ? (
                <a
                  href={beaconUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-natural-accent underline-offset-4 hover:underline"
                >
                  {beaconRound} — {t.beaconLink}
                </a>
              ) : (
                (beaconRound ?? '—')
              )}
            </dd>
          </div>
          <HashSatiri etiket={t.rulesHash} deger={rulesHash} />
          <HashSatiri etiket={t.payloadHash} deger={payloadHash} />
          <HashSatiri etiket={t.seedHash} deger={seedHash} />
        </dl>
      </CardContent>
    </Card>
  );
}
