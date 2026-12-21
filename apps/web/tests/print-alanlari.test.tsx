// apps/web/tests/print-alanlari.test.tsx
// G19 Görev 1 (B1, KVKK) — saglik-istatistik.tsx ve evrak-ozet.tsx'teki
// `hidden print:block` + `data-print-area` blokları ÖNCEDEN koşulsuzdu:
// aynı sayfadaki HERHANGİ bir window.print() (örn. tek öğrencinin sağlık
// kartı, tebligat modalı) bu TÜM-ÖĞRENCİ raporlarını da birlikte basıyordu
// (KVKK sızıntısı — alerji/hastalık/veli verisi istenmeden çıktıya giriyor).
// saglik-tablosu.tsx'teki `printChildId` effect'inin G18 kalıbıyla AYNI: print alanı artık
// yalnız "Yazdır" butonuna tıklanınca (state=true) DOM'a girer, effect
// window.print()'i çağırdıktan HEMEN SONRA state'i sıfırlar — bu yüzden
// "DOM'da mı" sorusu window.print mock'unun İÇİNDEN sorulur (effect'in o anı
// print alanı hâlâ commit edilmiş haldeyken window.print() çağrılır, ondan
// SONRA state sıfırlanıp alan kalkar; tıklama sonrası act flush bitince de
// alanın kalkmış olduğu AYRICA doğrulanır — üç senaryo tek testte).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { DOCUMENT_TYPE_SLUGS } from '@shared/documents';
import { maskeleTelefon } from '@shared/mask';
import { SaglikIstatistik } from '../src/features/health/components/saglik-istatistik';
import { SaglikPaneli } from '../src/features/health/components/saglik-paneli';
import { logHealthExport, type HealthProfileListRow } from '../src/features/health/api';
import { HEALTH_METIN, illnessEtiket } from '../src/features/health/messages';
import { EvrakOzet } from '../src/features/documents/components/evrak-ozet';
import { DOCUMENTS_METIN } from '../src/features/documents/messages';
import { createQueryClient } from '../src/lib/query';
import { Toaster } from '../src/components/ui/toast';
// G46 Dalga E Görev E2 (Adım 2) — TopluKayitFormuDugmeleri'nin print alanı da
// AYNI KVKK bekçisine tabi (aşağıdaki yeni describe). Bu dosyanın modül
// düzeyindeki mock'ları (use-organization/use-locations/documents/lottery)
// DEĞİŞMEDİ — yeni describe hiçbirini gerektirmiyor (tıklama YOK, sorgu
// `enabled: aktif !== null` olduğundan hiç tetiklenmiyor).
import { TopluKayitFormuDugmeleri } from '../src/features/registration-forms/components/toplu-baski';

// G19 Görev 9 (B5) — DocumentsPage — yazdırma ve kopyalama ekrandaki AKTİF
// filtreleri izler senaryoları tests/routes/documents.test.tsx İLE AYNI
// mock kalıbını kullanır (route bileşeni gerçek buildFiltreOzeti'i içerir,
// bu yüzden route üzerinden test edilir — brief'in "rota bileşeni" seçeneği).
vi.mock('../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));
vi.mock('../src/hooks/use-locations', async (ithalAt) => ({ ...(await ithalAt<typeof import('../src/hooks/use-locations')>()), useLocations: vi.fn() }));
vi.mock('../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/features/documents/api')>();
  return { ...actual, fetchDocumentMatrix: vi.fn() };
});
// G41 Görev 14 düzeltme turu 1 (B1) — aday-karti.tsx bekçisi (aşağıdaki
// AdayKartiDialog describe bloğu) için.
vi.mock('../src/features/lottery/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/features/lottery/api')>();
  return { ...actual, getEntryCard: vi.fn(), fetchApplicationsByIds: vi.fn() };
});
// G114 T6 (E1) — saglik-istatistik.tsx yazdırmadan ÖNCE erişim kaydı RPC'sini (logHealthExport)
// çağırır; mock'lanmazsa gerçek supabase.rpc yerel API'ye gider ve yazdırma hiç başlamaz. Yalnız
// bu işlev mock'lanır; yemekhaneSatiri ve öbürleri GERÇEK kalır (importOriginal).
vi.mock('../src/features/health/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/features/health/api')>();
  return { ...actual, logHealthExport: vi.fn() };
});

import { useOrganization } from '../src/hooks/use-organization';
import type { OrganizationContextValue, Membership } from '../src/hooks/use-organization';
import { useLocations } from '../src/hooks/use-locations';
import type { LocationContextValue } from '../src/hooks/use-locations';
import { fetchDocumentMatrix } from '../src/features/documents/api';
import type { DocumentMatrixRow, DocumentBelgeHucresi, DocumentComplianceOzet } from '../src/features/documents/api';
import DocumentsPage from '../src/routes/documents';
import { getEntryCard } from '../src/features/lottery/api';
import type { AdayKartiTarget } from '../src/features/lottery/components/aday-karti';
import { AdayKartiDialog } from '../src/features/lottery/components/aday-karti';
import { LOTTERY_METIN } from '../src/features/lottery/messages';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedUseLocations = vi.mocked(useLocations);
const mockedFetchDocumentMatrix = vi.mocked(fetchDocumentMatrix);
const mockedGetEntryCard = vi.mocked(getEntryCard);
const mockedLogHealthExport = vi.mocked(logHealthExport);

