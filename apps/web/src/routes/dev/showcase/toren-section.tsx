// apps/web/src/routes/dev/showcase/toren-section.tsx — G41 Görev 18. "Tören
// bileşenleri" — sahne adım kartları (STATİK örnekler, `AdimIcerik`
// sahne.tsx'ten dışa aktarılan SAF görüntüleme fonksiyonu — animasyon/saat/
// klavye mantığı OLMADAN) + kanıt kartı + taahhüt kartı varyantları.
import type { CeremonyStep } from '@shared/lottery-ceremony';
import { AdimIcerik } from '../../../features/lottery/sahne/components/sahne';
import { TaahhutKarti } from '../../../features/lottery/sahne/components/taahhut-karti';
import { KanitKarti } from '../../../features/lottery/sahne/components/kanit-karti';
import type { KuraDogrulamaSonucu } from '../../../features/lottery/sahne/dogrulama';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

const GRUP_ETIKETLERI = new Map([
  ['bes_yas', '5 Yaş'],
  ['dort_yas', '4 Yaş'],
]);
const SINIF_ADLARI = new Map([['c1', 'Papatya Sınıfı']]);
const DOGRUDAN_ADAYLAR = new Map([['bes_yas', [2, 5, 9]]]);

const ADIM_ORNEKLERI: { baslik: string; adim: CeremonyStep; animasyonlu: boolean }[] = [
  {
    baslik: 'giriş (GRACE) — kart-ac',
    adim: { kind: 'giris', baslangicMs: 0, sureMs: 20_000 },
    animasyonlu: true,
  },
  {
    baslik: 'grup girişi — kart-ac',
    adim: { kind: 'grup_giris', groupKey: 'bes_yas', baslangicMs: 0, sureMs: 2_000 },
    animasyonlu: true,
  },
  {
    baslik: 'doğrudan bloğu',
    adim: { kind: 'direct_block', groupKey: 'bes_yas', baslangicMs: 0, sureMs: 3_000 },
    animasyonlu: true,
  },
  {
    baslik: 'katman girişi',
    adim: { kind: 'tier_intro', groupKey: 'bes_yas', tierIndex: 0, baslangicMs: 0, sureMs: 2_000 },
    animasyonlu: true,
  },
  {
    baslik: 'karıştırma — akış',
    adim: { kind: 'karistirma', groupKey: 'bes_yas', tierIndex: 0, baslangicMs: 0, sureMs: 6_000 },
    animasyonlu: true,
  },
  {
    baslik: 'bilet (tekil, asil) — bilet-cek',
    adim: {
      kind: 'ticket',
      groupKey: 'bes_yas',
      tierIndex: 0,
      ticket: { candidateNos: [24], outcome: 'placed', aile: false, boyut: 1 },
      baslangicMs: 0,
      sureMs: 800,
    },
    animasyonlu: true,
  },
  {
    baslik: 'bilet (aile, sığmadı → yedek) — bilet-cek',
    adim: {
      kind: 'ticket_skipped',
      groupKey: 'bes_yas',
      tierIndex: 0,
      ticket: { candidateNos: [12, 13], outcome: 'reserve', aile: true, boyut: 2, kalanYer: 1 },
      baslangicMs: 0,
      sureMs: 800,
    },
    animasyonlu: true,
  },
  {
    baslik: 'sınıf sayfası (dağıtım) — muhur-bas',
    adim: {
      kind: 'assign_sayfa',
      groupKey: 'bes_yas',
      sayfa: { classId: 'c1', adaylar: [3, 7, 11, 24], sayfaNo: 1, toplamSayfa: 1 },
      baslangicMs: 0,
      sureMs: 2_000,
    },
    animasyonlu: true,
  },
  {
    baslik: 'grup özeti',
    adim: { kind: 'grup_ozet', groupKey: 'bes_yas', baslangicMs: 0, sureMs: 3_000 },
    animasyonlu: true,
  },
  {
    baslik: 'final özet — muhur-bas',
    adim: { kind: 'final_ozet', baslangicMs: 0, sureMs: 0 },
    animasyonlu: true,
  },
  {
    baslik: '≤50ms adım — animasyonsuz (kontrolör eki "devir 2")',
    adim: { kind: 'tier_intro', groupKey: 'dort_yas', tierIndex: 1, baslangicMs: 0, sureMs: 1 },
    animasyonlu: false,
  },
];

