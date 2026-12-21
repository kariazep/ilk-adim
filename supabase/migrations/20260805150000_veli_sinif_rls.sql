-- Aşama 16 Dalga 2 (iletişim) Ek Görev 14b — veli sınıf görünürlüğü:
-- `classes_select`'e (20260729200000_staff_classes.sql satır 11-19 —
-- "owner/admin org-geneli, teacher yalnız current_teacher_class_ids(),
-- parent HİÇBİRİ" — Aşama 7 MVP kararı) DAR bir guardian-SELECT politikası
-- eklenir. Mevcut politikaya DOKUNULMAZ (drop/replace YOK) — Postgres'te
-- aynı komut için birden çok permissive policy OR'lanır, bu yüzden ayrı bir
-- policy eklemek yeterli.
--
-- KAYNAK BULGU (Görev 14 E2E'si canlı yakaladı — bkz. mesajlar-karti.tsx
-- başlık yorumu + pgTAP 08_staff_classes.sql:49 "parent P hiçbir sınıf
-- göremez (MVP)"): guardian çağıranı `classes` tablosunu HİÇ göremediğinden,
-- `fetchVeliCocuklari`'nin embed ettiği `children.classes(name)` veli için
-- HER ZAMAN null döner — sınıf/öğretmen gerçekten atanmış olsa BİLE. Görev 14
-- mesajlaşmayı `cocuk.classId` kapısına alarak kurtardı (RPC-hizalı,
-- BURADA DEĞİŞMEZ); ama D1'in `kunye-karti.tsx`'i hâlâ yanlışlıkla
-- "Kura Bekliyor" gösteriyordu — oysa D1 spec'i (kullanıcı onaylı) "sınıf
-- atanmışsa şube+öğretmen yeşil kutu" istiyordu. Yani Aşama-7 MVP kararı D1
-- spec'iyle fiilen aşılmıştı; bu migration DB tarafını yeni gerçeğe hizalar
-- (`kunye-karti.tsx` KENDİSİ değişmeden düzelir — className artık çözülür).
--
-- Politika DAR tutulur: veli yalnız KENDİ çocuğunun/çocuklarının şubesini
-- görür — `media_items_guardian_select` (20260805120000_medya_sema.sql
-- satır 59-63) İLE AYNI alt-sorgu kalıbı (`children` üzerinden
-- `current_guardian_child_ids()` ile korelasyon). Ayrıca bir
-- `organization_id in (select current_org_ids())` koşuluna GEREK YOK —
-- `current_guardian_child_ids()` zaten yalnız çağıranın KENDİ velisi olduğu
-- çocukları döndürür, bu çocuklar da kendi org'larına ait `class_id`'ye
-- işaret eder; başka bir org'un sınıfına erişim yapısal olarak imkânsızdır
-- (cross-org izolasyon pgTAP'te AYRICA kanıtlanır, bkz. 08_staff_classes.sql).
-- `class_teachers`/`profiles` zaten veliye açık (Görev 14 e2e'de teacherNames
-- doluydu) — o politikalara DOKUNULMAZ.
create policy "classes_guardian_select" on classes
  for select using (
    id in (
      select class_id from children
      where id in (select public.current_guardian_child_ids())
        and class_id is not null
    )
  );