// G19 Görev 8 (B5) — SaglikPaneli'nin filtre çubuğu Radix Select kullanır;
// tests/routes/health.test.tsx'teki AYNI jsdom pointer-capture polyfilleri
// (Radix Select jsdom'da bunlar olmadan tıklamayı işleyemiyor).
if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

function healthRow(overrides: Partial<HealthProfileListRow> = {}): HealthProfileListRow {
  return {
    childId: 'child-1',
    firstName: 'Ada',
    lastName: 'Yılmaz',
    classId: 'class-1',
    className: 'Kelebekler',
    classColorIndex: 1,
    shift: 'sabah',
    bloodType: null,
    allergies: ['sut'],
    allergyNotes: null,
    illnesses: null,
    dietNotes: null,
    medicationNotes: null,
    emergencyNotes: null,
    specialCondition: null,
    rizaVar: true,
    ...overrides,
  };
}

// G45 E13 (Görev 10) — belge etiketleri artık VERİDEN gelir; DOCUMENT_TYPE_
// SLUGS (9 slug) yalnız fikstür ÜRETİMİ için kullanılır (brief'in "beş test
// dosyası fikstür olarak kullanmaya devam edecek" listesi AYNEN).
function belgeFixture(docType: string, sira: number, eksik = true): DocumentBelgeHucresi {
  return {
    docType,
    etiket: docType,
    kisaEtiket: docType,
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira,
    gerekli: true,
    durum: eksik ? 'bekleniyor' : 'teslim_edildi',
    eksik,
    geciken: false,
    yenilenmeli: false,
    sonTarih: '2026-01-01',
    teslimTarihi: eksik ? null : '2025-09-01',
    notMetni: null,
    dosyaVar: !eksik,
  };
}

function belgelerFixture(): DocumentBelgeHucresi[] {
  return DOCUMENT_TYPE_SLUGS.map((slug, i) => belgeFixture(slug, i));
}

// Tek bir docType'ın eksik/tamam durumunu değiştiren yardımcı — "belge
// filtresi" senaryolarında iki satırı (biri eksik, biri tamam) ayırt etmek
// için kullanılır (eski "grup" (shift) filtresinin YERİNE geçen senaryo).
function belgelerFixtureWithOverride(docType: string, eksik: boolean): DocumentBelgeHucresi[] {
  return belgelerFixture().map((b) =>
    b.docType === docType
      ? { ...b, eksik, durum: eksik ? 'bekleniyor' : 'teslim_edildi', teslimTarihi: eksik ? null : '2025-09-01', dosyaVar: !eksik }
      : b,
  );
}

function documentRow(overrides: Partial<DocumentMatrixRow> = {}): DocumentMatrixRow {
  const belgeler = overrides.belgeler ?? belgelerFixture();
  const eksikSayisi = belgeler.filter((b) => b.eksik).length;
  return {
    childId: 'child-1',
    ad: 'Ada',
    soyad: 'Yılmaz',
    classId: 'class-1',
    sinif: 'Kelebekler',
    sinifRenk: null,
    specialEducation: false,
    gerekliSayisi: belgeler.length,
    tamamSayisi: belgeler.length - eksikSayisi,
    eksikSayisi,
    gecikenSayisi: 0,
    belgeler,
    guardianName: 'Ayşe Yılmaz',
    guardianPhone: '5551234567',
    ...overrides,
  };
}

function ozetFixture(rows: DocumentMatrixRow[]): DocumentComplianceOzet {
  const toplam = rows.length;
  const eksiksiz = rows.filter((r) => r.eksikSayisi === 0).length;
  const gerekliToplam = rows.reduce((acc, r) => acc + r.gerekliSayisi, 0);
  const tamamToplam = rows.reduce((acc, r) => acc + r.tamamSayisi, 0);
  return {
    toplam,
    eksiksiz,
    eksik: toplam - eksiksiz,
    geciken: 0,
    oran: gerekliToplam === 0 ? 1 : Math.round((tamamToplam / gerekliToplam) * 10000) / 10000,
  };
}

