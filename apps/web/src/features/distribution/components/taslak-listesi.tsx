import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import { Skeleton } from '../../../components/ui/skeleton';
import { Checkbox } from '../../../components/ui/checkbox';
import { useOrganization } from '../../../hooks/use-organization';
import { DISTRIBUTION_METIN } from '../messages';
import { distributionKeys, fetchDistributionRoster, type DistributionDraft } from '../api';
import { TaslakKarsilastirDialog } from './taslak-karsilastir-dialog';

// features/distribution/components/taslak-listesi.tsx — G66 Dalga C
// (Sonnet-B; plan "Dalga C", spec §4 adım 1 "taslak listesi son 10; Aç →
// adım 2"). Kapsam adımının altında son 10 kaydedilmiş taslağı listeler;
// "Aç" düğmesi `useDagitim().taslakAc`i tetikler (sihirbaz kabuğu üzerinden).
// Tarih biçimi `tr-TR` locale — teknik-mimari.md §10.7 "İngilizce locale
// yasak" kuralı.
//
// G66 Dalga D-1 (Sonnet-B; görsel tur T-5) — `status === 'applied'`
// satırında DURUM bilgisi taşıyan `Badge tone="success"` (5 tone'dan biri,
// kategori/kimlik DEĞİL — teknik-mimari.md §9.4/7 uygulanma DURUMUdur) ve
// düğme metni "Kopya olarak aç" (açılınca `taslakAc` KOPYA üretir,
// use-dagitim.ts T-5). draft satırda değişiklik YOK.
//
// G88 Dalga C (Sonnet-B; görev kartı ADIM 6) — EK YETENEK, prop imzası
// (`taslaklar`/`yukleniyor`/`onAc`) AYNEN KORUNARAK (çağıran `dagitim-
// sihirbazi.tsx` KAPSAM DIŞI, yeni ZORUNLU prop EKLENEMEZ). Y4-7: aynı
// dalganın "Öğretmenlerle paylaş" düğmesi ve "Paylaşıldı" rozeti kalktı
// (kullanıcı ön kararı; öğretmen hesabı yok).
// Karşılaştırma — en çok 2 taslak `Checkbox`la seçilir; ikisi de
//     `result` doluyken "Karşılaştır" aktif olur ve `TaslakKarsilastirDialog`
//     açılır. Ad haritaları (`cocukAdlari`/`sinifAdlari`) ilk seçilen
//     taslağın DÖNEMİYLE `fetchDistributionRoster`tan (yalnız dialog AÇIKKEN)
//     okunur; sorgu pending/hata ise `{}` geçilir (dialog id'ye düşer,
//     ÇÖKMEZ).
const TARIH_BICIMLEYICI = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });

export function TaslakListesi({
  taslaklar,
  yukleniyor,
  onAc,
}: {
  taslaklar: DistributionDraft[];
  yukleniyor: boolean;
  onAc: (taslak: DistributionDraft) => void;
}) {
  const M = DISTRIBUTION_METIN.taslakListesi;
  const orgId = useOrganization().organization?.organizationId ?? '';
  const [secili, setSecili] = useState<string[]>([]);
  const [karsilastirAcik, setKarsilastirAcik] = useState(false);

  function secimiDegistir(id: string): void {
    setSecili((onceki) => {
      if (onceki.includes(id)) return onceki.filter((x) => x !== id);
      if (onceki.length >= 2) return onceki;
      return [...onceki, id];
    });
  }

  const secilenTaslaklar = taslaklar.filter((t) => secili.includes(t.id));
  const [ilkSecilen, ikinciSecilen] = secilenTaslaklar;
  const karsilastirmaHazir =
    secilenTaslaklar.length === 2 && secilenTaslaklar.every((t) => t.result != null);

  const rosterQuery = useQuery({
    queryKey: distributionKeys.roster(orgId, ilkSecilen?.period ?? ''),
    queryFn: () => fetchDistributionRoster(orgId, ilkSecilen?.period ?? ''),
    enabled: karsilastirAcik && Boolean(orgId) && Boolean(ilkSecilen),
  });

  const cocukAdlari: Record<string, string> = {};
  const sinifAdlari: Record<string, string> = {};
  if (!rosterQuery.isPending && !rosterQuery.isError && rosterQuery.data) {
    for (const c of rosterQuery.data.cocuklar) cocukAdlari[c.childId] = `${c.firstName} ${c.lastName}`;
    for (const s of rosterQuery.data.siniflar) sinifAdlari[s.classId] = s.name;
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-subtitle font-semibold text-natural-text">{M.baslik}</h2>
          {taslaklar.length > 0 ? (
            <Button variant="secondary" disabled={!karsilastirmaHazir} onClick={() => setKarsilastirAcik(true)}>
              {M.karsilastir}
            </Button>
          ) : null}
        </div>
        {yukleniyor ? (
          <Skeleton className="h-16 w-full" />
        ) : taslaklar.length === 0 ? (
          <p className="text-body text-natural-text-secondary">{M.bos}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {taslaklar.map((taslak) => {
              const seciliMi = secili.includes(taslak.id);
              const secimKilitli = !seciliMi && secili.length >= 2;
              return (
                <li
                  key={taslak.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-natural-border-subtle p-3"
                >
                  <div className="flex items-center gap-3">
                    <Checkbox
                      aria-label={M.karsilastirSec}
                      checked={seciliMi}
                      disabled={secimKilitli}
                      onCheckedChange={() => secimiDegistir(taslak.id)}
                    />
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-body font-medium text-natural-text">{taslak.title}</span>
                        {taslak.status === 'applied' ? <Badge tone="success">{M.uygulandi}</Badge> : null}
                      </div>
                      <span className="text-caption text-natural-text-muted">
                        {M.guncellendi(TARIH_BICIMLEYICI.format(new Date(taslak.updatedAt)))}
                      </span>
                    </div>
                  </div>
                  <Button variant="secondary" onClick={() => onAc(taslak)}>
                    {taslak.status === 'applied' ? M.kopyaOlarakAc : M.ac}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      {ilkSecilen?.result && ikinciSecilen?.result ? (
        <TaslakKarsilastirDialog
          a={ilkSecilen.result}
          b={ikinciSecilen.result}
          cocukAdlari={cocukAdlari}
          sinifAdlari={sinifAdlari}
          open={karsilastirAcik}
          onOpenChange={setKarsilastirAcik}
        />
      ) : null}
    </Card>
  );
}
