import type { AuditAction } from '@shared/audit-actions';

// features/audit/etiketler.ts — G39 Task 3 (docs/plans/39-denetim-kullanim.md;
// spec §7.2). YAPRAK modül: react/query/hiçbir feature'ın messages.ts'ini
// İTHAL ETMEZ. Sözlükler G26
// Bölüm 7 Görev 3'te `features/privacy/audit-etiketleri.ts` içinde doğmuştu;
// bugün TEK tüketicileri okulun "İşlem ve Erişim Kayıtları" kartıdır. Y3-1'e
// dek ürün sahibi panelinin denetim ekranı da kullanıyordu; privacy dizininin
// metin sözlüğü o ekranın chunk'ına girmesin diye içerik buraya taşınmıştı.
// Eski yol (`features/privacy/audit-etiketleri.ts`) yalnız yeniden dışa
// aktarır; o yoldan ithal eden dosyalar DEĞİŞMEDEN çalışır.
//
// `AuditAction` YALNIZ type-only import edilir — `AUDIT_ACTIONS` dizisinin
// (95+ anahtar) KENDİSİ bu dosyaya (ve dolayısıyla ürün chunk'ına) HİÇ girmez;
// derleme-anı bekçisi `Record<AuditAction, string>` imzasıdır (eksik anahtar =
// TypeScript derleme hatası), çalışma-anı bekçisi
// `tests/features/audit-etiketleri.test.ts` (katalog değerini KENDİSİ içe
// aktarır) + `tests/features/audit-etiketler-yaprak.test.ts` (yaprak
// bağımsızlığı).
//
// Etiketler Türkçe, sade, jargonsuz, kısaltmasız (hedef kullanıcı okul
// personeli) — İngilizce anahtar/kısaltma ekrana ASLA çıkmaz. Kaynak liste
// packages/shared/src/audit-actions.ts.

// privacy sözlüğündeki `erisimKayitlari.kayitTuruBilinmiyor` ile BİREBİR AYNI
// yaprak modül privacy sözlüğünü ithal ETMEDİĞİ için yerel sabit olarak
// yaşar; eşitliği `tests/features/audit-etiketler-yaprak.test.ts` denetler
// (iki metin ayrışırsa kapı KIRMIZI olur).
const KAYIT_TURU_BILINMIYOR = 'Diğer';

