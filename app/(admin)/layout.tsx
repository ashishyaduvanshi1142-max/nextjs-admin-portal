
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { LayoutDashboard, PlusCircle, Users, Wallet, Trophy } from 'lucide-react'

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) redirect('/login')

    // Check role - check both role and is_admin for safety
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_admin')
        .eq('id', user.id)
        .single()

    const isAdmin = profile?.role === 'admin' || profile?.is_admin === true;

    if (!isAdmin) {
        console.log('Access denied for user:', user.email, 'Profile:', profile)
        redirect('/')
    }

    const links = [
        { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
        { href: '/admin/view-contest', label: 'View Contests', icon: Trophy },
        { href: '/admin/contests/create', label: 'Create Contest', icon: PlusCircle },
        { href: '/admin/users', label: 'Users', icon: Users },
        { href: '/admin/withdrawals', label: 'Withdrawals', icon: Wallet },
    ]

    return (
        <div className="flex min-h-screen bg-background">
            {/* Sidebar */}
            <aside className="w-64 border-r border-white/10 p-6 flex flex-col hidden md:flex">
                <div className="text-2xl font-black gradient-text mb-8">CF ADMIN</div>
                <nav className="space-y-2 flex-1">
                    {links.map(link => {
                        const Icon = link.icon
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className="flex items-center gap-3 px-4 py-3 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-all"
                            >
                                <Icon className="w-5 h-5" />
                                <span className="font-medium">{link.label}</span>
                            </Link>
                        )
                    })}
                </nav>
                <div className="text-xs text-muted-foreground">Admin Panel v1.0</div>
            </aside>

            {/* Mobile Header (TODO) */}

            <main className="flex-1 p-8 overflow-y-auto">
                {children}
            </main>
        </div>
    )
}
