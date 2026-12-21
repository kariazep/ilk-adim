// PDF programlarının deneme verisi (Y7-2 kartı A3): supabase/seed.sql'in ARDINA eklenen SQL metni. 300 başvurulu ve
// 300 sonuçlu `drawn` kura, tohumdaki bir çocuk için beş devamsızlık günü ve `resmi_yazi` kanallı bekleyen uyarı.
// Metin yalnız bu dosyadaki sabitlerden kurulur. Çocuk ve kural kimliği tohumda sabit değildir; alt sorguyla bulunur.
export const FIKSTUR = {
  okul: '90000000-9999-0000-0000-000000000000',
  kura: '90000000-9999-0000-0000-000000000f01',
  kuraSonucSayisi: 300,
} as const;

// Denemede uydurulan adlar; günlükte geçmediklerini test denetler. Adlarda ve başlıkta ğ ş ı İ ö ü ç yedisi de geçer.
export const FIKSTUR_ADLARI = ['Çağrı', 'Gülşen', 'İpek', 'Gökçe', 'Işıl', 'Nağme', 'Ümit'] as const;
export const FIKSTUR_SOYADLARI = ['Öztürkoğlu', 'Şahinbaş', 'Çınarlı', 'Yıldızhan', 'Doğançay', 'İncesu'] as const;
export const FIKSTUR_VELISI = 'Müşerref Işıkçı';

const SAHIP = '90000000-0000-0000-0000-000000000001';
const DONEM = '2026-2027';
const YERLESEN = 200; // ilk 200 sıra `placed`, kalanı `reserve`

const dizi = (degerler: readonly string[]): string => `(array[${degerler.map((d) => `'${d}'`).join(', ')}])`;
const BASVURU_KIMLIGI = `('90000000-9999-0000-0001-' || lpad(n::text, 12, '0'))::uuid`;

export function pdfFiksturSql(): string {
  return `
insert into lotteries (id, organization_id, period, title, quota, status, created_by) values
  ('${FIKSTUR.kura}', '${FIKSTUR.okul}', '${DONEM}', 'Güneş grubu yeni dönem öğrenci kurası için İlk Çekim',
   ${YERLESEN}, 'drawn', '${SAHIP}');

insert into applications (id, organization_id, period, child_first_name, child_last_name, birth_date, guardian_name, guardian_phone)
select ${BASVURU_KIMLIGI}, '${FIKSTUR.okul}', '${DONEM}',
       ${dizi(FIKSTUR_ADLARI)}[1 + n % ${FIKSTUR_ADLARI.length}],
       ${dizi(FIKSTUR_SOYADLARI)}[1 + n % ${FIKSTUR_SOYADLARI.length}],
       date '2022-01-01' + n, '${FIKSTUR_VELISI}', '0555 000 00 00'
from generate_series(1, ${FIKSTUR.kuraSonucSayisi}) as n;

insert into lottery_results (organization_id, lottery_id, application_id, outcome, rank, age_group_key, candidate_no, placement_kind)
select '${FIKSTUR.okul}', '${FIKSTUR.kura}', ${BASVURU_KIMLIGI},
       case when n <= ${YERLESEN} then 'placed' else 'reserve' end, n, 'v1', n, 'kura'
from generate_series(1, ${FIKSTUR.kuraSonucSayisi}) as n;

insert into attendance (organization_id, child_id, class_id, date, status, recorded_by)
select c.organization_id, c.id, c.class_id, date '2026-10-05' + g, 'absent', '${SAHIP}'
from children c cross join generate_series(0, 4) as g
where c.organization_id = '${FIKSTUR.okul}' and c.first_name = 'Can';

insert into attendance_alerts (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, kanal, durum)
select c.organization_id, c.id, r.id, '${DONEM}', date '2026-10-09', 5, 'resmi_yazi', 'bekliyor'
from children c
join attendance_alert_rules r on r.organization_id = c.organization_id and r.bildirim_tipi = 'resmi_yazi'
where c.organization_id = '${FIKSTUR.okul}' and c.first_name = 'Can';
`;
}