// G114 T6 (E1) — erişim kaydı mock'u her testte BAŞARILI sıfırlanır; reddedilme senaryosu kendi
// `mockRejectedValueOnce`ını kurar.
beforeEach(() => {
  mockedLogHealthExport.mockReset();
  mockedLogHealthExport.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SaglikIstatistik — yazdırma alanı eyleme koşullu (B1, KVKK)', () => {
  it('ilk render\'da data-print-area DOM\'da yok', () => {
    // G19 Görev 8 (B5) — SaglikIstatistik'in prop imzası genişledi
    // (filtreliSatirlar/filtreOzeti ZORUNLU); filtre yokmuş gibi (panelin
    // hiçbir filtre uygulanmamış hali) rows'un TAMAMI + null geçilir.
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={[healthRow()]}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[healthRow()]}
        filtreOzeti={null}
      />,
    );
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('Yazdır tıklanınca print alanı DOM\'a girer + window.print çağrılır; sonra alan tekrar kalkar', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      // Effect, print alanı commit edilmiş haldeyken çalışır — window.print()
      // çağrıldığı ANDA alan hâlâ DOM'da olmalı (state henüz sıfırlanmadı).
      expect(document.querySelector('[data-print-area]')).not.toBeNull();
    });
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={[healthRow()]}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[healthRow()]}
        filtreOzeti={null}
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    // Erişim kaydı (await) yazdırmayı bir mikro-görev geciktirir: çağrı ve alanın kalkması beklenir.
    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledTimes(1);
      // Print sonrası state sıfırlanır — alan DOM'dan tekrar kalkar.
      expect(document.querySelector('[data-print-area]')).toBeNull();
    });
  });

  // G93-E A2-4 — YemekhaneRaporu artık ortak `YazdirmaAnteti`yi kullanır.
  it('antet okul adı + belge adı içerir', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Demo Anaokulu')).toBeInTheDocument();
      expect(alan.getByText(HEALTH_METIN.yazdirRapor.baslik)).toBeInTheDocument();
    });
    const user = userEvent.setup();
    render(
      <SaglikIstatistik
        orgId="org-1"
        rows={[healthRow()]}
        orgAdi="Demo Anaokulu"
        filtreliSatirlar={[healthRow()]}
        filtreOzeti={null}
      />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });
});

// G114 T6 (E1) — mutfak çıktısı: basılı tablo yalnız alerji + diyet taşır (kronik rahatsızlık ve
// diğer özel koşul sütunları kalktı) ve yazdırmadan ÖNCE erişim kaydı yazılır; kayıt yazılamazsa
// yazdırma HİÇ başlamaz ve print alanı DOM'a girmez.
describe('SaglikIstatistik — mutfak çıktısı: sütunlar ve erişim kaydı (G114 T6, E1)', () => {
  it('basılı tabloda yalnız Sıra, Ad, Grup, Şube, Alerji ve Diyet sütunları var; hastalık ve özel koşul çıktıya girmez', async () => {
    const satir = healthRow({ illnesses: ['astim'], specialCondition: 'Ozel kosul notu' });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
        HEALTH_METIN.yazdirRapor.thSira,
        HEALTH_METIN.yazdirRapor.thAd,
        HEALTH_METIN.yazdirRapor.thGrup,
        HEALTH_METIN.yazdirRapor.thSube,
        HEALTH_METIN.yazdirRapor.thAlerji,
        HEALTH_METIN.yazdirRapor.thDiyet,
      ]);
      // Silinen iki sütunun YOKLUĞUNU ölçen literaller (ilgili metin anahtarları kalktı, sabit yok).
      expect(alan.queryByText('Kronik Rahatsızlıklar')).toBeNull();
      expect(alan.queryByText('Diğer Özel Koşullar')).toBeNull();
      // Aynı çocuğun hastalık etiketi ve özel durum metni de basılı çıktıya SIZMAZ.
      expect(alan.queryByText(illnessEtiket('astim'))).toBeNull();
      expect(alan.queryByText('Ozel kosul notu')).toBeNull();
    });
    const user = userEvent.setup();
    render(
      <SaglikIstatistik orgId="org-1" rows={[satir]} orgAdi="Demo Anaokulu" filtreliSatirlar={[satir]} filtreOzeti={null} />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  it('erişim kaydı window.print\'ten ÖNCE (orgId, yazdir, satır sayısı) ile yazılır (E1)', async () => {
    const mutfagaGiren = healthRow({ childId: 'c1' });
    const yalnizHastalik = healthRow({ childId: 'c2', allergies: null, illnesses: ['astim'] });
    const sorunsuz = healthRow({ childId: 'c3', allergies: null });
    const satirlar = [mutfagaGiren, yalnizHastalik, sorunsuz];
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <SaglikIstatistik orgId="org-1" rows={satirlar} orgAdi="Demo Anaokulu" filtreliSatirlar={satirlar} filtreOzeti={null} />,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(mockedLogHealthExport).toHaveBeenCalledTimes(1);
    expect(mockedLogHealthExport).toHaveBeenCalledWith('org-1', 'yazdir', 1);
    expect(mockedLogHealthExport.mock.invocationCallOrder[0]).toBeLessThan(printSpy.mock.invocationCallOrder[0]);
  });

  it('erişim kaydı reddedilirse window.print çağrılmaz, print alanı açılmaz ve hata toast\'ı gösterilir (E1)', async () => {
    mockedLogHealthExport.mockRejectedValueOnce(new Error('yetkisiz'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <>
        <Toaster />
        <SaglikIstatistik
          orgId="org-1"
          rows={[healthRow()]}
          orgAdi="Demo Anaokulu"
          filtreliSatirlar={[healthRow()]}
          filtreOzeti={null}
        />
      </>,
    );

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    expect(await screen.findByText(HEALTH_METIN.istatistik.erisimKaydiHata)).toBeInTheDocument();
    expect(printSpy).not.toHaveBeenCalled();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });
});

