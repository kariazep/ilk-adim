-- G03 Faz 2 Görev 9 — role CHECK'lerine 'accounting' (spec §3).
-- GERİ ALMA:
--   alter table organization_members drop constraint organization_members_role_check;
--   alter table organization_members add constraint organization_members_role_check
--     check (role in ('owner','admin','teacher','parent')) not valid;
--   alter table organization_members validate constraint organization_members_role_check;
--   (invitations_role_check için aynı kalıp)
alter table organization_members drop constraint organization_members_role_check;
alter table organization_members
  add constraint organization_members_role_check
  check (role in ('owner','admin','teacher','parent','accounting'))
  not valid;
alter table organization_members validate constraint organization_members_role_check;

alter table invitations drop constraint invitations_role_check;
alter table invitations
  add constraint invitations_role_check
  check (role in ('owner','admin','teacher','parent','accounting'))
  not valid;
alter table invitations validate constraint invitations_role_check;