export const AUDIT_ISLEM_ETIKETLERI: Record<AuditAction, string> = {
  'child.created': 'Öğrenci kaydı oluşturuldu',
  'child.updated': 'Öğrenci bilgileri güncellendi',
  'child.deleted': 'Öğrenci kaydı silindi',
  'child.photo_updated': 'Öğrenci fotoğrafı güncellendi',
  'child.transferred': 'Öğrenci kampüsler arası nakledildi',
  'child.imported': 'Öğrenciler Excel\'den içe aktarıldı',
  // G85-B — import_staff RPC'si (personel toplu içe aktarma, /staff/import).
  'staff_member.imported': 'Personel toplu içe aktarıldı',
  // G66 Dalga A — apply_distribution RPC'si (şube dağıtımı, /branches).
  'child.class_assigned': 'Öğrencinin sınıfı dağıtımla atandı',
  'fee_plan.created': 'Aidat planı oluşturuldu',
  'fee_plan.updated': 'Aidat planı güncellendi',
  'invoice.generated': 'Fatura oluşturuldu',
  'invoice.cancelled': 'Fatura iptal edildi',
  'payment.recorded': 'Tahsilat kaydedildi',
  'lottery.created': 'Kura oluşturuldu',
  'lottery.updated': 'Kura güncellendi',
  'lottery.drawn': 'Kura çekildi',
  'lottery.approved': 'Kura tutanağı onaylandı',
  'application.created': 'Başvuru oluşturuldu',
  'application.updated': 'Başvuru güncellendi',
  'application.enrolled': 'Başvuru kayda dönüştürüldü',
  'consent.granted': 'Rıza verildi',
  'consent.revoked': 'Rıza geri çekildi',
  'data.exported': 'Veri paketi indirildi',
  'data.deleted': 'Kayıt imha edildi',
  'guardian.deleted': 'Veli kaydı silindi',
  // G68 — /guardians ekranı, 20260918100000_g68_veliler_rpc.sql (update_guardian /
  // link_guardian_child / unlink_guardian_child RPC'leri).
  'guardian.updated': 'Veli bilgileri güncellendi',
  'guardian.linked': 'Veli öğrenciyle ilişkilendirildi',
  'guardian.unlinked': 'Velinin öğrenciyle ilişkisi kaldırıldı',
  'kvkk_request.resolved': 'KVKK talebi sonuçlandırıldı',
  'kvkk_request.created': 'KVKK talebi oluşturuldu',
  'message.sent': 'Mesaj gönderildi',
  'media.uploaded': 'Fotoğraf/belge yüklendi',
  'media.deleted': 'Fotoğraf/belge silindi',
  'event.meb_imported': 'MEB takvim etkinliği içe aktarıldı',
  'health_profile.updated': 'Sağlık profili güncellendi',
  'medication.given': 'İlaç uygulaması kaydedildi',
  'development_report.published': 'Gelişim raporu yayımlandı',
  'child_document.updated': 'Öğrenci evrakı güncellendi',
  'absence_notice.created': 'Mazeret bildirimi oluşturuldu',
  'absence_notice.resolved': 'Mazeret bildirimi sonuçlandırıldı',
  'contact.requested': 'Yetkili kişi talebi oluşturuldu',
  'contact.resolved': 'Yetkili kişi talebi sonuçlandırıldı',
  'contact.updated': 'Yetkili kişi bilgisi güncellendi',
  'contact.deleted': 'Yetkili kişi kaydı silindi',
  'staff.saved': 'Personel kaydı kaydedildi',
  'staff.deleted': 'Personel kaydı pasife alındı',
  'staff_leave.created': 'İzin talebi oluşturuldu',
  'staff_leave.resolved': 'İzin talebi sonuçlandırıldı',
  'service_route.saved': 'Servis güzergâhı kaydedildi',
  'service_route.deleted': 'Servis güzergâhı silindi',
  'service_route.child_assigned': 'Öğrenci servise atandı',
  'expense.saved': 'Gider kaydedildi',
  'expense.deleted': 'Gider kaydı silindi',
  // G30 Faz 5/A Adım 1 — expense.saved/deleted İLE AYNI etiket kalıbı.
  'income.saved': 'Gelir kaydedildi',
  'income.deleted': 'Gelir kaydı silindi',
  // G99 — save_finance_item RPC'si (kalem kataloğu) ve manage-finance-documents
  // Edge Function'ı (gelir/gider kanıt belgesi).
  'finance_item.saved': 'Gelir-gider kalemi kaydedildi',
  'finance_document.uploaded': 'Gelir-gider belgesi yüklendi',
  'finance_document.deleted': 'Gelir-gider belgesi silindi',
  // G30 Faz 5/B Adım 1 — submit_payment_receipt. `receipt.resolved`i yazan
  // resolve_payment_receipt Y4-4'te kalktı; etiketi eski denetim kayıtları için kalır.
  'receipt.submitted': 'Dekont yüklendi',
  'receipt.resolved': 'Dekont sonuçlandırıldı',
  'communication.logged': 'İletişim kaydı oluşturuldu',
  'driver.saved': 'Şoför kaydı kaydedildi',
  'driver.status_changed': 'Şoför durumu değiştirildi',
  'driver.national_id_viewed': 'Şoför TC kimlik numarası görüntülendi',
  'driver.route_assigned': 'Şoför güzergâha atandı',
  'driver.route_unassigned': 'Şoförün güzergâh ataması kaldırıldı',
  'driver_document.updated': 'Şoför evrakı güncellendi',
  'driver.photo_updated': 'Şoför fotoğrafı güncellendi',
  'child_guardian.court_document_updated': 'Vasilik belgesi güncellendi',
  'bulletin.saved': 'Günlük bülten kaydedildi',
  'bulletin.published': 'Günlük bülten yayımlandı',
  'bulletin.deleted': 'Günlük bülten silindi',
  'bulletin.photo_uploaded': 'Bülten fotoğrafı yüklendi',
  'bulletin.photo_deleted': 'Bülten fotoğrafı silindi',
  'bulletin_settings.updated': 'Bülten ayarları güncellendi',
  'attendance_alert.cancelled': 'Devamsızlık uyarısı iptal edildi',
  'attendance_alert_rules.updated': 'Devamsızlık uyarı kuralları güncellendi',
  'attendance_alert_template.updated': 'Devamsızlık uyarı şablonu güncellendi',
  'pii.viewed': 'Gizli bilgi görüntülendi',
  'legal_text.published': 'Hukuki metin yayımlandı',
  // G46 Dalga A — save_contract_terms RPC'si (20260912100000_g46_contract_
  // terms.sql), legal_text.published İLE AYNI etiket kalıbı.
  'contract_terms.published': 'Sözleşme özel hususları yayımlandı',
  'retention.policy_updated': 'Saklama süresi ayarı güncellendi',
  'retention.purge_approved': 'İmha onaylandı',
  'retention.purge_postponed': 'İmha ertelendi',
  // Y8-3 (G18), Y8-4 (G12) — masaüstü yedek yöneticisinin dört eylemi.
  'backup.created': 'Yedek alındı',
  'backup.folder_changed': 'Yedek klasörü değiştirildi',
  'backup.recovery_key_renewed': 'Kurtarma anahtarı yenilendi',
  'backup.restored': 'Yedekten geri yüklendi',
  'health.viewed': 'Sağlık özeti görüntülendi',
  // G114 T6 (E1) — log_health_export RPC'si (20261020110000_g114_saglik_cikti_kaydi.sql):
  // sağlık ekranından Excel ya da yazdırma ile alınan mutfak çıktısının erişim kaydı.
  'health.exported': 'Sağlık listesi çıktısı alındı',

  // G41 Görev 7 — save_family_group/save_class_request RPC'leri.
  'family_group.saved': 'Aile grubu güncellendi',
  'class_request.saved': 'Sınıf talebi güncellendi',

  // G41 Görev 8 — kilit ailesi RPC'leri (lottery_lock/lottery_unlock/
  // lottery_reschedule).
  'lottery.locked': 'Kura kilitlendi',
  'lottery.unlocked': 'Kura kilidi açıldı',
  'lottery.rescheduled': 'Kura töreni ertelendi',

  // G41 Görev 10 — promote_reserve RPC'si (yedek çağırma).
  'lottery.reserve_promoted': 'Yedek adaya yer açıldı',

  // G45 Görev 1 — belge kataloğu ayarı (document_catalog) güncellendi.
  'document_catalog.updated': 'Belge kataloğu ayarı güncellendi',

  // G66 Dalga A — apply_distribution RPC'sinin özet kaydı (şube dağıtımı).
  'distribution.applied': 'Şube dağıtımı uygulandı',

  // G67-A — akademik yıl devri (org-düzeyi cari yıl ayarı + devir RPC'si).
  'org.settings_updated': 'Okul ayarları güncellendi',
  'academic_year.rolled_over': 'Eğitim yılı devredildi',
  'child.status_changed': 'Öğrenci durumu değiştirildi',

  // G89-A — save_fee_adjustment/delete_fee_adjustment/update_invoice_items
  // RPC'leri (20260924150000_g89_aidat_kalemler.sql), çocuk Aidat sekmesindeki
  // indirim/ek kalem tanımları ve fatura kalemi düzenleme eylemleri.
  'fee_adjustment.saved': 'Aidat indirimi/ek kalemi kaydedildi',
  'fee_adjustment.deleted': 'Aidat indirimi/ek kalemi silindi',
  'invoice.items_updated': 'Fatura kalemleri güncellendi',

  // G89-C — `document-pdf` Edge Function'ının ürettiği aksiyon (kayıt formu
  // ya da tahsilat makbuzu PDF'i üretildiğinde yazılır). Varlık tipi 'child'
  // zaten yukarıda tanımlı — yeni bir varlık etiketi GEREKMEZ.
  'document.generated': 'Belge PDF\'i üretildi',

  // Y4-2 — save_guardian_meeting_note / delete_guardian_meeting_note RPC'leri
  // (Görüşme Notları ekranı).
  'meeting_note.saved': 'Görüşme notu kaydedildi',
  'meeting_note.deleted': 'Görüşme notu silindi',
};

