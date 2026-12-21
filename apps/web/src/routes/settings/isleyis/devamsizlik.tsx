import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { KaydedilmemisUyari } from '../../../features/settings/components/kaydedilmemis-uyari';
import { BuSayfada } from '../../../features/settings/components/bu-sayfada';
import { Button } from '../../../components/ui/button';
import { KatlanirBolum } from '../../../components/ui/katlanir-bolum';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { attendanceAlertKeys, fetchAlertRules, fetchAlertTemplates } from '../../../features/attendance-alerts/api';
import { ATTENDANCE_ALERT_METIN } from '../../../features/attendance-alerts/messages';
import { KuralListesi } from '../../../features/attendance-alerts/components/kural-listesi';
import { SablonDuzenleyici } from '../../../features/attendance-alerts/components/sablon-duzenleyici';
import { useOrganization } from '../../../hooks/use-organization';

// routes/settings/isleyis/devamsizlik.tsx (eski /settings/attendance-alerts,
// G55 Dalga 1 taşıması) — G24 Faz 4 (Görev 4): Ayarlar >
// "Devamsızlık" sekmesi, dördüncü dokunuş. İskelet `routes/settings/
// isleyis/gunluk-akis.tsx` BİREBİR: SettingsShell sarmalayıcısı, üç durum.
// `save_alert_rules`/`save_alert_template` RPC'lerinin KENDİ kapısı
// `org.settings`'tir — 20260816120000_g24_uyari_rpc.sql.
//
// Ekranda İKİ bağımsız form yaşar (kural listesi + resmî yazı şablon düzenleyici) —
// tek bir KaydedilmemisUyari'nin "kirli" bayrağı bu ikisinin OR'udur; her alt
// bileşen kendi `form.formState.isDirty`'sini `onDirtyChange` callback'iyle
// yukarı bildirir (RHF örnekleri bileşen-yerelinde kalır, kaldırılamaz).
export default function AttendanceAlertsSettingsPage() {
  const { organization } = useOrganization();

  const orgId = organization?.organizationId;

  const rulesQuery = useQuery({
    queryKey: attendanceAlertKeys.rules(orgId ?? 'yok'),
    queryFn: () => fetchAlertRules(orgId as string),
    enabled: Boolean(orgId),
  });
  const templatesQuery = useQuery({
    queryKey: attendanceAlertKeys.templates(orgId ?? 'yok'),
    queryFn: () => fetchAlertTemplates(orgId as string),
    enabled: Boolean(orgId),
  });

  const [kurallarKirli, setKurallarKirli] = useState(false);
  const [resmiKirli, setResmiKirli] = useState(false);

  if (rulesQuery.isPending || templatesQuery.isPending) {
    return (
      <SettingsShell>
        <div className="flex max-w-2xl flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (rulesQuery.isError || templatesQuery.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={ATTENDANCE_ALERT_METIN.ayarlar.hata.baslik}
          description={ATTENDANCE_ALERT_METIN.ayarlar.hata.aciklama}
          action={
            <Button
              onClick={() => {
                void rulesQuery.refetch();
                void templatesQuery.refetch();
              }}
            >
              {ATTENDANCE_ALERT_METIN.ayarlar.hata.tekrarDene}
            </Button>
          }
        />
      </SettingsShell>
    );
  }

  const resmiYaziSablon = templatesQuery.data.find((t) => t.tip === 'resmi_yazi');

  return (
    <SettingsShell>
      <KaydedilmemisUyari kirli={kurallarKirli || resmiKirli} />
      <BuSayfada
        bolumler={[
          { id: 'ayar-uyari-kurallar', ad: ATTENDANCE_ALERT_METIN.ayarlar.kurallar.baslik },
          { id: 'ayar-uyari-resmi-yazi-sablonu', ad: ATTENDANCE_ALERT_METIN.ayarlar.sablon.resmiYaziBaslik },
        ]}
      />
      <div className="flex max-w-3xl flex-col gap-8">
        <section id="ayar-uyari-kurallar" className="scroll-mt-24">
          <KuralListesi
            orgId={orgId as string}
            rules={rulesQuery.data}
            templates={templatesQuery.data}
            onDirtyChange={setKurallarKirli}
          />
        </section>
        {/* G55 Dalga 3 (spec §5.4) — Resmî yazı şablonu katlıdır (varsayılan
            kapalı); id AYNEN korunur. SablonDuzenleyici `baslikGizli` alır —
            kendi <h2>'si render edilmez, KatlanirBolum'un başlığı ile ÇİFT
            başlık oluşmaz. */}
        <KatlanirBolum id="ayar-uyari-resmi-yazi-sablonu" baslik={ATTENDANCE_ALERT_METIN.ayarlar.sablon.resmiYaziBaslik}>
          <SablonDuzenleyici
            orgId={orgId as string}
            template={resmiYaziSablon}
            onDirtyChange={setResmiKirli}
            baslikGizli
          />
        </KatlanirBolum>
      </div>
    </SettingsShell>
  );
}
