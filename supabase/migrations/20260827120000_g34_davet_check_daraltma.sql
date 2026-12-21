-- G34 (F12, kullanıcı kararı K-G34-3): invitations_role_check 5 rolden 4'e
-- daraltılır — owner HİÇBİR akışta davet edilmez (owner yalnız self-signup,
-- teknik-mimari §5.3; RPC beyaz listesi 20260808180000:52 zaten 3 staff rolü,
-- veli akışı 'parent' yazar). organization_members_role_check DEĞİŞMEZ.
-- GERİ ALMA:
--   alter table invitations drop constraint invitations_role_check;
--   alter table invitations add constraint invitations_role_check
--     check (role in ('owner','admin','teacher','parent','accounting')) not valid;
--   alter table invitations validate constraint invitations_role_check;
do $$
begin
  if exists (select 1 from invitations where role = 'owner') then
    raise exception 'g34_on_kosul: role=owner davet satiri var — elle incele';
  end if;
end $$;

alter table invitations drop constraint invitations_role_check;
alter table invitations
  add constraint invitations_role_check
  check (role in ('admin','teacher','parent','accounting'))
  not valid;
alter table invitations validate constraint invitations_role_check;