// `entity_type` kapalı bir katalog DEĞİLDİR (yazıcılar serbest metin verir:
// child/children, member, invoice, retention_policy, kvkk_request, guardian,
// staff_member, user, child_health_profile, bulletin, …) — bu yüzden
// `Record<string,string>` + nötr yedek etiket (`KAYIT_TURU_BILINMIYOR`).
export const AUDIT_KAYIT_TURU_ETIKETLERI: Record<string, string> = {
  child: 'Öğrenci',
  children: 'Öğrenci',
  member: 'Personel üyeliği',
  fee_plan: 'Aidat planı',
  invoice: 'Fatura',
  lottery: 'Kura',
  application: 'Başvuru',
  organization: 'Okul',
  consent: 'Rıza kaydı',
  guardian: 'Veli',
  kvkk_request: 'KVKK talebi',
  message: 'Mesaj',
  media_item: 'Fotoğraf/belge',
  event: 'Takvim etkinliği',
  child_health_profile: 'Sağlık profili',
  medication_log: 'İlaç kaydı',
  development_report: 'Gelişim raporu',
  child_document: 'Öğrenci evrakı',
  absence_notice: 'Mazeret bildirimi',
  child_contact: 'Yetkili kişi',
  staff_member: 'Personel',
  staff_leave: 'İzin talebi',
  service_route: 'Servis güzergâhı',
  expense: 'Gider',
  // G99 — save_income/delete_income denetim satırları entity_type 'income' yazar; bu tür G30'dan beri etiketsizdi ve ekranda 'Diğer' görünüyordu.
  income: 'Gelir',
  communication_log: 'İletişim kaydı',
  driver: 'Şoför',
  driver_document: 'Şoför evrakı',
  child_guardian: 'Vasilik ilişkisi',
  bulletin: 'Günlük bülten',
  bulletin_photo: 'Bülten fotoğrafı',
  bulletin_settings: 'Bülten ayarları',
  attendance_alert: 'Devamsızlık uyarısı',
  attendance_alert_template: 'Devamsızlık uyarı şablonu',
  user: 'Kullanıcı hesabı',
  legal_text: 'Hukuki metin',
  retention_policy: 'Saklama politikası',
  // Y8-3 (G18) — yedek yöneticisinin üç eyleminin entity_type'ı.
  backup: 'Yedek',
  // G45 Görev 6 — save_document_catalog/delete_document_catalog entity_type'ı.
  document_catalog: 'Belge kataloğu',
  // G66 Dalga B (B0-f) — apply_distribution RPC'sinin 'distribution.applied'
  // özet kaydının entity_type'ı (şube dağıtımı, /branches).
  distribution: 'Şube dağıtımı',
  // G67-A/2 — apply_academic_year_rollover RPC'sinin 'academic_year.rolled_over'
  // özet kaydının entity_type'ı.
  academic_year_rollover: 'Yıl devri',
  // G89-A — save_fee_adjustment/delete_fee_adjustment RPC'lerinin entity_type'ı
  // (invoice.items_updated zaten var olan 'invoice' anahtarını kullanır).
  fee_adjustment: 'Aidat indirimi/ek kalemi',
  // G99 — save_finance_item RPC'sinin entity_type'ı (kalem kataloğu).
  finance_item: 'Gelir-gider kalemi',
  // Y4-2 — save_guardian_meeting_note / delete_guardian_meeting_note RPC'lerinin entity_type'ı.
  meeting_note: 'Görüşme notu',
};

export function kayitTuruEtiketi(entityType: string | null): string {
  if (entityType === null) return KAYIT_TURU_BILINMIYOR;
  return AUDIT_KAYIT_TURU_ETIKETLERI[entityType] ?? KAYIT_TURU_BILINMIYOR;
}
