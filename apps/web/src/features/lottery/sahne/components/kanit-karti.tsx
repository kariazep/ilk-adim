// features/lottery/sahne/components/kanit-karti.tsx — G41 Görev 18, Faz B/C
// (§5.5 kanıt zinciri, §6.2 "assignment_hash gösterimi + name_commitment").
// `name_commitment`/`se_commitment` BİLEREK burada YOK (kişi bazlı veri);
// bu kart YALNIZ kuranın GENEL bütünlüğünü (çekiliş) ve dağıtım sınır
// denetimini gösterir.
import { ShieldCheck, ShieldQuestion } from 'lucide-react';
import { drandRoundUrl } from '@shared/lottery-beacon';
import { Badge } from '../../../../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../../../components/ui/card';
import type { KuraDogrulamaSonucu } from '../dogrulama';
import { KURA_PUBLIC_METIN } from '../messages';

export interface KanitKartiProps {
  dogrulama: KuraDogrulamaSonucu | null;
  seed: string | undefined;
  mixSeed: string | undefined;
  resultHash: string | undefined;
  assignmentHash: string | undefined;
  beaconRound: number | string | null;
}

function DurumRozeti({ ok }: { ok: boolean | null }) {
  const t = KURA_PUBLIC_METIN.kanit;
  if (ok === null) {
    return <Badge tone="neutral">{t.durumUygulanamaz}</Badge>;
  }
  return <Badge tone={ok ? 'success' : 'danger'}>{ok ? t.durumEslesiyor : t.durumEslesmiyor}</Badge>;
}

function HashSatiri({ etiket, deger, ok }: { etiket: string; deger: string | null | undefined; ok?: boolean | null }) {
  return (
    <div className="flex flex-col gap-1 border-t border-natural-border-subtle pt-3 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <dt className="text-caption text-natural-text-muted">{etiket}</dt>
        {ok !== undefined ? <DurumRozeti ok={ok} /> : null}
      </div>
      <dd className="break-all font-mono text-caption text-natural-text">{deger ?? '—'}</dd>
    </div>
  );
}

export function KanitKarti({ dogrulama, seed, mixSeed, resultHash, assignmentHash, beaconRound }: KanitKartiProps) {
  const t = KURA_PUBLIC_METIN.kanit;
  const beaconUrl = drandRoundUrl(beaconRound);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="font-display font-bold">{t.baslik}</CardTitle>
            {dogrulama ? (
              <span className="inline-flex items-center gap-2">
                {dogrulama.tamDogrulandi ? (
                  <ShieldCheck size={20} aria-hidden className="text-semantic-success" />
                ) : (
                  <ShieldQuestion size={20} aria-hidden className="text-semantic-danger" />
                )}
                <Badge tone={dogrulama.tamDogrulandi ? 'success' : 'danger'}>
                  {dogrulama.tamDogrulandi ? t.durumEslesiyor : t.durumEslesmiyor}
                </Badge>
              </span>
            ) : null}
          </div>
          <p className="text-body text-natural-text-secondary">{t.aciklama}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <HashSatiri etiket={t.rulesHash} deger={dogrulama?.rulesHash} ok={dogrulama?.rulesHashOk} />
          <HashSatiri etiket={t.payloadHash} deger={dogrulama?.payloadHash} ok={dogrulama?.payloadHashOk} />
          <HashSatiri etiket={t.seed} deger={seed} ok={dogrulama?.seedHashOk} />
          <HashSatiri etiket={t.mixSeed} deger={dogrulama?.mixSeedHex ?? mixSeed} ok={dogrulama?.mixSeedOk} />
          <HashSatiri etiket={t.resultHash} deger={dogrulama?.resultHash ?? resultHash} ok={dogrulama?.resultHashOk} />
          <HashSatiri etiket={t.assignmentHash} deger={assignmentHash} />
          <div className="flex flex-col gap-1 border-t border-natural-border-subtle pt-3">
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
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{t.sinirDenetimiBaslik}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {dogrulama ? (
            <Badge tone={dogrulama.sinirDenetimi.ok ? 'success' : 'danger'}>
              {dogrulama.sinirDenetimi.ok
                ? t.sinirDenetimiTamam
                : t.sinirDenetimiIhlal(dogrulama.sinirDenetimi.ihlaller.length)}
            </Badge>
          ) : (
            <Badge tone="neutral">{t.durumUygulanamaz}</Badge>
          )}
          <p className="text-caption text-natural-text-muted">{t.assignmentAciklama}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{t.algoritmaBaslik}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-body text-natural-text-secondary">{t.algoritmaMetin}</p>
        </CardContent>
      </Card>
    </div>
  );
}
