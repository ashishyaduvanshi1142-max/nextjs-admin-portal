
import { BottomNav } from '@/components/ui/BottomNav'
import { BanChecker } from '@/components/BanChecker'
import { WalletProvider } from '@/components/WalletProvider'

import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export default async function AppLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (user) {
        const { data: profile } = await supabase
            .from('profiles')
            .select('is_banned')
            .eq('id', user.id)
            .single()

        if (profile?.is_banned) {
            redirect('/banned')
        }
    }

    return (
        <div className="min-h-screen bg-background pb-24">
            <main className="max-w-md mx-auto min-h-screen relative overflow-hidden">
                {/* Ambient Background */}
                <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10">
                    <div className="absolute top-[-10%] left-[-10%] w-[300px] h-[300px] bg-purple-900/20 rounded-full blur-[80px]" />
                    <div className="absolute bottom-[20%] right-[-10%] w-[250px] h-[250px] bg-blue-900/10 rounded-full blur-[80px]" />
                </div>

                <WalletProvider>
                    {children}
                    <BanChecker />
                </WalletProvider>
            </main>
            <BottomNav />
        </div>
    )
}
