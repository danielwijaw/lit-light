import { z } from 'zod'
import { ROLES } from './permissions'

/** Admin Gereja lintas cabang (tanpa cabang); peran lain wajib satu cabang — sama dengan CHECK di `user_roles`. */
export const grantFormSchema = z
  .object({
    userId: z.string().trim().min(1).max(100),
    role: z.enum(ROLES),
    branchId: z.uuid().nullable(),
  })
  .refine((g) => (g.role === 'church_admin') === (g.branchId === null), {
    message: 'Admin Gereja tanpa cabang; peran lain wajib memilih cabang',
  })

export function grantFromForm(fd: FormData) {
  const branch = String(fd.get('branchId') ?? '')
  return grantFormSchema.safeParse({
    userId: fd.get('userId'),
    role: fd.get('role'),
    branchId: branch === '' ? null : branch,
  })
}
