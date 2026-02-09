'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Loader2, Trophy, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function ViewContestsPage() {
    const [contests, setContests] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedContest, setSelectedContest] = useState<any | null>(null)
    const [leaderboard, setLeaderboard] = useState<any[]>([])
    const [loadingLeaderboard, setLoadingLeaderboard] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')

    const supabase = createClient()

    useEffect(() => {
        fetchContests()

        // Realtime subscription for contest updates
        const channel = supabase
            .channel('view-contest-updates')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'contests' }, () => {
                fetchContests()
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [])

    const fetchContests = async () => {
        const { data } = await supabase
            .from('contests')
            .select('*')
            .order('created_at', { ascending: false })

        setContests(data || [])
        setLoading(false)
    }

    const fetchLeaderboard = async (contestId: string) => {
        setLoadingLeaderboard(true)
        const { data } = await supabase
            .from('contest_entries')
            .select('*, profiles(full_name, email)') // Fetch profile details
            .eq('contest_id', contestId)
            // Use scores as number
            .order('score', { ascending: false })
            .limit(10)

        // Ensure rank based on sort
        const rankedData = (data || []).map((entry, idx) => ({
            ...entry,
            displayRank: idx + 1
        }))

        setLeaderboard(rankedData)
        setLoadingLeaderboard(false)
    }

    const handleViewWinners = (contest: any) => {
        setSelectedContest(contest)
        fetchLeaderboard(contest.id)
    }

    const closeLeaderboard = () => {
        setSelectedContest(null)
        setLeaderboard([])
    }

    const filteredContests = contests.filter(c =>
        c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.id.toLowerCase().includes(searchTerm.toLowerCase())
    )

    return (
        <div className="space-y-6 h-full flex flex-col">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-black text-white flex items-center gap-3">
                    <Trophy className="w-8 h-8 text-yellow-500" />
                    Contest Leaderboards
                </h1>
                <div className="flex items-center gap-2">
                    <div className="relative">
                        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search contests..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="bg-white/5 border border-white/10 rounded-full pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-primary w-64"
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pb-10">
                {loading ? (
                    <div className="col-span-full flex justify-center py-20">
                        <Loader2 className="w-10 h-10 animate-spin text-primary" />
                    </div>
                ) : filteredContests.length > 0 ? (
                    filteredContests.map(contest => (
                        <div
                            key={contest.id}
                            className="glass-card p-5 rounded-2xl border border-white/5 hover:border-primary/50 transition-all group relative overflow-hidden flex flex-col justify-between h-[200px]"
                        >
                            <div className="absolute inset-0 bg-gradient-to-br from-transparent to-black/40 pointer-events-none" />

                            <div className="relative z-10 space-y-2">
                                <div>
                                    <h3 className="font-bold text-white text-lg line-clamp-1" title={contest.title}>{contest.title}</h3>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className={cn(
                                            "text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wider",
                                            contest.status === 'completed' ? "bg-green-500/20 text-green-400" :
                                                contest.status === 'open' ? "bg-blue-500/20 text-blue-400" :
                                                    "bg-white/10 text-muted-foreground"
                                        )}>
                                            {contest.status}
                                        </span>
                                        <span className="text-xs text-muted-foreground font-mono">ID: {contest.id.slice(0, 6)}...</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mt-4">
                                    <div className="bg-white/5 p-2 rounded-lg text-center">
                                        <div className="font-bold text-white text-sm">₹{contest.entry_fee}</div>
                                        <div className="text-[10px] uppercase">Entry</div>
                                    </div>
                                    <div className="bg-white/5 p-2 rounded-lg text-center">
                                        <div className="font-bold text-white text-sm">{contest.max_users}</div>
                                        <div className="text-[10px] uppercase">Max Users</div>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={() => handleViewWinners(contest)}
                                className="w-full mt-4 bg-yellow-500 hover:bg-yellow-600 text-black font-bold py-2 rounded-xl flex items-center justify-center gap-2 transition-all shadow-[0_0_15px_rgba(234,179,8,0.3)] hover:shadow-[0_0_20px_rgba(234,179,8,0.5)] active:scale-95 text-sm relative z-20"
                            >
                                <Trophy className="w-4 h-4" />
                                View Top 10 Winners
                            </button>
                        </div>
                    ))
                ) : (
                    <div className="col-span-full text-center py-20 text-muted-foreground">
                        No contests found matching "{searchTerm}".
                    </div>
                )}
            </div>

            {/* Leaderboard Modal */}
            {selectedContest && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-[#0f1016] border border-white/10 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl relative animate-in zoom-in-95 duration-200 overflow-hidden">

                        {/* Header */}
                        <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                            <div>
                                <h2 className="text-xl font-black text-white flex items-center gap-2">
                                    <Trophy className="w-6 h-6 text-yellow-500" />
                                    Top 10 Leaderboard
                                </h2>
                                <p className="text-sm text-muted-foreground mt-1">
                                    Contest: <span className="text-white font-bold">{selectedContest.title}</span>
                                </p>
                            </div>
                            <button
                                onClick={closeLeaderboard}
                                className="p-2 hover:bg-white/10 rounded-full transition-colors text-muted-foreground hover:text-white"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-0 scrollbar-hide">
                            <div className="sticky top-0 bg-[#0f1016] z-10 grid grid-cols-12 gap-4 px-6 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wider border-b border-white/5">
                                <div className="col-span-2 text-center">Rank</div>
                                <div className="col-span-5">Player</div>
                                <div className="col-span-2 text-center">Score</div>
                                <div className="col-span-3 text-right">User ID</div>
                            </div>

                            <div className="p-4 space-y-2">
                                {loadingLeaderboard ? (
                                    <div className="flex justify-center py-20">
                                        <Loader2 className="w-8 h-8 animate-spin text-primary" />
                                    </div>
                                ) : leaderboard.length > 0 ? (
                                    leaderboard.map((entry, index) => (
                                        <div
                                            key={entry.id}
                                            className={cn(
                                                "grid grid-cols-12 gap-4 items-center p-3 rounded-xl border transition-all",
                                                index === 0 ? "bg-yellow-500/10 border-yellow-500/30" :
                                                    index === 1 ? "bg-white/10 border-white/20" :
                                                        index === 2 ? "bg-orange-900/20 border-orange-700/30" :
                                                            "hover:bg-white/5 border-transparent hover:border-white/5"
                                            )}
                                        >
                                            {/* Rank */}
                                            <div className="col-span-2 flex justify-center">
                                                <div className={cn(
                                                    "w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shadow-lg",
                                                    index === 0 ? "bg-yellow-500 text-black shadow-yellow-500/20" :
                                                        index === 1 ? "bg-gray-300 text-black" :
                                                            index === 2 ? "bg-orange-700 text-white" :
                                                                "bg-white/10 text-muted-foreground"
                                                )}>
                                                    #{index + 1}
                                                </div>
                                            </div>

                                            {/* Player */}
                                            <div className="col-span-5 overflow-hidden">
                                                <div className="font-bold text-white text-sm truncate" title={entry.profiles?.full_name}>
                                                    {entry.profiles?.full_name || 'Anonymous User'}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground truncate font-mono">
                                                    {entry.profiles?.email}
                                                </div>
                                            </div>

                                            {/* Score */}
                                            <div className="col-span-2 text-center">
                                                <div className="font-black text-lg text-white">
                                                    {entry.score || 0}
                                                </div>
                                            </div>

                                            {/* UID */}
                                            <div className="col-span-3 text-right">
                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(entry.user_id)
                                                        alert('UID Copied!')
                                                    }}
                                                    className="text-[10px] font-mono text-muted-foreground hover:text-primary transition-colors truncate w-full text-right bg-black/20 px-2 py-1 rounded"
                                                    title={entry.user_id}
                                                >
                                                    {entry.user_id.slice(0, 8)}...
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-20 text-muted-foreground flex flex-col items-center gap-2">
                                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-2">
                                            <Trophy className="w-8 h-8 text-muted-foreground/50" />
                                        </div>
                                        <p>No participants have set a score yet.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
