// Peran & izin tetap di kode (bukan tabel): perubahan hak akses = perubahan yang direview + dites.
// Matriks lengkap & alasannya: docs/spec.md §2a. Deny-by-default: izin yang tidak tertulis = ditolak.

export const ROLES = ['church_admin', 'secretary', 'treasurer', 'pastor'] as const
export type Role = (typeof ROLES)[number]

export const PERMISSIONS = [
  'member.read',
  'member.write',
  'member.export',
  'member.erase',
  'page.edit',
  'page.publish',
  'announcement.write',
  'komsel.manage',
  'service_request.manage',
  'schedule.manage',
  'week.publish',
  'guest.manage',
  'prayer.read',
  'giving.edit',
  'giving.approve',
  'finance.read',
  'finance.write',
  'finance.publish',
  'user.manage',
  'audit.read',
] as const
export type Permission = (typeof PERMISSIONS)[number]

export const ROLE_LABELS: Record<Role, string> = {
  church_admin: 'Admin Gereja',
  secretary: 'Sekretaris',
  treasurer: 'Bendahara',
  pastor: 'Gembala',
}

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  church_admin: PERMISSIONS,
  secretary: [
    'member.read',
    'member.write',
    'page.edit',
    'page.publish',
    'announcement.write',
    'komsel.manage',
    'service_request.manage',
    'schedule.manage',
    'week.publish',
    'guest.manage',
  ],
  treasurer: ['finance.read', 'finance.write', 'finance.publish', 'giving.edit'],
  pastor: [
    'member.read',
    'service_request.manage',
    'page.edit',
    'announcement.write',
    'komsel.manage',
    'guest.manage',
    'prayer.read',
  ],
}

/** `branchId: null` = berlaku untuk semua cabang; hanya Admin Gereja yang boleh begitu. */
export type Grant = { role: Role; branchId: string | null }
export type Subject = { grants: readonly Grant[] }

/**
 * Boleh atau tidak? `branchId` = cabang tempat sumber daya berada; `null` = milik seluruh gereja
 * (konten untuk semua cabang), yang hanya boleh diubah pemegang grant lintas cabang (Admin Gereja).
 */
export function can(subject: Subject, permission: Permission, branchId: string | null): boolean {
  return subject.grants.some((grant) => {
    const allowed = ROLE_PERMISSIONS[grant.role]
    if (!allowed?.includes(permission)) return false // peran tak dikenal → ditolak (fail-closed)
    if (grant.branchId === null) return true
    return branchId !== null && grant.branchId === branchId
  })
}