describe('SaglikPaneli — yazdırma ekrandaki AKTİF filtreleri izler (B5, kullanıcı kararı)', () => {
  function renderPanel(rows: HealthProfileListRow[]) {
    return render(
      <QueryClientProvider client={createQueryClient()}>
        <SaglikPaneli rows={rows} orgId="org-1" orgAdi="Demo Anaokulu" />
      </QueryClientProvider>,
    );
  }

  it('filtre uygulanmadan Listeyi Yazdır → çıktıda TAM sorunlu-liste + "Filtre yok" satırı', async () => {
    const rows = [
      healthRow({ childId: 'c1', firstName: 'Ayşe', lastName: 'Kaya', classId: 'class-1', className: 'Papatya', allergies: ['sut'] }),
      healthRow({ childId: 'c2', firstName: 'Deniz', lastName: 'Er', classId: 'class-2', className: 'Zambak', illnesses: ['astim'] }),
    ];
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      // Filtre uygulanmadığından TÜM sorunlu satırlar (her iki şube) basılır.
      expect(alan.getByText('Ayşe Kaya')).toBeInTheDocument();
      expect(alan.getByText('Deniz Er')).toBeInTheDocument();
      expect(alan.getByText(HEALTH_METIN.filtreOzeti.yok)).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderPanel(rows);

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  it('şube filtresi seçiliyken Listeyi Yazdır → çıktıda YALNIZ o şubenin sorunlu satırları + filtre özeti', async () => {
    const rows = [
      healthRow({ childId: 'c1', firstName: 'Ayşe', lastName: 'Kaya', classId: 'class-1', className: 'Papatya', allergies: ['sut'] }),
      healthRow({ childId: 'c2', firstName: 'Deniz', lastName: 'Er', classId: 'class-2', className: 'Zambak', illnesses: ['astim'] }),
    ];
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Ayşe Kaya')).toBeInTheDocument();
      // Negatif assert — diğer şubenin (Zambak) öğrencisi çıktıda GÖRÜNMEZ.
      expect(alan.queryByText('Deniz Er')).not.toBeInTheDocument();
      expect(
        alan.getByText(`${HEALTH_METIN.filtreOzeti.onEk} ${HEALTH_METIN.filtre.subeEtiket}: Papatya`),
      ).toBeInTheDocument();
      // G19 Görev 11 (B6) — "toplam kayıt" YemekhaneRaporu.toplamEtiketi
      // filtrelenmiş satır sayısını (N=1, yalnız Papatya) basar — TAM
      // listenin (2) DEĞİL.
      expect(alan.getByText(HEALTH_METIN.yazdirRapor.toplamEtiketi(1))).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderPanel(rows);

    await user.click(screen.getByLabelText(HEALTH_METIN.filtre.subeEtiket));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Papatya' }));

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  // G19 Görev 11 (katlanan minor, Görev 8 M2) — filtre özeti satırında arama
  // parçası artık form etiketi "Ara" DEĞİL, tam kelimeli "Arama" ile yazılır
  // (form input etiketi HEALTH_METIN.filtre.aramaEtiket DEĞİŞMEDİ).
  it('arama filtresi seçiliyken filtre özeti "Arama: ..." yazar (kısa form etiketi "Ara" ile KARIŞTIRILMAZ)', async () => {
    const rows = [
      healthRow({ childId: 'c1', firstName: 'Ayşe', lastName: 'Kaya', classId: 'class-1', className: 'Papatya', allergies: ['sut'] }),
    ];
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(
        alan.getByText(`${HEALTH_METIN.filtreOzeti.onEk} ${HEALTH_METIN.filtreOzeti.aramaEtiketUzun}: "ayşe"`),
      ).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderPanel(rows);

    await user.type(screen.getByLabelText(HEALTH_METIN.filtre.aramaEtiket, { exact: false }), 'ayşe');
    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });

  // G19 Görev 11 (katlanan minor, Görev 8 M3) — rows dışarıdan güncellenip
  // seçili şube (classId) artık listede yoksa (ör. şube silindi/yeniden
  // adlandırıldı, ama filtre state'i panelde KALICI — kullanıcı henüz
  // temizlemedi), filtre özeti ham classId'yi (bir UUID) BASMAZ, o parçayı
  // özetten ÇIKARIR.
  it('rows dışarıdan güncellenip seçili şube listeden kalkarsa filtre özetinde ham classId (UUID) BASILMAZ', async () => {
    const rows = [
      healthRow({ childId: 'c1', firstName: 'Ayşe', lastName: 'Kaya', classId: 'class-1', className: 'Papatya', allergies: ['sut'] }),
      healthRow({ childId: 'c2', firstName: 'Deniz', lastName: 'Er', classId: 'class-2', className: 'Zambak', illnesses: ['astim'] }),
    ];
    const queryClient = createQueryClient();
    const user = userEvent.setup();
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <SaglikPaneli rows={rows} orgId="org-1" orgAdi="Demo Anaokulu" />
      </QueryClientProvider>,
    );

    await user.click(screen.getByLabelText(HEALTH_METIN.filtre.subeEtiket));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: 'Papatya' }));

    rerender(
      <QueryClientProvider client={queryClient}>
        <SaglikPaneli rows={[rows[1]]} orgId="org-1" orgAdi="Demo Anaokulu" />
      </QueryClientProvider>,
    );

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.queryByText(/class-1/)).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: HEALTH_METIN.istatistik.yazdirButon }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });
});