function SahneAdimlariExamples() {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-natural-text-secondary">
        `AdimIcerik` (sahne.tsx) — animasyon/saat/klavye mantığı OLMADAN, tek bir adımın statik görünümü. Gerçek
        oynatıcı `/lottery/sahne/:lotteryId` Faz B'de canlı çalışır.
      </p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {ADIM_ORNEKLERI.map(({ baslik, adim, animasyonlu }) => (
          <ExampleCard key={baslik} title={baslik}>
            <AdimIcerik
              adim={adim}
              animasyonlu={animasyonlu}
              grupEtiketleri={GRUP_ETIKETLERI}
              sinifAdlari={SINIF_ADLARI}
              dogrudanAdaylarByGrup={DOGRUDAN_ADAYLAR}
              sahneModu={false}
            />
          </ExampleCard>
        ))}
      </div>
    </div>
  );
}

function TaahhutKartiExamples() {
  return (
    <div className="flex flex-col gap-4">
      <ExampleCard title="Kilit sonrası — dolu">
        <TaahhutKarti
          lockNo={1}
          rulesHash={'a'.repeat(64)}
          payloadHash={'b'.repeat(64)}
          seedHash={'c'.repeat(64)}
          beaconRound={12345678}
        />
      </ExampleCard>
    </div>
  );
}

const DOGRULAMA_ORNEGI_TAM: KuraDogrulamaSonucu = {
  rulesHash: 'a'.repeat(64),
  rulesHashOk: true,
  payloadHash: 'b'.repeat(64),
  payloadHashOk: true,
  seedHashOk: true,
  mixSeedHex: 'd'.repeat(64),
  mixSeedOk: true,
  resultHash: 'e'.repeat(64),
  resultHashOk: true,
  sinirDenetimi: { ok: true, ihlaller: [] },
  engineResult: null,
  engineHata: null,
  tamDogrulandi: true,
};

const DOGRULAMA_ORNEGI_UYUSMUYOR: KuraDogrulamaSonucu = {
  ...DOGRULAMA_ORNEGI_TAM,
  resultHashOk: false,
  sinirDenetimi: { ok: false, ihlaller: [{ group: 'bes_yas', classId: 'c1', atanan: 22, effectiveCap: 20 }] },
  tamDogrulandi: false,
};

function KanitKartiExamples() {
  return (
    <div className="flex flex-col gap-6">
      <ExampleCard title="Tam doğrulandı ✅">
        <KanitKarti
          dogrulama={DOGRULAMA_ORNEGI_TAM}
          seed={'f'.repeat(64)}
          mixSeed={'d'.repeat(64)}
          resultHash={'e'.repeat(64)}
          assignmentHash={'g'.repeat(64)}
          beaconRound={12345678}
        />
      </ExampleCard>
      <ExampleCard title="Uyuşmuyor ❌ (sınır ihlali dahil)">
        <KanitKarti
          dogrulama={DOGRULAMA_ORNEGI_UYUSMUYOR}
          seed={'f'.repeat(64)}
          mixSeed={'d'.repeat(64)}
          resultHash={'e'.repeat(64)}
          assignmentHash={'g'.repeat(64)}
          beaconRound={12345678}
        />
      </ExampleCard>
      <ExampleCard title="Henüz hesaplanmadı (uygulanamaz —)">
        <KanitKarti dogrulama={null} seed={undefined} mixSeed={undefined} resultHash={undefined} assignmentHash={undefined} beaconRound={null} />
      </ExampleCard>
    </div>
  );
}

export default function TorenSection() {
  return (
    <div className="flex flex-col gap-10">
      <p className="text-body text-natural-text-secondary">
        G41 Görev 18 — `/lottery/sahne/:lotteryId` Sahne sayfasının bileşenleri (§9). Sayfa başındaki tema düğmesiyle
        koyu temaya geçip doğrulayın.
      </p>
      <div>
        <h3 className="text-body font-semibold text-natural-text">Sahne adımları</h3>
        <div className="mt-3">
          <SahneAdimlariExamples />
        </div>
      </div>
      <div>
        <h3 className="text-body font-semibold text-natural-text">Taahhüt kartı</h3>
        <div className="mt-3">
          <TaahhutKartiExamples />
        </div>
      </div>
      <div>
        <h3 className="text-body font-semibold text-natural-text">Kanıt kartı</h3>
        <div className="mt-3">
          <KanitKartiExamples />
        </div>
      </div>
    </div>
  );
}
