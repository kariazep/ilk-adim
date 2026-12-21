import { useState } from 'react';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { KaydedilmemisUyari } from '../../../features/settings/components/kaydedilmemis-uyari';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { CariYilKarti } from '../../../features/academic-year/components/cari-yil-karti';
import { DevirSihirbazi } from '../../../features/academic-year/components/devir-sihirbazi';
import { DevirGecmisi } from '../../../features/academic-year/components/devir-gecmisi';
import { useDevir } from '../../../features/academic-year/use-devir';
import { ACADEMIC_YEAR_METIN } from '../../../features/academic-year/messages';
import { useOrganization } from '../../../hooks/use-organization';

// routes/settings/okul/egitim-yili.tsx (eski /settings/academic-year, G67-C
// Görev 2, Sonnet-B) — Ayarlar > Okul > Eğitim Yılı. Üç durum (§10.3):
// yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik. Okul yokken `useDevir`e
// boş organizationId geçilir; sorgu `enabled` kapısı üzerinden ATILMAZ. Üç parça: cari yıl kartı → yıl devri
// (kapalıyken özet + düğme, açıkken sihirbaz kartın ALTINDA) → devir geçmişi.
//
// TEK `useDevir` örneği burada açılır ve `DevirSihirbazi`ye `devir` prop'uyla
// geçirilir (use-devir.ts dosya başı yorumu) — `KaydedilmemisUyari` bu yüzden
// sihirbazın GERÇEK `durum.kirli`sini izler.
export default function EgitimYiliSettingsPage() {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const gecerliOrgId = orgId ?? '';
  const [sihirbazAcik, setSihirbazAcik] = useState(false);

  const devir = useDevir(gecerliOrgId);

  if (devir.roster.isPending) {
    return (
      <SettingsShell>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (devir.roster.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={ACADEMIC_YEAR_METIN.hataDurumu.baslik}
          description={ACADEMIC_YEAR_METIN.hataDurumu.aciklama}
          action={<Button onClick={devir.roster.refetch}>{ACADEMIC_YEAR_METIN.hataDurumu.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  const cocukYok = (devir.roster.veri?.cocuklar.length ?? 0) === 0;
  const cariYilDegeri = devir.roster.veri?.cariYil ?? devir.cariYil.yil;

  return (
    <SettingsShell>
      <KaydedilmemisUyari kirli={devir.durum.kirli} />

      <div id="ayar-cari-yil" className="scroll-mt-24">
        <CariYilKarti organizationId={gecerliOrgId} cariYil={devir.cariYil} />
      </div>

      <div id="ayar-yil-devri" className="flex scroll-mt-24 flex-col gap-3">
        {cocukYok ? (
          <p className="text-body text-natural-text-secondary">{ACADEMIC_YEAR_METIN.bosDurum.cocukYok}</p>
        ) : null}
        {!sihirbazAcik ? (
          <div className="flex flex-col gap-2">
            <p className="text-body text-natural-text-secondary">{ACADEMIC_YEAR_METIN.devret.aciklama}</p>
            {devir.uygulanmisDevirVar ? (
              <p role="status" className="text-caption text-natural-text-muted">
                {ACADEMIC_YEAR_METIN.devret.kilit(cariYilDegeri)}
              </p>
            ) : null}
            <div>
              <Button
                disabled={devir.uygulanmisDevirVar}
                onClick={() => {
                  // G78 K4 — taslak varken sihirbazı açmadan ÖNCE taslağın
                  // kaydedilmiş planını/kurallarını/tohumunu geri yükler;
                  // taslak yoksa davranış AYNEN (yalnız sihirbazı açar,
                  // roster'dan türetilmiş varsayılan planla başlar).
                  if (devir.taslakVar) devir.taslaktanDevam();
                  setSihirbazAcik(true);
                }}
              >
                {devir.taslakVar ? ACADEMIC_YEAR_METIN.devret.devamEt : ACADEMIC_YEAR_METIN.devret.dugme}
              </Button>
            </div>
          </div>
        ) : (
          <DevirSihirbazi devir={devir} onVazgec={() => setSihirbazAcik(false)} />
        )}
      </div>

      <div id="ayar-devir-gecmisi" className="scroll-mt-24">
        <DevirGecmisi kayitlar={devir.rollovers.veri} yukleniyor={devir.rollovers.isPending} />
      </div>
    </SettingsShell>
  );
}