describe('EvrakOzet — yazdırma alanı eyleme koşullu (B1, KVKK)', () => {
  it('ilk render\'da data-print-area DOM\'da yok', () => {
    // G19 Görev 9 (B5) — EvrakOzet'in prop imzası genişledi
    // (filtreliSatirlar/filtreOzeti ZORUNLU); filtre yokmuş gibi (rotanın
    // hiçbir filtre uygulanmamış hali) rows'un TAMAMI + null geçilir. G45
    // E13 — `rows` KALDIRILDI, okul geneli özet artık `ozet` prop'undan gelir.
    const rows = [documentRow()];
    render(
      <EvrakOzet ozet={ozetFixture(rows)} orgAdi="Demo Anaokulu" filtreliSatirlar={rows} filtreOzeti={null} />,
    );
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('Yazdır tıklanınca print alanı DOM\'a girer + window.print çağrılır; sonra alan tekrar kalkar', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      expect(document.querySelector('[data-print-area]')).not.toBeNull();
    });
    const user = userEvent.setup();
    const rows = [documentRow()];
    render(
      <EvrakOzet ozet={ozetFixture(rows)} orgAdi="Demo Anaokulu" filtreliSatirlar={rows} filtreOzeti={null} />,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.yazdirButon }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  // G26 Bölüm 2 Görev S4 (e) — toplu basılı rapor veli telefonunu VARSAYILAN
  // MASKELİ basar (ham numara çıktıya sızmaz); reveal YOK, bu bir toplu
  // (N öğrenci) çıktı.
  it('veli telefonu print alanında MASKELİ basılır (ham numara çıktıda YOK)', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText(maskeleTelefon('5551234567'))).toBeInTheDocument();
      expect(alan.queryByText('5551234567')).not.toBeInTheDocument();
    });
    const user = userEvent.setup();
    const rows = [documentRow()];
    render(
      <EvrakOzet ozet={ozetFixture(rows)} orgAdi="Demo Anaokulu" filtreliSatirlar={rows} filtreOzeti={null} />,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.yazdirButon }));

    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  // G93-E A2-4 — TopluRapor artık ortak `YazdirmaAnteti`yi kullanır.
  it('antet okul adı + belge adı içerir', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Demo Anaokulu')).toBeInTheDocument();
      expect(alan.getByText(DOCUMENTS_METIN.raporYazdir.baslik)).toBeInTheDocument();
    });
    const user = userEvent.setup();
    const rows = [documentRow()];
    render(
      <EvrakOzet ozet={ozetFixture(rows)} orgAdi="Demo Anaokulu" filtreliSatirlar={rows} filtreOzeti={null} />,
    );

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.yazdirButon }));

    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});

