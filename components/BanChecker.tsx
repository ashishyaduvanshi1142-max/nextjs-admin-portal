
'use client'

import { useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter, usePathname } from 'next/navigation'

export function BanChecker() {
    const supabase = createClient()
    const router = useRouter()
    const pathname = usePathname()

    useEffect(() => {
        // Initial check
        checkBan()

        // Realtime subscription
        const channel = supabase
            .channel('ban_check')
            .on('postgres_changes',
                { event: 'UPDATE', schema: 'public', table: 'profiles' },
                (payload) => {
                    if (payload.new.is_banned) {
                        // Check if it's the current user (if payload has user ID, or just re-check)
                        // Payload contains the new row. We can check ID against auth.
                        checkBan()
                    }
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [pathname])

    const checkBan = async () => {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const { data } = await supabase
            .from('profiles')
            .select('is_banned')
            .eq('id', user.id)
            .single()

        if (data?.is_banned) {
            router.push('/banned')
        }
    }

    return null
}
