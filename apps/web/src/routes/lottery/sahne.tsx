// routes/lottery/sahne.tsx — G41 Görev 18 / Y7-4. Kura töreni Sahne sayfası
// (spec docs/superpowers/specs/2026-08-27-kura-v2-design.md §6.2): salonda
// projeksiyona yansıtılır, her zaman sahne kipindedir. Kura ekranındaki
// "Sahne Modu" düğmesinden açılır; oturum ister (RequireOrg içinde) ama
// Kabuğu kendine aittir: kendi minimal header'ı, AppShell'in DIŞINDA.
//
// FAZLAR (§6.2 AYNEN):
//   Faz 0 — Hazırlanıyor (`draft ∧ unlock_count>0`): zaman çizelgesi, aday
//     listesi/taahhüt GİZLİ. Hiç kilitlenmemiş taslak → "Kura bulunamadı"
//     (RPC'lerin İKİSİ DE `kura_bulunamadi` fırlatır).
//   Faz A — Duyuru (`locked`): geri sayım (server_now drift düzeltmeli),
//     gruplar, kurallar, taahhüt kartı, aday listesi.
//   Faz B — Tören (`drawn`): tarayıcı payload+tohumları alıp çekilişi TAM
//     üretir (dogrulama.ts), sahne oynatıcı (components/sahne.tsx) tam-bleed
//     oynar.
//   Faz C — Sonuç (`drawn`/`approved`): grup listeleri + kanıt kartı + zaman
//     çizelgesi. `approved`da sahne OYNATILMAZ (bilinçli tasarım kararı —
//     aşağıdaki yorum) — doğrudan statik sonuç.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { SearchX, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { geriSayimBicimle, buildCeremonyTimeline } from '@shared/lottery-ceremony';
import { verifyLotteryIntegrity } from '@shared/lottery';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { EmptyState } from '../../components/ui/empty-state';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Skeleton } from '../../components/ui/skeleton';
import { Logo } from '../../components/brand/Logo';
import { PublicTemaDugmesi } from '../../components/layout/public-tema-dugmesi';
import { URUN_ADI } from '../../lib/brand';
import {
  fetchKuraPublicPayload,
  fetchKuraStatus,
  type KuraPublicPayloadV1,
  type KuraPublicPayloadV2,
  type KuraStatus,
} from '../../features/lottery/sahne/api';
import {
  kuraCekilisiniDogrula,
  sahneIcinTamSonucOlustur,
  type KuraDogrulamaSonucu,
} from '../../features/lottery/sahne/dogrulama';
import {
  KURA_CEREMONY_STAGE_METIN,
  KURA_PUBLIC_METIN,
  KURA_STATUS_METIN,
  KURA_STATUS_TONE,
} from '../../features/lottery/sahne/messages';
import { TaahhutKarti } from '../../features/lottery/sahne/components/taahhut-karti';
import { AdayListesi } from '../../features/lottery/sahne/components/aday-listesi';
import { ZamanCizelgesi } from '../../features/lottery/sahne/components/zaman-cizelgesi';
import { Sahne } from '../../features/lottery/sahne/components/sahne';
import { SahneHataSiniri } from '../../features/lottery/sahne/components/sahne-hata-siniri';
import { SonucListesi } from '../../features/lottery/sahne/components/sonuc-listesi';
import { KanitKarti } from '../../features/lottery/sahne/components/kanit-karti';

// ── Poll stratejisi (§6.2 "Veri yolu" — durum sorgusu) ─────────────────────
// `ceremony_at − 30 dk`'dan `drawn` görülene dek 3 s; diğer zamanlarda 60 s;
// `drawn`/`approved` GÖRÜLDÜKTEN SONRA poll durur (durum artık değişmeyecek
// — approve/yedek çağırma olayları AYRI, bu sayfa canlı olay akışı İZLEMEZ,
// yalnız sayfa yenilenince güncellenir).
function pollAraligiMs(status: KuraStatus | undefined): number | false {
  if (!status) return 60_000;
  if (status.status === 'drawn' || status.status === 'approved') return false;
  if (status.status === 'draft') return 60_000;
  const ceremonyAtMs = status.ceremonyAt ? new Date(status.ceremonyAt).getTime() : null;
  if (ceremonyAtMs === null) return 60_000;
  const yakinPencerede = Date.now() >= ceremonyAtMs - 30 * 60_000;
  return yakinPencerede ? 3_000 : 60_000;
}

