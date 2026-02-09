'use client'

import { createClient } from '@/utils/supabase/client'
import { ContestCard } from '@/components/ui/ContestCard'
import { Wallet, Trophy, Loader2, LogOut } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useWallet } from '@/components/WalletProvider'

export default function EarnPage() {
    const supabase = createClient()
    const router = useRouter()
    const { wallet, loading } = useWallet()
    const [contests, setContests] = useState<any[]>([])
    const [activeTab, setActiveTab] = useState<'live' | 'past'>('live')

    useEffect(() => {
        fetchContests()

        // Realtime subscription for contest status changes
        const channel = supabase
            .channel('public:contests')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'contests' }, () => {
                fetchContests()
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [])

    const fetchContests = async () => {
        // Fetch all non-deleted contests
        const { data } = await supabase
            .from('contests')
            .select('*')
            .order('created_at', { ascending: false })

        setContests(data || [])
    }

    return (
        <div className="p-4 space-y-6 pb-24">
            {/* Logout Top Row */}
            <div className="flex justify-end">
                <button
                    onClick={async () => {
                        await supabase.auth.signOut()
                        router.push('/login')
                    }}
                    className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-red-400 transition-all bg-white/5 hover:bg-red-500/10 px-3 py-1.5 rounded-full border border-white/5"
                >
                    <LogOut className="w-3 h-3" />
                    Logout
                </button>
            </div>

            {/* Header / Wallet Summary */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-white">Hello, Champion!</h1>
                    <p className="text-xs text-muted-foreground">Ready to win today?</p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 flex items-center gap-3 backdrop-blur-md">
                    <div className="text-right">
                        <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Balance</div>
                        <div className="font-bold text-primary">₹{wallet?.deposit_balance || 0}</div>
                    </div>
                    <div className="w-px h-6 bg-white/10" />
                    <div className="text-right">
                        <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Winnings</div>
                        <div className="font-bold text-green-400">₹{wallet?.winning_balance || 0}</div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex bg-white/5 p-1 rounded-xl mb-4">
                <button
                    onClick={() => setActiveTab('live')}
                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'live' ? 'bg-primary text-white shadow-lg' : 'text-muted-foreground hover:text-white'
                        }`}
                >
                    Live Contests
                </button>
                <button
                    onClick={() => setActiveTab('past')}
                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'past' ? 'bg-primary text-white shadow-lg' : 'text-muted-foreground hover:text-white'
                        }`}
                >
                    Past Winners
                </button>
            </div>

            {/* Contests List */}
            <div className="space-y-4">
                <h2 className="text-lg font-bold flex items-center gap-2">
                    <Trophy className={`w-5 h-5 ${activeTab === 'live' ? 'text-yellow-500' : 'text-gray-400'}`} />
                    {activeTab === 'live' ? 'Active Tournaments' : 'Completed History'}
                </h2>

                {activeTab === 'live' ? (
                    contests.filter(c => ['open', 'full'].includes(c.status)).length > 0 ? (
                        <div className="grid gap-4">
                            {contests.filter(c => ['open', 'full'].includes(c.status)).map((contest) => (
                                <ContestCard key={contest.id} contest={contest} />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-10 text-muted-foreground bg-white/5 rounded-xl border border-white/5 border-dashed">
                            No active contests at the moment.
                        </div>
                    )
                ) : (
                    contests.filter(c => c.status === 'completed').length > 0 ? (
                        <div className="grid gap-4">
                            {contests.filter(c => c.status === 'completed').map((contest) => (
                                <ContestCard key={contest.id} contest={contest} />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-10 text-muted-foreground bg-white/5 rounded-xl border border-white/5 border-dashed">
                            No past contests yet.
                        </div>
                    )
                )}
            </div>
        </div>
    )
}
