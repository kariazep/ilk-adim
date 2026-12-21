// teknik-mimari.md §5.1 — okul içi roller (organization_members.role değerleri)
// accounting = Muhasebe, G03 spec §3
export const ROLES = ['owner', 'admin', 'teacher', 'parent', 'accounting'] as const;
export type Role = (typeof ROLES)[number];
