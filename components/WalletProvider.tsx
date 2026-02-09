
'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'

interface WalletContextType {
    wallet: any | null
    loading: boolean
    refresh: () => Promise<void>
}

const WalletContext = createContext<WalletContextType>({
    wallet: null,
    loading: true,
    refresh: async () => { },
})

export function useWallet() {
    return useContext(WalletContext)
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
    const [wallet, setWallet] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        fetchWallet()

        const channel = supabase
            .channel('global-wallet-changes')
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'wallets',
                },
                (payload) => {
                    // Refresh if the updated wallet is ours
                    // Since strict RLS is on, we only get our own updates anyway.
                    fetchWallet()
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [])

    const fetchWallet = async () => {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const { data } = await supabase
            .from('wallets')
            .select('*')
            .eq('user_id', user.id)
            .single()

        setWallet(data)
        setLoading(false)
    }

    return (
        <WalletContext.Provider value={{ wallet, loading, refresh: fetchWallet }}>
            {children}
        </WalletContext.Provider>
    )
}
