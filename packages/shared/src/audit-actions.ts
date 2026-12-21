// Aşama 12 Görev 2 — `audit_log.action` kapalı kataloğu (§7.2c — serbest metin
// YASAK). Tek kaynak burasıdır; katalog testi (apps/web/tests/shared/
// audit-actions.test.ts) migration'lardaki TÜM `insert into audit_log`
// literallerinin bu listede olduğunu denetler. Yeni eylem = ÖNCE bu listeye
// anahtar, SONRA kod (§7.2c).
//
// Not (Aşama 12 Görev 2 — katalog/kod senkron denetimi): teknik-mimari.md
// §7.2c'deki metin katalog, 2026-08-02 revizyonunda yazılırken Aşama 7-8'de
// ZATEN üretim koduna girmiş dört eylemi atlamıştı: `invitation.cancelled` +
// `invitation.resent` (20260729200000_staff_classes.sql), `member.reactivated`
// (aynı dosya, Y5-1'de kalkan set_member_status'un case-when'i — `v_action`
// değişkeni üzerinden, LİTERAL DEĞİL), `child.photo_updated`
// (20260730100000_children.sql).
// CLAUDE.md kuralı gereği ("kod onunla çelişirse ya doküman güncellenir ya kod
// düzeltilir") — geçmiş migration'lar APPEND-ONLY olduğundan (düzeltilemez) doküman
// güncellendi (teknik-mimari.md §7.2c listesine bu dört eylem eklendi); bu dosya
// artık HEM dokümanla HEM gerçek migration literalleriyle senkron. Tarihçe:
// davet akışı ve set_member_status Y5-1'de kalktı; üç `invitation.*` /
// `member.*` eylemi de o koşuda katalogdan silindi.
export const AUDIT_ACTIONS = [
  'child.created',
  'child.updated',
  'child.deleted',
  'child.photo_updated',
  // G20 Faz 3c — transfer_child RPC'sinin ürettiği aksiyon
  // (20260812150000_g20_lokasyon_nakil.sql). Diff yalnız id'ler taşır
  // (child_id + from_location + to_location) — çocuk adı/soyadı audit_log'a
  // YAZILMAZ (veri-minimizasyonu, D4 ilkesi). İdempotent tekrarda (aynı
  // hedefe ikinci çağrı) audit YAZILMAZ — import_meb_event emsali.
  'child.transferred',
  // G64 — import_children RPC'sinin TEK özet kaydı (20260917100000_g64_import_
  // children.sql). Diff yalnız sayılar (eklenen/atlanan/satir) taşır — ad/
  // telefon YOK. Çocuk başına child.created iç RPC'den gelir.
  'child.imported',
  // G66 Dalga A — apply_distribution RPC'sinin değişen her çocuk için bıraktığı
  // kayıt (20260917120000_g66_sube_dagitimi.sql). Diff yalnız id'ler taşır
  // (distribution_id + class_id_eski + class_id_yeni) — çocuk adı/soyadı
  // audit_log'a YAZILMAZ (child.transferred İLE AYNI veri-minimizasyonu ilkesi).
  'child.class_assigned',
  'fee_plan.created',
  'fee_plan.updated',
  'invoice.generated',
  'invoice.cancelled',
  'payment.recorded',
  'lottery.created',
  'lottery.updated',
  'lottery.drawn',
  'lottery.approved',
  'application.created',
  'application.updated',
  'application.enrolled',
  'consent.granted',
  'consent.revoked',
  'data.exported',
  'data.deleted',
  // G57 Dalga C Görev C1 — `soft_delete_guardian` RPC'sinin ürettiği aksiyon
  // (20260909140000_g57_soft_delete_guardian.sql). Diff sabit '{}'::jsonb
  // (§7.2c — PII/veli adı YAZILMAZ).
  'guardian.deleted',
  // G68-A/1 (Sonnet-A) — `update_guardian` RPC'sinin ürettiği aksiyon
  // (20260918100000_g68_veliler_rpc.sql, spec §2 A→B SÖZLEŞME 3). entity_type
  // 'guardian', diff YALNIZ `{alanlar: [...]}` — değişen alan ADLARI
  // (full_name/phone/email/address), değer/ad İÇERİĞİ YAZILMAZ (guardian.
  // deleted İLE AYNI veri-minimizasyonu ilkesi). Hiç alan değişmediyse satır
  // hiç YAZILMAZ.
  'guardian.updated',
  // G68-A/1 (Sonnet-A) — `link_guardian_child` RPC'sinin ürettiği aksiyon
  // (20260918100000_g68_veliler_rpc.sql, spec §2). entity_type 'guardian',
  // diff `{child_id, relation}` — çocuk/veli ADI YAZILMAZ.
  'guardian.linked',
  // G68-A/1 (Sonnet-A) — `unlink_guardian_child` RPC'sinin ürettiği aksiyon
  // (20260918100000_g68_veliler_rpc.sql, spec §2). guardian.linked İLE AYNI
  // diff şekli (`{child_id, relation}` — SİLİNMEDEN ÖNCEKİ ilişki).
  'guardian.unlinked',
  // Dalga 1 (veli portalı) Görev 2 — resolve_kvkk_request RPC'sinin ürettiği
  // aksiyon (20260805110000_veli_portali_rpc.sql).
  'kvkk_request.resolved',
  // G26 Bölüm 6 Görev 2 — `record_kvkk_request` RPC'sinin ürettiği aksiyon
  // (20261118110000_y4_mazeret_kvkk_kayit.sql). Diff yalnız tip+konu+çocuk id'si
  // taşır, serbest not (`p_note`) YAZILMAZ (§7.2c).
  'kvkk_request.created',
  // Dalga 2 (iletişim) Görev 2 — send_message RPC'sinin ürettiği aksiyon
  // (20260805104000_mesajlasma_rpc.sql). RPC Y4-10'da silindi; anahtar eski
  // denetim kayıtları için kalır. §7.2c'de listelenen diğer üç D2
  // anahtarı (media.uploaded, media.deleted, event.meb_imported) sonraki
  // görevlerin kapsamı.
  'message.sent',
  // Dalga 2 (iletişim) Görev 7 — manage-media EF'inin ürettiği iki aksiyon
  // (supabase/functions/manage-media/index.ts, finalize/delete aksiyonları).
  // Bu ikisi bir SQL migration'da DEĞİL, EF'in service_role client'ıyla
  // TS'ten yazılır — audit-actions.test.ts'in migration-tarayıcısı bu yüzden
  // bu iki anahtarı HİÇ göremez (kör-tarama sigortası bunu etkilemez, tarayıcı
  // yalnız migration'ları kapsar); katalog kuralı yine de bağlayıcı (§7.2c).
  'media.uploaded',
  'media.deleted',
  // Dalga 2 (iletişim) Görev 10 — import_meb_event RPC'sinin ürettiği aksiyon
  // (20260805130000_takvim_sema.sql) — yalnız GERÇEK insert'te (idempotent
  // tekrarda audit YAZILMAZ).
  'event.meb_imported',
  // Dalga 3 (sağlık & kayıt) Görev 2 — save_health_profile RPC'sinin ürettiği
  // aksiyon (20260805170000_saglik_rpc.sql). Diff İÇERİK taşımaz (yalnız
  // child_id + gönderilen alan adları) — PHI audit_log'a sızmaz (bkz. o
  // migration'ın "TASARIM KARARI 3" yorumu).
  'health_profile.updated',
  // Dalga 3 (sağlık & kayıt) Görev 5 — log_medication RPC'sinin ürettiği
  // aksiyon (20260805190000_ilac_sema.sql). Diff İÇERİK taşımaz (yalnız
  // child_id) — health_profile.updated İLE AYNI PHI-minimizasyonu ilkesi
  // (TASARIM KARARI 4).
  'medication.given',
  // Dalga 3 (sağlık & kayıt) Görev 8 — publish_development_report RPC'sinin
  // ürettiği aksiyon (20260805200000_gelisim_sema.sql). RPC Y4-10'da silindi;
  // anahtar eski denetim kayıtları için kalır. Diff yalnız child_id
  // taşır (rapor gövdesi PHI değildir ama yine de audit_log'a İÇERİK
  // sızdırılmaz — health_profile.updated/medication.given İLE AYNI ilke).
  'development_report.published',
  // Dalga 3 (sağlık & kayıt) Görev 12 — set_child_document RPC'sinin ürettiği
  // aksiyon (20260805210000_evrak_sema.sql). Diff veri-minimizasyonu
  // çizgisinde: yalnız doc_type + yeni durum (dosya yolu/isim YAZILMAZ —
  // health_profile.updated/medication.given İLE AYNI PHI-minimizasyonu
  // ilkesi, evrak işareti sağlık verisi olmasa da aynı disiplin uygulanır).
  'child_document.updated',
  'document_catalog.updated',
  // Dalga 3 (sağlık & kayıt) Görev 15 — create_absence_notice/resolve_
  // absence_notice RPC'lerinin ürettiği iki yeni aksiyon (mazeret_sema.sql).
  // created: diff child_id + reason_type + date_from/date_to taşır (serbest
  // metin `description` veli beyanı — audit'e YAZILMAZ, health_profile.
  // updated/medication.given İLE AYNI veri-minimizasyonu ilkesi). resolved:
  // resolve_kvkk_request emsaliyle AYNI (status + resolution_note + child_id).
  'absence_notice.created',
  'absence_notice.resolved',
  // Dalga 3 (sağlık & kayıt) Görev 17 — add_child_contact/
  // resolve_child_contact RPC'lerinin ürettiği iki yeni aksiyon
  // (kisiler_sema.sql). requested: add_child_contact (DOĞRUDAN approved)
  // yazar; Y4-10'da silinen request_child_contact (veli, pending) da AYNI
  // anahtarı kullanırdı — eski kayıtlarda diff'teki `status` alanı iki yolu
  // ayırt eder (kişi adı/telefonu audit'e YAZILMAZ, health_profile.updated İLE AYNI veri-
  // minimizasyonu ilkesi). resolved: resolve_kvkk_request/absence_notice.
  // resolved İLE AYNI (status + resolution_note + contact_id, entity_id
  // = child_id).
  'contact.requested',
  'contact.resolved',
  // Dalga 3 (sağlık & kayıt) Görev 17 FİX TURU 1 (inceleme — Important):
  // update_child_contact/delete_child_contact'ın audit YAZMAMASI izsiz bir
  // yazma yüzeyi bırakıyordu — can_pickup (teslim yetkisi) sessizce
  // değiştirilebiliyor/onaylı kayıt hard-delete edilebiliyordu; dalganın HER
  // yazma RPC'si audit'li olması gerekirken en hassas yüzey istisna
  // olamazdı. updated: diff contact_id + can_pickup (YENİ değer) taşır.
  // deleted: diff contact_id + can_pickup (SİLİNMEDEN ÖNCEKİ değer) taşır —
  // ikisinde de entity_id=child_id (contact.requested/resolved İLE AYNI
  // kalıp), AD/TELEFON YİNE audit'e YAZILMAZ (veri-minimizasyonu ilkesi).
  'contact.updated',
  'contact.deleted',
  // Dalga 4 (operasyon) Görev 2 — save_staff_member/archive_staff_member
  // RPC'lerinin ürettiği iki yeni aksiyon
  // (20260806140000_personel_rpc.sql). saved: save_staff_member (kaydet/
  // güncelle/aktif-pasif toggle) yazar — diff yalnız
  // staff_id+role+active taşır (AD/TELEFON/E-POSTA audit'e YAZILMAZ, contact.
  // requested İLE AYNI veri-minimizasyonu ilkesi). deleted: archive_staff_
  // member'ın ürettiği aksiyon — diff yalnız staff_id taşır (HARD-DELETE YOLU
  // YOK, yalnız active=false).
  'staff.saved',
  'staff.deleted',
  // Dalga 4 (operasyon) Görev 4 — create_staff_leave/resolve_staff_leave
  // RPC'lerinin ürettiği iki yeni aksiyon (20260806150000_izin_sema.sql).
  // created: diff staff_id+type+tarihler (start_date/end_date) taşır — NOT
  // (serbest metin, "Hastalık" türünde bile veli/personel BEYANI) audit'e
  // ASLA girmez, staff.saved/contact.requested İLE AYNI veri-minimizasyonu
  // ilkesi. resolved: absence_notice.resolved/contact.resolved İLE AYNI
  // (status + resolution_note + staff_id).
  'staff_leave.created',
  'staff_leave.resolved',
  // Dalga 4 (operasyon) Görev 6 — save_service_route/delete_service_route/
  // assign_child_route RPC'lerinin ürettiği üç yeni aksiyon (20260806160000_
  // servis_sema.sql). saved: diff route_id+active taşır, `driver_id` YALNIZ
  // istekte `driverId` anahtarı VARSA eklenir (koşullu — REVİZYON 2026-08-24,
  // G34 Görev D3: eski `driver_staff_id` anahtarı köprüyle birlikte SÖKÜLDÜ;
  // ad/plaka/telefon HÂLÂ YAZILMAZ). deleted: diff yalnız route_id taşır (staff.
  // deleted İLE AYNI veri-minimizasyonu ilkesi). child_assigned: diff YALNIZ
  // child_id+route_id taşır (brief AYNEN "ad/plaka girmez" — p_route null
  // olduğunda route_id de null, çıkar olayının kaydı).
  'service_route.saved',
  'service_route.deleted',
  'service_route.child_assigned',
  // Dalga 4 (operasyon) Görev 9 — save_expense/delete_expense RPC'lerinin
  // ürettiği iki yeni aksiyon (20260806180000_gider_sema.sql). İKİSİ de diff'e
  // amount+category YAZAR — D4'ün diğer aksiyonlarının veri-minimizasyonu
  // ilkesinin BİLİNÇLİ İSTİSNASI (finansal denetim izi, migration'ın TASARIM
  // KARARI 4'ü — description YİNE YAZILMAZ). saved: create/update AYNI
  // aksiyonu kullanır (staff.saved/service_route.saved İLE AYNI kalıp).
  // deleted: soft-delete sonrası SİLİNMEDEN ÖNCEKİ amount/category'yi taşır.
  'expense.saved',
  'expense.deleted',
  // G30 Faz 5/A Adım 1 — save_income/delete_income RPC'lerinin ürettiği iki
  // yeni aksiyon (20260825110000_g30_gelir_sema.sql). expense.saved/deleted
  // İLE AYNI kalıp: diff'e amount+category YAZAR (description/document_no
  // YİNE YAZILMAZ, TASARIM KARARI 4 İSTİSNASI).
  'income.saved',
  'income.deleted',
  // G99 Koşu A — `save_finance_item` RPC'sinin ürettiği aksiyon
  // (20261001100000_g99_finans_kalem_katalogu.sql). entity_type 'finance_item',
  // entity_id NULL (slug uuid değil), diff {slug, tur, grup, aktif, sistem_turu} —
  // etiket/açıklama/THP kodu YAZILMAZ (veri minimizasyonu).
  'finance_item.saved',
  // G99 Koşu B — `manage-finance-documents` Edge Function'ının ürettiği iki
  // aksiyon (gelir/gider kaydına kanıt belgesi yükleme ve kaldırma). Bu ikisi bir
  // SQL migration'ında DEĞİL, EF'in service_role istemcisiyle TS'ten yazılır —
  // audit-actions.test.ts'in migration-tarayıcısı onları HİÇ göremez (media.uploaded
  // İLE AYNI kör-nokta); katalog-önce disiplini yine de bağlayıcıdır (§7.2c).
  // diff {entry_type, entry_id} — dosya adı ve yolu ASLA yazılmaz.
  'finance_document.uploaded',
  'finance_document.deleted',
  // G30 Faz 5/B Adım 1 — dekont aksiyonları (20260825130000_g30_dekont_sema.sql).
  // `receipt.submitted`i submit_payment_receipt yazar; `receipt.resolved`i yazan
  // resolve_payment_receipt Y4-4'te kalktı, anahtarı eski denetim
  // kayıtları için kalır. TASARIM KARARI 4 (veri minimizasyonu): diff'e receipt_id+invoice_id+
  // status (+ onayda payment_id) yazılır — ret gerekçesi (serbest metin) ve
  // dosya yolu diff'e GİRMEZ.
  'receipt.submitted',
  'receipt.resolved',
  // Dalga 4 (operasyon) Görev 11 — log_communication RPC'sinin ürettiği tek
  // aksiyon (20260806190000_iletisim_logu_sema.sql). Diff yalnız log_type+
  // action taşır (title/target_summary/recipient_count YAZILMAZ — health_
  // profile.updated/contact.requested İLE AYNI veri-minimizasyonu ilkesi).
  'communication.logged',
  // G21 Faz 2 — şoför yönetimi RPC'lerinin ürettiği altı yeni aksiyon
  // (20260813120000_g21_sofor_rpc.sql + 20260813130000_g21_sofor_rota_
  // entegrasyon.sql). TC kimlik no HİÇBİR diff'e GİRMEZ — staff.saved/
  // contact.requested İLE AYNI veri-minimizasyonu ilkesi, burada KVKK
  // nedeniyle MUTLAK. saved: diff yalnız driver_id+status. status_changed:
  // driver_id+status. national_id_viewed: kod tabanındaki İLK okuma-olayı
  // (G08 raporunun 2b önerisi) — diff YALNIZ driver_id, okunan DEĞER değil.
  // route_assigned/route_unassigned: diff route_id+driver_id+role (ad/plaka
  // GİRMEZ — service_route.child_assigned İLE AYNI kalıp).
  // driver_document.updated: diff doc_type+is_submitted (dosya yolu/isim
  // ASLA — child_document.updated İLE AYNI ilke).
  'driver.saved',
  'driver.status_changed',
  'driver.national_id_viewed',
  'driver.route_assigned',
  'driver.route_unassigned',
  'driver_document.updated',
  // G21 Faz 3 — manage-driver-documents EF'inin ürettiği aksiyon
  // (supabase/functions/manage-driver-documents/index.ts, foto scope'unun
  // finalize ve delete akışları). child.photo_updated ile AYNI kalıp.
  // Bu anahtar bir SQL migration'da DEĞİL, EF'in service_role client'ıyla
  // TS'ten yazılır — audit-actions.test.ts'in migration-tarayıcısı onu HİÇ
  // göremez (media.uploaded/media.deleted ile aynı durum); katalog kuralı
  // yine de bağlayıcı (§7.2c). Diff dosya yolu TAŞIMAZ, yalnız driver_id +
  // temizlendi mi bilgisi.
  'driver.photo_updated',
  // G22 Faz 3 — manage-guardian-documents EF'inin ürettiği aksiyon (henüz
  // yazılmadı, bu fazın kapsamı dışında; katalog-önce disiplini gereği
  // ANAHTAR ÖNCE eklenir). driver.photo_updated İLE AYNI kalıp: vasi mahkeme
  // kararı belgesinin (guardian_court_orders.document_path) finalize/delete
  // akışları. Bir SQL migration'da DEĞİL, EF'in service_role client'ıyla
  // TS'ten yazılacak — audit-actions.test.ts'in migration-tarayıcısı bu
  // anahtarı HİÇ göremez (media.uploaded/driver.photo_updated İLE AYNI kör-
  // nokta); katalog kuralı yine de bağlayıcı (§7.2c). Diff dosya yolu
  // TAŞIMAYACAK, yalnız child_guardian_id + temizlendi mi bilgisi.
  'child_guardian.court_document_updated',
  // G23 Faz 3 — bülten RPC katmanının ürettiği altı yeni aksiyon
  // (20260815130000_g23_bulten_rpc.sql). Bülten İÇERİĞİ / çocuk adı / not
  // metni / foto yolu HİÇBİR diff'e girmez — health_profile.updated/
  // contact.requested İLE AYNI veri-minimizasyonu ilkesi.
  // saved: save_daily_bulletin — diff bulletin_id+class_id+date+status.
  // published: publish_bulletin — diff bulletin_id+class_id+date.
  // deleted: delete_bulletin — diff SİLİNMEDEN ÖNCEKİ bulletin_id+class_id+
  // date (expense.deleted İLE AYNI "silinmeden önceki değer" disiplini).
  'bulletin.saved',
  'bulletin.published',
  'bulletin.deleted',
  // photo_uploaded/photo_deleted: finalize_bulletin_photo_row/delete_
  // bulletin_photo_row (media_db_cifti klonu, YALNIZ service_role) SQL
  // migration'ında YAZILIR — driver.photo_updated/child_guardian.court_
  // document_updated'ın EF kör-noktasından FARKLI olarak audit-actions.
  // test.ts'in migration-tarayıcısı bu iki anahtarı GÖRÜR (katalogda
  // olmazlarsa test KIRMIZI olur). Diff dosya yolu TAŞIMAZ, yalnız
  // bulletin_id (foto çiftinin gerekçesi için bkz. o migration'ın başlık
  // yorumu).
  'bulletin.photo_uploaded',
  'bulletin.photo_deleted',
  // settings.updated: save_bulletin_settings — diff YALNIZ DEĞİŞEN altı
  // bölüm bayrağını taşır (satır yoksa tümü "yeni" sayılır).
  'bulletin_settings.updated',
  // G24 Faz 3 (yarı 1) — devamsızlık uyarı RPC katmanının ürettiği üç yeni
  // aksiyon (20260816120000_g24_uyari_rpc.sql). Çocuk adı/soyadı ve şablon
  // İÇERİK metni HİÇBİR diff'e girmez — health_profile.updated/bulletin.saved
  // İLE AYNI veri-minimizasyonu ilkesi.
  // cancelled: cancel_attendance_alert — diff iptal_notu+child_id+kanal taşır.
  // rules.updated: save_alert_rules — diff eklenen/guncellenen/pasiflesen üç
  // sayacını taşır (tam no-op'ta HİÇ yazılmaz — G23 M-3 dersi). Kural SİLME
  // yolu yok — listede olmayan kural aktif=false'a çekilir.
  // template.updated: save_alert_template — diff tip+icerik_uzunluk taşır
  // (içerik metni YAZILMAZ; içerik değişmediyse audit de YAZILMAZ).
  'attendance_alert.cancelled',
  'attendance_alert_rules.updated',
  'attendance_alert_template.updated',
  // G26 Bölüm 2 — `log_pii_view` RPC'sinin ürettiği aksiyon
  // (20260818130000_g26_maskeleme_log.sql). `driver.national_id_viewed`'in
  // GENELLEŞTİRİLMİŞ hâli — G08 raporunun 2b önerisinin (okuma-olayı denetim
  // izi) `driver` dışındaki entity'lere (`child`/`staff_member`) yayılması.
  // Diff YALNIZ `entity_type` + `field` taşır (satır zaten `entity_id`
  // kolonuyla BİRLİKTE hangi kayda bakıldığını taşıdığından toplamda satır
  // yalnız entity_type + entity_id + field bilgisini içerir) — okunan
  // DEĞER, ad, telefon, maske hiçbir zaman yazılmaz (`health_profile.
  // updated` İLE AYNI veri-minimizasyonu ilkesi). Bu anahtar bir SQL
  // migration'ında yazıldığı için audit-actions.test.ts'in migration-
  // tarayıcısı onu GÖRÜR — katalogdan çıkarılırsa test KIRMIZI olur
  // (`bulletin.photo_uploaded` İLE AYNI durum).
  'pii.viewed',
  // G26 Bölüm 4 Görev 1 — save_legal_text RPC'sinin ürettiği aksiyon
  // (20260819100000_g26_riza_sema.sql). Metnin KENDİSİ diff'e YAZILMAZ;
  // diff yalnız consent_type + surum + icerik_uzunluk taşır (veri minimizasyonu).
  'legal_text.published',
  // G46 Dalga A — save_contract_terms RPC'sinin ürettiği aksiyon
  // (20260912100000_g46_contract_terms.sql). Diff yalnız surum + icerik_uzunluk taşır
  // (legal_text.published ile aynı veri minimizasyonu).
  'contract_terms.published',
  // G26 Bölüm 5 Görev 1 — katalog ÖNCEDEN hazırlanır (data.deleted/data.
  // exported emsali — Görev 2'ye kadar kullanılmamıştı). Bu anahtarı
  // bu görevde hiçbir SQL kullanmaz; Görev 3'ün `save_retention_policy`
  // DEFINER RPC'si üretecek (20260820100000_g26_saklama_sema.sql yalnız
  // `retention_policies`/`purge_queue` tablolarını açar, RPC yazmaz).
  'retention.policy_updated',
  // Y7-3 (G11) — bekleyen imhanın onayı ve ertelenmesi. Masaüstü ana süreci yazar
  // (apps/desktop/src/cekirdek/zamanlayici/imha.ts), SQL migration'ı değil. entity_type
  // 'retention_policy', diff yalnız üç sayı (ayrılan öğrenci, işlem kaydı, kura başvurusu).
  'retention.purge_approved',
  'retention.purge_postponed',
  // Y8-3 (G18) — yedeğin günlük kullanımı. Masaüstü ana süreci yazar
  // (apps/desktop/src/cekirdek/yedek/yonetici.ts), SQL migration'ı değil. entity_type 'backup'.
  // `backup.created` diff: neden, bayt, kopya durumu; `backup.folder_changed` klasörün yolunu
  // YAZMAZ; `backup.recovery_key_renewed` diff boş. Kendiliğinden alınan yedekte aktör boştur.
  'backup.created',
  'backup.folder_changed',
  'backup.recovery_key_renewed',
  // Y8-4 (G12) — geri yüklemeden sonraki ilk başarılı açılışta bir kez yazılır; aktör boştur, diff yalnız
  // yedeğin tarihidir (yol ve dosya adı YAZILMAZ). "Önceki verilere dön"den sonra yazılmaz.
  'backup.restored',
  // G26 Bölüm 7 Görev 2 — get_child_health_summary'nin veri DÖNDÜRDÜĞÜ dallarında
  // yazılan okuma-olayı (20260822110000_g26_erisim_log_okuma.sql). `pii.viewed`
  // ve `driver.national_id_viewed` emsali: diff YALNIZ
  // {"kaynak":"ozet"} taşır — okunan DEĞER, çocuğun ADI, special_condition metni
  // veya riza_var bilgisi HİÇBİR zaman yazılmaz (veri minimizasyonu, §7.2c).
  // Personel VE veli okumaları AYNI şekilde loglanır. Rıza-YOK dönüşünde (erişim
  // gerçekleşmedi) satır YAZILMAZ. Toplu liste/roster okumaları LOGLANMAZ (D2 —
  // hacim). Bu anahtar bir SQL migration'ında yazıldığı için audit-actions.test.ts'in
  // migration-tarayıcısı onu GÖRÜR — katalogdan çıkarılırsa test KIRMIZI olur.
  'health.viewed',
  // G114 T6 (E1) — `log_health_export` RPC'sinin ürettiği aksiyon
  // (20261020110000_g114_saglik_cikti_kaydi.sql): sağlık ekranından alınan
  // mutfak çıktısının (Excel ya da yazdırma) ERİŞİM KAYDI. entity_type
  // 'organization', entity_id okul; diff YALNIZ {kaynak, satir} taşır — çocuk
  // adı ya da sağlık değeri audit_log'a YAZILMAZ (health.viewed İLE AYNI
  // veri-minimizasyonu ilkesi). Bu anahtar bir SQL migration'ında yazıldığı için
  // audit-actions.test.ts'in migration-tarayıcısı onu GÖRÜR — katalogdan
  // çıkarılırsa test KIRMIZI olur.
  'health.exported',

  // G41 Görev 7 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §4.6) —
  // save_family_group/save_class_request RPC'lerinin ürettiği iki aksiyon
  // (20260829140000_g41_tanim_rpc.sql). saved (family_group): diff
  // action(create|join|leave|update|delete) + application_id/family_group_id
  // taşır — çocuk/veli adı ASLA yazılmaz. saved (class_request): diff
  // action(upsert|delete) + iki application_id + kind taşır — serbest not
  // (`note`) YAZILMAZ (receipt.resolved İLE AYNI veri-minimizasyonu ilkesi).
  'family_group.saved',
  'class_request.saved',

  // G41 Görev 8 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §5.2,
  // §5.6, §3) — kilit ailesi RPC'lerinin (lottery_lock/lottery_unlock/
  // lottery_reschedule, 20260829150000_g41_kilit_rpc.sql) ürettiği üç
  // aksiyon. `lottery_set_stage` (service_role, tören evre geçişi) audit
  // YAZMAZ — yalnız ceremony_stage/draw_failed_at günceller, ayrı bir
  // aksiyon EKLENMEDİ.
  'lottery.locked',
  'lottery.unlocked',
  'lottery.rescheduled',

  // G41 Görev 10 (docs/superpowers/specs/2026-08-27-kura-v2-design.md §4.6,
  // §5.8) — `promote_reserve` RPC'sinin ürettiği aksiyon (20260829170000_
  // g41_kayit_rpc.sql). Diff group/split/promoted[] taşır — çocuk/veli adı
  // ASLA yazılmaz. `save_application`(withdraw→vacated) VE `enroll_
  // application`ın withdrawn_after_lock otomatik-uzlaştırma dalı YENİ bir
  // aksiyon EKLEMEZ — ikisi de mevcut `application.updated`/`application.
  // enrolled` aksiyonlarını (diff'te ayırt edici alanlarla) yeniden kullanır.
  'lottery.reserve_promoted',

  // G66 Dalga A — apply_distribution RPC'sinin ürettiği TEK özet kaydı
  // (20260917120000_g66_sube_dagitimi.sql, spec §3). entity_type 'distribution',
  // diff `{yerlesen, degisen, mod}` — çocuk/veli adı YOK (yalnız sayılar + mod).
  // Değişen her çocuk için ayrıca `child.class_assigned` (yukarıda) yazılır.
  'distribution.applied',
  // G67-A/1 (Sonnet-A) — save_organization_settings RPC'sinin ürettiği aksiyon
  // (20260917140000_g67_organization_settings.sql, spec §3.1). entity_type
  // 'organization', diff yalnız `{current_academic_year_eski, current_academic_
  // year_yeni}` — PII yok.
  'org.settings_updated',
  // G67-A/2 (Sonnet-B) — apply_academic_year_rollover RPC'sinin ürettiği TEK özet
  // kaydı (20260917150000_g67_yil_devri.sql, spec §3.2). entity_type
  // 'academic_year_rollover', diff `{from_year, to_year, yeni_sinif, terfi,
  // sinifsiz, mezun, ayrildi}` — çocuk/veli adı YOK. Terfi/sınıfsız olan her
  // çocuk için ayrıca `child.class_assigned` (yukarıda) yazılır.
  'academic_year.rolled_over',
  // G67-A/2 (Sonnet-B) — apply_academic_year_rollover'ın mezun/ayrılan her çocuk
  // için bıraktığı kayıt. Diff yalnız id'ler taşır (rollover_id + status_eski +
  // status_yeni) — child.class_assigned İLE AYNI veri-minimizasyonu ilkesi.
  'child.status_changed',
  // G85-B (Sonnet-A) — `import_staff` RPC'sinin TEK özet kaydı
  // (20260923220000_g85_import_staff.sql). entity_type 'organization',
  // diff yalnız sayılar taşır (eklenen/atlanan/satir) — ad/telefon/e-posta
  // YAZILMAZ (child.imported İLE AYNI veri-minimizasyonu ilkesi). Personel
  // başına `staff.saved` iç RPC'den (save_staff_member) gelir.
  'staff_member.imported',
  // G89-A (Sonnet-B) — `save_fee_adjustment`/`delete_fee_adjustment` RPC'lerinin
  // ürettiği aksiyonlar (20260924150000_g89_aidat_kalemler.sql, spec K1).
  // entity_type 'fee_adjustment', entity_id tanımın id'si, diff
  // `fee_adjustment.saved` için {child_id, tur, hesap, deger, academic_year},
  // `fee_adjustment.deleted` için {child_id, tur} — tanımın adı/notu YAZILMAZ
  // (veri-minimizasyonu, child.transferred İLE AYNI ilke).
  'fee_adjustment.saved',
  'fee_adjustment.deleted',
  // G89-A (Sonnet-B) — `update_invoice_items` RPC'sinin ürettiği aksiyon (aynı
  // migration, spec K4). entity_type 'invoice', entity_id fatura id'si, diff
  // {invoice_id, eski_tutar, yeni_tutar, kalem_adedi}.
  'invoice.items_updated',
  // G89-C (Sonnet-B) — `document-pdf` Edge Function'ının ürettiği aksiyon
  // (20260924160000_g89_uretilen_belgeler.sql, spec K6/K9). entity_type
  // 'child', entity_id üretilen belgenin çocuğu, diff {tur, byte_size} —
  // dosya YOLU ASLA yazılmaz (purge-storage kuralı, driver.photo_updated/
  // child_guardian.court_document_updated İLE AYNI ilke). Bu anahtar bir SQL
  // migration'ında DEĞİL, EF'in service_role istemcisiyle TS'ten yazılır —
  // audit-actions.test.ts'in migration-tarayıcısı onu HİÇ göremez (media.
  // uploaded/driver.photo_updated İLE AYNI kör-nokta); katalog kuralı yine de
  // bağlayıcıdır (§7.2c).
  'document.generated',
  // Y4-2 — `save_guardian_meeting_note` / `delete_guardian_meeting_note` RPC'lerinin
  // ürettiği iki aksiyon (20261118100000_y4_gorusme_notlari.sql). entity_type
  // 'meeting_note', diff YALNIZ {child_id} — görüşme özeti (serbest metin) audit_log'a
  // YAZILMAZ (lider kararı F4; medication.given İLE AYNI veri-minimizasyonu ilkesi).
  'meeting_note.saved',
  'meeting_note.deleted',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