describe('DocumentsPage — yazdırma ve kopyalama ekrandaki AKTİF filtreleri izler (B5, kullanıcı kararı)', () => {
  function membership(role: Membership['role']): Membership {
    return {
      organizationId: 'org-1',
      role,
      organization: { id: 'org-1', name: 'Demo Anaokulu', logoUrl: null },
    };
  }

  function orgValue(role: Membership['role'] = 'owner'): OrganizationContextValue {
    const m = membership(role);
    return {
      status: 'ready',
      memberships: [m],
      organization: m,
      setActiveOrganization: vi.fn(),
      refetch: vi.fn(),
    };
  }

  // G20 Faz 5A — bu ekran kolon YOK (yalnız filtre), tek kampüslü kalıp diğer
  // route testleriyle AYNI.
  function locationValue(partial: Partial<LocationContextValue> = {}): LocationContextValue {
    return {
      status: 'ready',
      locations: [
        {
          id: 'loc-1',
          organizationId: 'org-1',
          name: 'Merkez',
          code: null,
          city: null,
          district: null,
          address: null,
          phone: null,
          email: null,
          capacity: null,
          isActive: true,
        },
      ],
      activeLocationId: 'loc-1',
      canSelectAll: false,
      setActiveLocation: vi.fn(),
      refetch: vi.fn(),
      ...partial,
    };
  }

  function renderPage(rows: DocumentMatrixRow[]) {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedUseLocations.mockReturnValue(locationValue());
    mockedFetchDocumentMatrix.mockResolvedValue({ satirlar: rows, ozet: ozetFixture(rows) });
    const router = createMemoryRouter([{ path: '/documents', element: <DocumentsPage /> }], {
      initialEntries: ['/documents'],
    });
    return render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
  }

  it('filtre uygulanmadan Raporu Yazdır → çıktıda TAM liste + "Filtre yok" satırı', async () => {
    const rows = [
      documentRow({ childId: 'c1', ad: 'Ayşe', soyad: 'Kaya' }),
      documentRow({ childId: 'c2', ad: 'Deniz', soyad: 'Er' }),
    ];
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      // Filtre uygulanmadığından TÜM eksik-evraklı öğrenciler basılır.
      expect(alan.getByText('Ayşe Kaya')).toBeInTheDocument();
      expect(alan.getByText('Deniz Er')).toBeInTheDocument();
      expect(alan.getByText(DOCUMENTS_METIN.filtreOzeti.yok)).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderPage(rows);

    await screen.findByTestId('evrak-matrisi');
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.yazdirButon }));

    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  // G45 E13 — "Grup" (sabah/öğle) filtresi KALDIRILDI (get_document_
  // compliance dönüşü shift TAŞIMAZ); bu senaryo eşdeğer bir Select tabanlı
  // filtreyle (Eksik Belge — docType) YENİDEN kuruldu: Deniz'in anne-foto'su
  // teslim edilmiş (eksik=false) olduğundan "anne-foto Eksik" filtresi onu eler.
  it('belge filtresi seçiliyken Raporu Yazdır → çıktıda YALNIZ o belgesi eksik olan satırlar + filtre özeti', async () => {
    const rows = [
      documentRow({ childId: 'c1', ad: 'Ayşe', soyad: 'Kaya' }),
      documentRow({ childId: 'c2', ad: 'Deniz', soyad: 'Er', belgeler: belgelerFixtureWithOverride('anne-foto', false) }),
    ];
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Ayşe Kaya')).toBeInTheDocument();
      // Negatif assert — anne-foto'sunu teslim etmiş Deniz çıktıda GÖRÜNMEZ.
      expect(alan.queryByText('Deniz Er')).not.toBeInTheDocument();
      expect(
        alan.getByText(`${DOCUMENTS_METIN.filtreOzeti.onEk} ${DOCUMENTS_METIN.filtre.belgeEtiket}: anne-foto`),
      ).toBeInTheDocument();
      // G19 Görev 11 (B6) — "toplam kayıt" TopluRapor.toplamEtiketi
      // filtrelenmiş satır sayısını (N=1, yalnız Ayşe) basar — TAM listenin
      // (2) DEĞİL.
      expect(alan.getByText(DOCUMENTS_METIN.raporYazdir.toplamEtiketi(1))).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderPage(rows);

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ayşe Kaya');
    await user.click(screen.getByLabelText(DOCUMENTS_METIN.filtre.belgeEtiket));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: DOCUMENTS_METIN.filtre.belgeEksik('anne-foto') }));

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.yazdirButon }));

    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('belge filtresi aktifken Metin Kopyala → panoya kopyalanan metin filtreli kümeyi ve filtre özetini içerir', async () => {
    const rows = [
      documentRow({ childId: 'c1', ad: 'Ayşe', soyad: 'Kaya' }),
      documentRow({ childId: 'c2', ad: 'Deniz', soyad: 'Er', belgeler: belgelerFixtureWithOverride('anne-foto', false) }),
    ];
    const user = userEvent.setup();
    // children-detail.test.tsx İLE AYNI kalıp — setup() ÖNCE, clipboard
    // override SONRA (jsdom'da navigator.clipboard yalnız getter).
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    renderPage(rows);

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ayşe Kaya');
    await user.click(screen.getByLabelText(DOCUMENTS_METIN.filtre.belgeEtiket));
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByRole('option', { name: DOCUMENTS_METIN.filtre.belgeEksik('anne-foto') }));

    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.kopyalaButon }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining(`${DOCUMENTS_METIN.filtreOzeti.onEk} ${DOCUMENTS_METIN.filtre.belgeEtiket}: anne-foto`),
    );
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('Ayşe Kaya'));
    expect(navigator.clipboard.writeText).not.toHaveBeenCalledWith(expect.stringContaining('Deniz Er'));
  });

  // G26 Bölüm 2 Görev S6 (Ö4) — buildTopluRaporMetni'nin (features/documents/messages.ts)
  // düz-metin çıktısı basılı tablonun (evrak-ozet.tsx'teki `maskeleTelefon` hücresi, G26 Bölüm 2
  // Görev S4e) İKİZİDİR; "Metin Kopyala" panoya giden metinde de veli
  // telefonu MASKELİ olmalı, ham numara SIZMAMALI (aksi halde maskeleme
  // basılı çıktıda dursa bile kopya düğmesiyle atlatılabilir kozmetik bir
  // kontrol olurdu).
  it('Metin Kopyala → panoya kopyalanan metinde veli telefonu MASKELİ (ham numara panoya GİTMEZ)', async () => {
    const rows = [documentRow({ childId: 'c1', ad: 'Ayşe', soyad: 'Kaya' })];
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    renderPage(rows);

    const matrisi = await screen.findByTestId('evrak-matrisi');
    await within(matrisi).findByText('Ayşe Kaya');
    await user.click(screen.getByRole('button', { name: DOCUMENTS_METIN.ozet.kopyalaButon }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining(maskeleTelefon('5551234567')),
    );
    expect(navigator.clipboard.writeText).not.toHaveBeenCalledWith(expect.stringContaining('5551234567'));
  });
});

