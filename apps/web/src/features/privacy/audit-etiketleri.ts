// features/privacy/audit-etiketleri.ts — G39 Task 3
// (docs/plans/39-denetim-kullanim.md; spec §7.2): sözlüklerin GÖVDESİ
// `features/audit/etiketler.ts` yaprak modülüne TAŞINDI (G39'da iki tüketici
// vardı: okulun "İşlem ve Erişim Kayıtları" kartı + platform panelinin denetim
// ekranı; panel Y3-1'de söküldü, bugün tek tüketici okul kartıdır). Bu dosya
// YALNIZ yeniden dışa aktarır — bu yoldan ithal eden üç
// dosya (components/erisim-kayitlari.tsx, tests/features/audit-etiketleri.test.ts,
// tests/routes/settings-privacy.test.tsx) DEĞİŞMEDEN çalışır.
export {
  AUDIT_ISLEM_ETIKETLERI,
  AUDIT_KAYIT_TURU_ETIKETLERI,
  kayitTuruEtiketi,
} from '../audit/etiketler';
