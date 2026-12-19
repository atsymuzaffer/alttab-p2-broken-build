import { isAdmin } from '@/lib/auth'
import AdminLogin from '@/components/admin_login'
import AdminPanel from '@/components/admin_panel'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  return (await isAdmin()) ? <AdminPanel /> : <AdminLogin />
}