// G41 Görev 14 düzeltme turu 1 (B1, YÜKSEK — KVKK, G19-B1'in TEKRARI) —
// AdayKartiDialog'un print bloğu ÖNCEDEN `kartlar.length > 0` iken
// KOŞULSUZDU: dialog AÇIKKEN rastgele bir Ctrl+P, hatta dialog KAPANDIKTAN
// SONRA (React Query cache'i eski veriyi tutuyorsa) sayfadaki HERHANGİ bir
// window.print() aday no + ERİŞİM KODU gibi hassas verileri istenmeden
// basabiliyordu. İki katmanlı düzeltme sınanır: (1) dialog KAPALIYKEN (ya da
// hedef yokken) bileşen HİÇBİR ŞEY render etmez; (2) AÇIKKEN bile print alanı
// yalnız "Yazdır" tıklanan KISA pencerede DOM'a girer (yukarıdaki
// SaglikIstatistik/EvrakOzet bekçileriyle AYNI "window.print mock'unun
// İÇİNDEN sorulur" deseni).
describe('AdayKartiDialog — yazdırma alanı eyleme + AÇIK duruma koşullu (B1, KVKK)', () => {
  // Dosya-geneli `afterEach(vi.restoreAllMocks)` YALNIZ `vi.spyOn` tabanlı
  // mock'ları (ör. `window.print`) sıfırlar — `vi.mock(...)` fabrikasındaki
  // `getEntryCard` düz bir `vi.fn()`dir, çağrı geçmişi TESTLER ARASI
  // BİRİKİR (diğer describe blokları buna hiç ihtiyaç duymadı, HER testte
  // `.mockResolvedValue(...)` ile davranışı yeniden yazıyorlardı) — bu blok
  // `.not.toHaveBeenCalled()` iddia ettiğinden AÇIKÇA temizlenir.
  beforeEach(() => {
    mockedGetEntryCard.mockClear();
  });

  const HEDEF: AdayKartiTarget = {
    mode: 'tekil',
    applicationId: 'app-1',
    childName: 'Elif Demir',
    guardianName: 'Ayşe Demir',
    guardianPhone: '5551112233',
  };

  const TOREN_NOTU = 'Kura töreninde sonuçlar aday numarasıyla açıklanır. Bu kartı törene kadar saklayın.';
  // Web adresi ya da eski kura yolu izi.
  const ADRES_IZI = /https?:\/\/|\/kura\//;

  function renderDialog(overrides: { open?: boolean; target?: AdayKartiTarget | null } = {}) {
    return render(
      <QueryClientProvider client={createQueryClient()}>
        <AdayKartiDialog
          open={overrides.open ?? true}
          onOpenChange={vi.fn()}
          orgId="org-1"
          orgAdi="Demo Anaokulu"
          target={overrides.target === undefined ? HEDEF : overrides.target}
        />
      </QueryClientProvider>,
    );
  }

  it('dialog AÇIK + kartlar yüklendi iken data-print-area DOM\'da YOK ("Yazdır" tıklanmadan)', async () => {
    mockedGetEntryCard.mockResolvedValue([
      { applicationId: 'app-1', candidateNo: 5, ageGroupKey: 'bes_yas', position: 'havuz', nonce: 'n', accessCode: 'ABCD1234' },
    ]);
    renderDialog();

    // Kart yüklendi sinyali aday numarasıdır (erişim kodu satırı Y3-3'te kalktı).
    await screen.findByText('5');
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('"Yazdır" tıklanınca print alanı DOM\'a girer + window.print çağrılır; sonra alan tekrar kalkar', async () => {
    mockedGetEntryCard.mockResolvedValue([
      { applicationId: 'app-1', candidateNo: 5, ageGroupKey: 'bes_yas', position: 'havuz', nonce: 'n', accessCode: 'ABCD1234' },
    ]);
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      // Basılı sürüm ekran önizlemesiyle AYNI veriyi taşır (KartIcerik saf
      // bileşeni iki kopyada da kullanılır — dosya başı yorumu).
      const alan = within(area as HTMLElement);
      expect(alan.getByText('5')).toBeInTheDocument();
      // G93-E A2-4 — ızgaranın üstüne ortak `YazdirmaAnteti` eklendi.
      expect(alan.getByText('Demo Anaokulu')).toBeInTheDocument();
      expect(alan.getByText(LOTTERY_METIN.adayKarti.belgeAdiTumu)).toBeInTheDocument();
      // Y7-4 (K-Y7-20) — basılı kartta adres yok, tören notu var.
      expect(alan.getByText(TOREN_NOTU)).toBeInTheDocument();
      expect(area?.textContent).not.toMatch(ADRES_IZI);
    });
    const user = userEvent.setup();
    renderDialog();

    await user.click(await screen.findByRole('button', { name: LOTTERY_METIN.adayKarti.yazdir }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  // Y7-4 (K-Y7-20) — aday kartında ve kopyalanan metinde web adresi kalmadı; yerine tören notu.
  it('kartta ve kopyalanan metinde adres yok, tören notu var', async () => {
    mockedGetEntryCard.mockResolvedValue([
      { applicationId: 'app-1', candidateNo: 5, ageGroupKey: 'bes_yas', position: 'havuz', nonce: 'n', accessCode: 'ABCD1234' },
    ]);
    const user = userEvent.setup();
    const yaz = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    renderDialog();

    expect(await screen.findByText(TOREN_NOTU)).toBeInTheDocument();
    expect(screen.getByRole('dialog').textContent).not.toMatch(ADRES_IZI);

    await user.click(screen.getByRole('button', { name: LOTTERY_METIN.adayKarti.kopyala }));
    expect(yaz).toHaveBeenCalledTimes(1);
    const kopyalanan = yaz.mock.calls[0][0];
    expect(kopyalanan).toContain('Aday No 5');
    expect(kopyalanan).toContain(TOREN_NOTU);
    expect(kopyalanan).not.toMatch(ADRES_IZI);
  });

  it('dialog KAPALIYKEN (open=false) HİÇBİR ŞEY render edilmez — data-print-area DOM\'a HİÇ giremez', () => {
    mockedGetEntryCard.mockResolvedValue([
      { applicationId: 'app-1', candidateNo: 5, ageGroupKey: 'bes_yas', position: 'havuz', nonce: 'n', accessCode: 'ABCD1234' },
    ]);
    const { container } = renderDialog({ open: false });

    expect(container).toBeEmptyDOMElement();
    expect(document.querySelector('[data-print-area]')).toBeNull();
    // entriesQuery `enabled: open && target !== null` — open=false iken
    // RPC'ye HİÇ gidilmez (kapalı dialogda gereksiz istek de yok).
    expect(mockedGetEntryCard).not.toHaveBeenCalled();
  });

  it('hedef YOKKEN (target=null) HİÇBİR ŞEY render edilmez', () => {
    const { container } = renderDialog({ target: null });

    expect(container).toBeEmptyDOMElement();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });
});

// G46 Dalga E Görev E2 (Adım 2) — toplu EK-1/ÖBF baskısının print alanı da
// yalnız yazdırma anında DOM'a girer (yukarıdaki bekçilerle AYNI KVKK
// ilkesi); burada hiç tıklama YAPILMAZ — bileşenin "sorgu yalnız aktif !==
// null iken çalışır" kapısı ayrıca sınanır (butonların tıklanmış davranışı
// tests/features/toplu-baski.test.tsx'te).
describe('TopluKayitFormuDugmeleri — print alanı koşullu (G46 Dalga E, KVKK)', () => {
  function renderButtons() {
    return render(
      <QueryClientProvider client={createQueryClient()}>
        <TopluKayitFormuDugmeleri orgId="org-1" childIds={['c1', 'c2', 'c3']} okulAdi="Demo Anaokulu" />
      </QueryClientProvider>,
    );
  }

  it('render sonrası (hiçbir tıklama olmadan) toplu-kayit-formu-yazdirma print alanı DOM\'da YOK', () => {
    renderButtons();

    expect(screen.queryByTestId('toplu-kayit-formu-yazdirma')).toBeNull();
  });

  it('hiç tıklanmadan window.print() çağrılsa BİLE print alanı DOM\'a girmez (koşulsuz print alanı YASAK)', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderButtons();

    window.print();

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('toplu-kayit-formu-yazdirma')).toBeNull();
  });
});