function formatIstanbul(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parts = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}

// ── Kabuk ───────────────────────────────────────

function Kabuk({ children, tamBleed = false }: { children: ReactNode; tamBleed?: boolean }) {
  if (tamBleed) {
    return <div className="min-h-dvh bg-natural-surface p-6">{children}</div>;
  }
  return (
    <div className="min-h-dvh bg-natural-surface">
      <header className="border-b border-natural-border-subtle bg-natural-surface-raised">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-6 py-4">
          <span className="inline-flex items-center gap-3">
            <Logo size={32} />
            <p className="text-body font-display font-bold text-natural-text">{URUN_ADI}</p>
          </span>
          <PublicTemaDugmesi />
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-8 p-6">{children}</main>
    </div>
  );
}

function mapKuraHata(error: Error): string {
  const t = KURA_PUBLIC_METIN.hatalar;
  // Adresteki kimlik uuid değilse Postgres çağrıyı bu iletiyle reddeder.
  return error.message.includes('invalid input syntax for type uuid') ? t.gecersiz_girdi : t.bilinmeyen;
}

export default function LotterySahnePage() {
  const { lotteryId } = useParams<{ lotteryId: string }>();

  const statusQuery = useQuery({
    queryKey: ['kura-sahne-durum', lotteryId],
    queryFn: () => fetchKuraStatus(lotteryId as string),
    enabled: Boolean(lotteryId),
    retry: false,
    // Düzeltme turu 1 (B10, kontrolör kararı) — sorgu HATA durumundaysa
    // (ör. kura_bulunamadi) `query.state.data`
    // zaten `undefined` olur ve eski kod bunu "henüz veri yok, 60s sonra
    // tekrar dene"yle KARIŞTIRIP sonsuza dek pollamaya devam ederdi —
    // hata durumunda poll AÇIKÇA durur (yalnız kullanıcının "Tekrar dene"
    // düğmesiyle yeniden denenir).
    refetchInterval: (query) => (query.state.status === 'error' ? false : pollAraligiMs(query.state.data)),
  });

  const publicQuery = useQuery({
    queryKey: [
      'kura-sahne-yuk',
      lotteryId,
      statusQuery.data?.status,
      statusQuery.data?.lockNo,
      statusQuery.data?.eventCount,
    ],
    queryFn: () => fetchKuraPublicPayload(lotteryId as string),
    enabled: Boolean(lotteryId) && statusQuery.isSuccess,
    retry: false,
  });

  const hata = statusQuery.error ?? publicQuery.error;
  if (!lotteryId || hata?.message.includes('kura_bulunamadi')) {
    return (
      <Kabuk>
        <NotFoundBlock />
      </Kabuk>
    );
  }

  if (statusQuery.isPending) {
    return (
      <Kabuk>
        <YukleniyorBlock />
      </Kabuk>
    );
  }

  if (statusQuery.isError) {
    return (
      <Kabuk>
        <HataBlock mesaj={mapKuraHata(statusQuery.error)} tekrarDene={() => void statusQuery.refetch()} />
      </Kabuk>
    );
  }

  if (publicQuery.isPending) {
    return (
      <Kabuk>
        <YukleniyorBlock />
      </Kabuk>
    );
  }

  if (publicQuery.isError) {
    return (
      <Kabuk>
        <HataBlock mesaj={mapKuraHata(publicQuery.error)} tekrarDene={() => void publicQuery.refetch()} />
      </Kabuk>
    );
  }

  const data = publicQuery.data;

  if (data.engine === 'v1') {
    return (
      <Kabuk>
        <V1SonucKarti sonuc={data} />
      </Kabuk>
    );
  }

  if (data.status === 'draft') {
    return (
      <Kabuk>
        <Faz0Icerik data={data} />
      </Kabuk>
    );
  }

  if (data.status === 'locked') {
    return (
      <Kabuk>
        <FazAIcerik data={data} serverNow={statusQuery.data?.serverNow} />
      </Kabuk>
    );
  }

  // drawn / approved — Faz B (yalnız drawn) + Faz C.
  return (
    <Kabuk tamBleed={data.status === 'drawn'}>
      <FazBCIcerik data={data} serverNow={statusQuery.data?.serverNow} />
    </Kabuk>
  );
}

// ════════════════════════════════════════════════════════════════════
// Ortak alt bloklar (bulunamadı / yükleniyor / hata)
// ════════════════════════════════════════════════════════════════════

function NotFoundBlock() {
  const t = KURA_PUBLIC_METIN.bulunamadi;
  return (
    <EmptyState icon={<SearchX size={32} aria-hidden />} title={t.baslik} description={t.aciklama} titleAs="h1" />
  );
}

function YukleniyorBlock() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function HataBlock({ mesaj, tekrarDene }: { mesaj: string; tekrarDene: () => void }) {
  const t = KURA_PUBLIC_METIN.hata;
  return (
    <EmptyState
      title={t.baslik}
      description={mesaj}
      titleAs="h1"
      action={
        <Button variant="secondary" onClick={tekrarDene}>
          {t.tekrarDene}
        </Button>
      }
    />
  );
}

function Baslik({ baslik, donem, status }: { baslik: string; donem: string; status: 'draft' | 'locked' | 'drawn' | 'approved' }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-title font-display font-bold text-natural-text">{baslik}</h1>
        <div className="flex items-center gap-2">
          {/* Düzeltme turu 1 (Orta/Düşük #12) — DÖNEM bir KİMLİK etiketidir
              (§9.4 md.7), semantic Badge tone ALMAZ; sade metin olarak
              yazılır. DURUM ayrı, kendi semantic Badge'inde. */}
          <span className="text-caption font-semibold text-natural-text-muted">{donem}</span>
          <Badge tone={KURA_STATUS_TONE[status]}>{KURA_STATUS_METIN[status]}</Badge>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// Faz 0 — Hazırlanıyor
// ════════════════════════════════════════════════════════════════════

function Faz0Icerik({ data }: { data: KuraPublicPayloadV2 }) {
  const t = KURA_PUBLIC_METIN.faz0;
  return (
    <div className="flex flex-col gap-8">
      <Baslik baslik={data.title} donem={data.period} status={data.status} />
      <EmptyState title={t.baslik} description={t.aciklama} />
      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-semibold text-natural-text">{KURA_PUBLIC_METIN.zamanCizelgesi.baslik}</h2>
        <ZamanCizelgesi events={data.events ?? []} />
      </section>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// Faz A — Duyuru
// ════════════════════════════════════════════════════════════════════

// "Aday numaram" kutusu (§6.2 AYNEN — aday listesinin GENEL süzgecinden AYRI
// bir hızlı-bul kutusu): kendi grubunu tek satırda gösterir, tüm listeyi
// taramaya gerek KALMADAN. Tamamı YEREL (sunucuya istek GİTMEZ).
function AdayNumaramKutusu({
  entries,
  grupEtiketleri,
}: {
  entries: readonly { candidateNo: number; group: string }[];
  grupEtiketleri: ReadonlyMap<string, string>;
}) {
  const t = KURA_PUBLIC_METIN.duyuru;
  const [deger, setDeger] = useState('');
  const kirpilmis = deger.trim();
  const bulunan = kirpilmis === '' ? null : (entries.find((e) => String(e.candidateNo) === kirpilmis) ?? undefined);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display font-bold">{t.adayNumaramBaslik}</CardTitle>
        <p className="text-body text-natural-text-secondary">{t.adayNumaramAciklama}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Label htmlFor="aday-numaram">{t.adayNumaramBaslik}</Label>
        <Input
          id="aday-numaram"
          value={deger}
          onChange={(e) => setDeger(e.target.value)}
          placeholder={t.adayNumaramPlaceholder}
          inputMode="numeric"
        />
        {bulunan === undefined ? (
          <p className="text-body text-semantic-danger">{t.adayNumaramBulunamadi}</p>
        ) : bulunan ? (
          <p className="text-body text-natural-text">
            {grupEtiketleri.get(bulunan.group) ?? bulunan.group}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function FazAIcerik({ data, serverNow }: { data: KuraPublicPayloadV2; serverNow: string | undefined }) {
  const t = KURA_PUBLIC_METIN.duyuru;
  const [now, setNow] = useState(() => Date.now());
  const [driftMs, setDriftMs] = useState(0);

  useEffect(() => {
    if (serverNow) setDriftMs(new Date(serverNow).getTime() - Date.now());
  }, [serverNow]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const ceremonyAtMs = data.ceremonyAt ? new Date(data.ceremonyAt).getTime() : null;
  const kalanMs = ceremonyAtMs !== null ? ceremonyAtMs - (now + driftMs) : null;

  const gruplar = data.payload?.rules.age_groups ?? [];
  const kontenjanByKey = new Map((data.payload?.groups ?? []).map((g) => [g.key, g] as const));
  // Düzeltme turu 1 (Orta/Düşük #15) — `duyuru.grupAday`in ölü kalmasını
  // önler: PUBLIC yanıtındaki `entries` dizisinden grup başına aday SAYISI
  // (havuzdaki TÜM adaylar — doğrudan/kura ayrımı YAPILMAZ, o ayrım zaten
  // `grupDogrudan` satırında AYRI gösteriliyor).
  const adaySayisiByGrup = new Map<string, number>();
  for (const e of data.entries ?? []) {
    adaySayisiByGrup.set(e.group, (adaySayisiByGrup.get(e.group) ?? 0) + 1);
  }

  return (
    <div className="flex flex-col gap-8">
      <Baslik baslik={data.title} donem={data.period} status={data.status} />

      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{t.geriSayimBaslik}</CardTitle>
        </CardHeader>
        <CardContent>
          {kalanMs !== null && kalanMs > 0 ? (
            <p className="tabular-mono text-display font-bold text-natural-text">{geriSayimBicimle(kalanMs)}</p>
          ) : (
            <p className="text-title font-semibold text-natural-text">
              {data.ceremonyStage ? KURA_CEREMONY_STAGE_METIN[data.ceremonyStage] : t.geriSayimGecti}
            </p>
          )}
        </CardContent>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-semibold text-natural-text">{t.gruplarBaslik}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {gruplar.map((g) => {
            const kontenjan = kontenjanByKey.get(g.key);
            return (
              <Card key={g.key}>
                <CardContent className="flex flex-col gap-2 py-5">
                  <p className="text-body font-semibold text-natural-text">{g.label}</p>
                  <dl className="grid grid-cols-2 gap-2 text-caption text-natural-text-secondary">
                    <div>
                      <dt className="text-natural-text-muted">{t.grupKontenjan}</dt>
                      <dd className="tabular-mono">{g.quota}</dd>
                    </div>
                    <div>
                      <dt className="text-natural-text-muted">{t.grupYedek}</dt>
                      <dd className="tabular-mono">{g.reserve_count}</dd>
                    </div>
                    <div>
                      <dt className="text-natural-text-muted">{t.grupAday}</dt>
                      <dd className="tabular-mono">{adaySayisiByGrup.get(g.key) ?? 0}</dd>
                    </div>
                    <div>
                      <dt className="text-natural-text-muted">{t.grupDogrudan}</dt>
                      <dd className="tabular-mono">{kontenjan?.direct_count ?? 0}</dd>
                    </div>
                    <div>
                      <dt className="text-natural-text-muted">{t.grupSe}</dt>
                      <dd className="tabular-mono">{kontenjan?.se_count ?? 0}</dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-subtitle font-semibold text-natural-text">{t.kurallarBaslik}</h2>
        <ul className="flex flex-col gap-1 text-body text-natural-text-secondary">
          <li>{t.kural1}</li>
          <li>{t.kural2}</li>
        </ul>
      </section>

      <TaahhutKarti
        lockNo={data.lockNo}
        rulesHash={data.rulesHash}
        payloadHash={data.payloadHash}
        seedHash={data.seedHash}
        beaconRound={data.beaconRound}
      />

      <AdayNumaramKutusu entries={data.entries ?? []} grupEtiketleri={new Map(gruplar.map((g) => [g.key, g.label]))} />

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-semibold text-natural-text">{KURA_PUBLIC_METIN.adayListesi.baslik}</h2>
        <AdayListesi entries={data.entries ?? []} grupEtiketleri={new Map(gruplar.map((g) => [g.key, g.label]))} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-semibold text-natural-text">{KURA_PUBLIC_METIN.zamanCizelgesi.baslik}</h2>
        <ZamanCizelgesi events={data.events ?? []} />
      </section>
    </div>
  );
}
// ════════════════════════════════════════════════════════════════════
// Faz B/C — Tören + Sonuç. `approved` durumunda sahne BİLİNÇLİ OYNATILMAZ
// (tasarım kararı): tören haftalar önce yapılmış, onaylanmış bir kurayı
// yeniden canlandırmak izleyene gürültüden başka bir şey katmaz — doğrudan
// statik sonuca gidilir. `drawn`da sahne HER ZAMAN render edilir (geç giren
// bile olsa yeni adım-bazlı zamanlayıcı otomatik `final_ozet`e iner, sahne
// kendiliğinden "tören tamamlandı" gösterir).
// ════════════════════════════════════════════════════════════════════

function DogrulamaRozeti({
  donduDoğrulanabilir,
  dogrulama,
}: {
  donduDoğrulanabilir: boolean;
  dogrulama: KuraDogrulamaSonucu | null | undefined;
}) {
  const t = KURA_PUBLIC_METIN.toren.dogrulama;
  if (!donduDoğrulanabilir) return null;

  const durum: 'hesaplaniyor' | 'ok' | 'hata' = !dogrulama
    ? 'hesaplaniyor'
    : dogrulama.tamDogrulandi
      ? 'ok'
      : 'hata';
  const metin = durum === 'hesaplaniyor' ? t.hesaplaniyor : durum === 'ok' ? t.dogrulandi : t.dogrulanamadi;
  const kutuSinifi =
    durum === 'ok'
      ? 'border-semantic-success/30 bg-semantic-success-bg text-semantic-success'
      : durum === 'hata'
        ? 'border-semantic-danger/30 bg-semantic-danger-bg text-semantic-danger'
        : 'border-natural-border bg-natural-surface-raised text-natural-text-secondary';

  return (
    <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${kutuSinifi}`}>
      {durum === 'ok' ? (
        <ShieldCheck size={20} aria-hidden />
      ) : durum === 'hata' ? (
        <ShieldQuestion size={20} aria-hidden />
      ) : null}
      <p className="text-body font-semibold">{metin}</p>
    </div>
  );
}

function FazBCIcerik({ data, serverNow }: { data: KuraPublicPayloadV2; serverNow: string | undefined }) {
  const t = KURA_PUBLIC_METIN;
  const donduDoğrulanabilir = Boolean(data.payload && data.seed && data.seedHash && data.rulesHash);

  const dogrulamaQuery = useQuery({
    queryKey: ['kura-dogrulama', data.payloadHash, data.seed, data.mixSeed],
    queryFn: () => kuraCekilisiniDogrula(data),
    enabled: donduDoğrulanabilir,
    // Düzeltme turu 1 (Orta/Düşük #17) — bu YEREL bir hesaplama (ağ isteği
    // DEĞİL); başarısız olursa (motor throw) TEKRAR DENEMEK aynı girdiyle
    // aynı sonucu (aynı hatayı) verir — React Query'nin varsayılan 3
    // denemesi yalnız kullanıcıyı GEREKSİZ yere bekletirdi.
    retry: false,
  });

  const gruplar = useMemo(() => data.payload?.rules.age_groups ?? [], [data.payload]);
  const grupEtiketleri = useMemo(() => new Map(gruplar.map((g) => [g.key, g.label])), [gruplar]);
  const sinifAdlari = useMemo(() => {
    const harita = new Map<string, string>();
    for (const r of data.results ?? []) {
      if (r.classId && r.className) harita.set(r.classId, r.className);
    }
    return harita;
  }, [data.results]);
  // Ceremony devri (kontrolör eki) — "direct_block aday listesi results.
  // kind='dogrudan'dan türetilir": PUBLIC `results`ten (yerel motor
  // koşumundan DEĞİL), grup başına aday no listesi.
  const dogrudanAdaylarByGrup = useMemo(() => {
    const harita = new Map<string, number[]>();
    for (const r of data.results ?? []) {
      if (r.kind !== 'dogrudan') continue;
      const liste = harita.get(r.group) ?? [];
      liste.push(r.candidateNo);
      harita.set(r.group, liste);
    }
    for (const liste of harita.values()) liste.sort((a, b) => a - b);
    return harita;
  }, [data.results]);

  // Düzeltme turu 1 (B5, kontrolör kararı) — sahne YALNIZ `resultHashOk===
  // true` iken kurulur: `engineResult` var ama hash UYUŞMUYORSA (tarayıcı
  // farklı bir sıralama üretti) animasyonlu bir "sahte" tören OYNATILMAZ —
  // aşağıdaki `DogrulamaRozeti` ❌'i belirgin gösterir, bu bölüm statik
  // sonuca düşen bir bildirime iner (EmptyState, `timeline===null` dalı).
  const timeline = useMemo(() => {
    const dogrulama = dogrulamaQuery.data;
    if (!dogrulama || dogrulama.resultHashOk !== true || !dogrulama.engineResult || !data.payload) return null;
    const tamSonuc = sahneIcinTamSonucOlustur(dogrulama.engineResult, data.results);
    return buildCeremonyTimeline(
      { rules: { age_groups: data.payload.rules.age_groups }, groups: data.payload.groups, entries: data.payload.entries },
      tamSonuc,
    );
  }, [dogrulamaQuery.data, data.payload, data.results]);

  // Düzeltme turu 1 (B1, kontrolör kararı) — İSTEMCİ saati DEĞİL, SUNUCU
  // saati (`serverNow`, durum sorgusundan) çapa alınır:
  // `initialElapsedMs = serverNowMs − drawnAtMs`. İstemcinin kendi saati
  // dakikalarca kayabilir — bu, geç giren bir izleyicinin YANLIŞ adımdan
  // (ya da hiç başlamamış bir törenin ORTASINDAN) başlamasına yol açardı.
  const drawnAtMs = data.drawnAt ? new Date(data.drawnAt).getTime() : null;
  const [initialElapsedMs] = useState(() => {
    if (drawnAtMs === null) return 0;
    const simdiMs = serverNow ? new Date(serverNow).getTime() : Date.now();
    return Math.max(0, simdiMs - drawnAtMs);
  });

  const sahneGosterilsin = data.status === 'drawn';
  // Y7-4 (G3 açıklaması) — sonuç bölümleri törenden ÖNCE açığa çıkmaz:
  // doğrulama hesaplanırken ve tören sürerken gizli; tören bitince ya da
  // oynatılamayınca (Sahne hiç kurulmadı / çöktü → `torenSuruyor` false)
  // sahnenin altında görünür. `approved` kurada sahne yok, hep görünür.
  const [torenSuruyor, setTorenSuruyor] = useState(false);
  const hesaplaniyor = donduDoğrulanabilir && dogrulamaQuery.isPending;
  const sonucGorunur = !sahneGosterilsin || (!hesaplaniyor && !torenSuruyor);

  return (
    <div className="flex flex-col gap-8">
      {sahneGosterilsin ? (
        <section id="toren" className="flex flex-col gap-3">
          {/* Düzeltme turu 1 (B6, kontrolör kararı, §6.2 zorunlu cümle) —
              "Çekiliş sonucunu tarayıcınız bağımsız üretti ✅/❌" sahnenin
              ÜSTÜNDE, ✅/❌/hesaplanıyor üç durumuyla belirgin render edilir. */}
          <DogrulamaRozeti donduDoğrulanabilir={donduDoğrulanabilir} dogrulama={dogrulamaQuery.data} />
          <SahneHataSiniri>
            {timeline ? (
              <Sahne
                timeline={timeline}
                initialElapsedMs={initialElapsedMs}
                grupEtiketleri={grupEtiketleri}
                sinifAdlari={sinifAdlari}
                dogrudanAdaylarByGrup={dogrudanAdaylarByGrup}
                sahneModu
                onSurmeDegisti={setTorenSuruyor}
              />
            ) : hesaplaniyor ? (
              <YukleniyorBlock />
            ) : dogrulamaQuery.data && dogrulamaQuery.data.resultHashOk === false ? (
              // Doğrulama TAMAMLANDI ama sonuç UYUŞMADI (motor throw ETMEDİ)
              // — `hataSiniri`in genel "canlandırılamadı" metni yerine BU
              // durumu ADLANDIRAN metin (B5: "belirgin uyarı").
              <EmptyState
                icon={<ShieldQuestion size={28} aria-hidden />}
                title={t.toren.dogrulama.dogrulanamadi}
                description={t.toren.dogrulama.hataAciklama}
              />
            ) : (
              <EmptyState
                icon={<ShieldQuestion size={28} aria-hidden />}
                title={t.toren.hataSiniri.baslik}
                description={t.toren.hataSiniri.aciklama}
              />
            )}
          </SahneHataSiniri>
        </section>
      ) : null}

      {sonucGorunur ? (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
          <Baslik baslik={data.title} donem={data.period} status={data.status} />

          {!sahneGosterilsin ? (
            <DogrulamaRozeti donduDoğrulanabilir={donduDoğrulanabilir} dogrulama={dogrulamaQuery.data} />
          ) : null}

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-subtitle font-semibold text-natural-text">{t.sonuc.baslik}</h2>
              {data.status === 'approved' ? (
                <span className="inline-flex items-center gap-2 text-caption text-semantic-success">
                  <ShieldCheck size={16} aria-hidden />
                  {t.sonuc.onayDamgasi}
                </span>
              ) : null}
            </div>
            <SonucListesi
              results={data.results ?? []}
              gruplar={gruplar.map((g) => ({ key: g.key, label: g.label }))}
            />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-semibold text-natural-text">{t.sonuc.yedekCagriBaslik}</h2>
            {(() => {
              const yedekCagrilari = (data.placementEvents ?? []).filter((p) => p.kind === 'reserve_promoted');
              // Düzeltme turu 1 (Orta/Düşük #15 tamamlayıcısı) — eskiden bu
              // bölüm `placementEvents` (vacated DAHİL, ham) boş DEĞİLSE
              // gösteriliyordu; yalnız `vacated` olayı varsa (henüz hiç
              // YEDEK ÇAĞRILMAMIŞSA) başlık + BOŞ liste render edilirdi —
              // `sonuc.yedekCagriBos` hiç KULLANILMIYORDU. Artık bölüm HER
              // ZAMAN görünür, boşsa AÇIKÇA "henüz yedek çağrılmadı" yazar.
              return yedekCagrilari.length === 0 ? (
                <p className="text-body text-natural-text-secondary">{t.sonuc.yedekCagriBos}</p>
              ) : (
                <ul className="flex flex-col gap-1 text-body text-natural-text-secondary">
                  {yedekCagrilari.map((p, i) => (
                    <li key={i}>{t.sonuc.yedekCagri(p.toCandidateNo ?? 0, p.className)}</li>
                  ))}
                </ul>
              );
            })()}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-subtitle font-semibold text-natural-text">{KURA_PUBLIC_METIN.zamanCizelgesi.baslik}</h2>
            <ZamanCizelgesi events={data.events ?? []} />
          </section>

          <section className="flex flex-col gap-3">
            <KanitKarti
              dogrulama={dogrulamaQuery.data ?? null}
              seed={data.seed}
              mixSeed={data.mixSeed}
              resultHash={data.resultHash}
              assignmentHash={data.assignmentHash}
              beaconRound={data.beaconRound}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
}
// ════════════════════════════════════════════════════════════════════
// v1 (eski motor) — hâlâ görüntülenen çekilmiş kuralar. Basit hash kartı,
// tören/sahne yok (v1'de bu veri hiç üretilmedi).
// ════════════════════════════════════════════════════════════════════

// Düzeltme turu 1 (B9, kontrolör kararı) — v1 durum → etiket haritası
// (DB enum ekrana ÇIPLAK basılmaz, `v1.durumCekildi`/`durumOnaylandi`).
const V1_STATUS_METIN: Record<'drawn' | 'approved', string> = {
  drawn: KURA_PUBLIC_METIN.v1.durumCekildi,
  approved: KURA_PUBLIC_METIN.v1.durumOnaylandi,
};

function V1SonucKarti({ sonuc }: { sonuc: KuraPublicPayloadV1 }) {
  const t = KURA_PUBLIC_METIN.v1;
  // Düzeltme turu 1 (B9, kontrolör kararı) — eski `/dogrula`nın "Kendin
  // Doğrula" (tohum bütünlüğü) bölümü GERİ getirildi: `seed`in `seed_hash`e
  // sha256 ile eşleştiğini tarayıcıda BAĞIMSIZ doğrular (özellik düşürme
  // YOK — bu, v1 kuralarının sayfasının HER ZAMAN sunduğu tek somut
  // doğrulama imkânıydı, v2'nin tam zincirine karşılık gelir).
  const dogrulamaQuery = useQuery({
    queryKey: ['v1-dogrulama', sonuc.seed, sonuc.seedHash],
    queryFn: () => verifyLotteryIntegrity({ seedHex: sonuc.seed, seedHash: sonuc.seedHash }),
    retry: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">{sonuc.kuraBasligi}</h1>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="font-display font-bold">{sonuc.kuraBasligi}</CardTitle>
            <Badge tone={sonuc.status === 'approved' ? 'success' : 'info'}>{V1_STATUS_METIN[sonuc.status]}</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-1 gap-3 text-body text-natural-text sm:grid-cols-2">
            <div>
              <dt className="text-caption text-natural-text-muted">{t.okulAdi}</dt>
              <dd>{sonuc.okulAdi}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.donem}</dt>
              <dd>{sonuc.donem}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.kontenjan}</dt>
              <dd>{sonuc.kontenjan}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.yedek}</dt>
              <dd>{sonuc.yedekSayisi}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.kilitlemeZamani}</dt>
              <dd>{formatIstanbul(sonuc.lockedAt)}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.cekilisZamani}</dt>
              <dd>{formatIstanbul(sonuc.drawnAt)}</dd>
            </div>
          </dl>
          <dl className="flex flex-col gap-3 text-body text-natural-text">
            <div>
              <dt className="text-caption text-natural-text-muted">{t.payloadHash}</dt>
              <dd className="break-all font-mono text-caption">{sonuc.payloadHash ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.seedHash}</dt>
              <dd className="break-all font-mono text-caption">{sonuc.seedHash}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.seed}</dt>
              <dd className="break-all font-mono text-caption">{sonuc.seed}</dd>
            </div>
            <div>
              <dt className="text-caption text-natural-text-muted">{t.sonucHash}</dt>
              <dd className="break-all font-mono text-caption">{sonuc.resultHash}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display font-bold">{t.kendinDogrulaBaslik}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-body text-natural-text-secondary">{t.kendinDogrulaAciklama}</p>
          {dogrulamaQuery.data ? (
            <div className="flex items-center gap-2">
              {dogrulamaQuery.data.seedOk ? (
                <ShieldCheck size={20} aria-hidden className="text-semantic-success" />
              ) : (
                <ShieldQuestion size={20} aria-hidden className="text-semantic-danger" />
              )}
              <Badge tone={dogrulamaQuery.data.seedOk ? 'success' : 'danger'}>
                {dogrulamaQuery.data.seedOk ? t.dogrulandi : t.dogrulanamadi}
              </Badge>
            </div>
          ) : (
            <Skeleton className="h-8 w-48" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
