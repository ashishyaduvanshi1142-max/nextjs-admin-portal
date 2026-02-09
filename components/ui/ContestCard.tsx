
'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'
import { Loader2, Users, Trophy, PlayCircle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// Simple Toast fallback 
const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    // Use sonner
    if (type === 'error') toast.error(msg)
    else toast.success(msg)
}

interface Contest {
    id: string
    title: string
    entry_fee: number
    max_users: number
    status: string
    created_at: string
    prize_breakdown?: Record<string, number>
}

export function ContestCard({ contest }: { contest: Contest }) {
    const [userId, setUserId] = useState<string | null>(null)
    const [joinedCount, setJoinedCount] = useState(0)
    const [loading, setLoading] = useState(false)
    const [showPrizes, setShowPrizes] = useState(false)
    const [showWinners, setShowWinners] = useState(false)
    const [winners, setWinners] = useState<any[]>([])
    const [loadingWinners, setLoadingWinners] = useState(false)
    const [userEntry, setUserEntry] = useState<any>(null)
    const [hasJoined, setHasJoined] = useState(false)
    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        if (showWinners) {
            setLoadingWinners(true)
            const fetchWinners = async () => {
                const { data } = await supabase
                    .from('contest_entries')
                    .select('*, profiles(full_name)')
                    .eq('contest_id', contest.id)
                    .gt('rank', 0)
                    .order('rank', { ascending: true })
                    .limit(50)

                setWinners(data || [])
                setLoadingWinners(false)
            }
            fetchWinners()
        }
    }, [showWinners, contest.id])

    useEffect(() => {
        const getUser = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (user) setUserId(user.id)
        }
        getUser()
    }, [])

    useEffect(() => {
        if (!userId) return
        // Fetch initial count
        const fetchCount = async () => {
            const { count } = await supabase
                .from('contest_entries')
                .select('*', { count: 'exact', head: true })
                .eq('contest_id', contest.id)
            setJoinedCount(count || 0)

            // Check if user joined and get score/completed status
            const { data } = await supabase
                .from('contest_entries')
                .select('id, score, completed_at')
                .eq('contest_id', contest.id)
                .eq('user_id', userId)
                .single()

            if (data) {
                setHasJoined(true)
                setUserEntry(data)
            }
        }

        fetchCount()

        // Realtime subscription
        const channel = supabase
            .channel(`contest:${contest.id}`)
            .on(
                'postgres_changes',
                {
                    event: '*', // Insert, Update, Delete
                    schema: 'public',
                    table: 'contest_entries',
                    filter: `contest_id=eq.${contest.id}`,
                },
                (payload) => {
                    if (payload.eventType === 'INSERT') {
                        setJoinedCount((prev) => prev + 1)
                    } else if (payload.eventType === 'DELETE') {
                        setJoinedCount((prev) => Math.max(0, prev - 1))
                    }
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [contest.id, userId, supabase])

    const handleJoin = async () => {
        if (loading) return
        setLoading(true)

        try {
            const { error } = await supabase.rpc('join_contest', {
                p_contest_id: contest.id
            })

            if (error) throw error

            setHasJoined(true)
            showToast('Joined successfully! Get ready!', 'success')
            // Redirect to game
            router.push(`/game/${contest.id}`)

        } catch (error: any) {
            showToast(error.message || 'Failed to join', 'error')
        } finally {
            setLoading(false)
        }
    }

    const handlePlay = () => {
        router.push(`/game/${contest.id}`)
    }

    const isFull = joinedCount >= contest.max_users && !hasJoined
    const hascompleted = userEntry?.completed_at

    return (
        <div className="glass-card rounded-xl p-4 relative overflow-hidden group">
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h3 className="font-bold text-lg text-white">{contest.title}</h3>
                    <div className="flex items-center space-x-2 text-xs text-muted-foreground mt-1">
                        <span className="px-2 py-0.5 rounded-full bg-white/10 flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {joinedCount} / {contest.max_users} Joined
                        </span>
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-sm text-muted-foreground">Entry Entry</div>
                    <div className="text-xl font-bold gradient-text">₹{contest.entry_fee}</div>
                </div>
            </div>

            {/* Progress Bar (Hide if completed?) */}
            {contest.status !== 'completed' && (
                <div className="w-full bg-white/5 h-1.5 rounded-full mb-4 overflow-hidden">
                    <div
                        className="h-full bg-primary transition-all duration-500 ease-out"
                        style={{ width: `${(joinedCount / contest.max_users) * 100}%` }}
                    />
                </div>
            )}

            <div className="flex gap-2">
                <button
                    onClick={() => setShowPrizes(true)}
                    className="bg-white/10 hover:bg-white/20 text-white font-bold p-2 px-3 rounded-lg transition-all"
                    title="View Prizes"
                >
                    <Trophy className="w-4 h-4 text-yellow-500" />
                </button>

                {contest.status === 'completed' ? (
                    <button
                        onClick={() => setShowWinners(true)}
                        className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-black font-bold py-2 rounded-lg flex items-center justify-center gap-2 transition-all active:scale-95 shadow-[0_0_15px_rgba(234,179,8,0.4)]"
                    >
                        <Trophy className="w-4 h-4" />
                        View Winners
                    </button>
                ) : hasJoined ? (
                    hascompleted ? (
                        <div className="flex-1 bg-white/10 text-white font-bold py-2 rounded-lg flex items-center justify-center gap-2">
                            <Trophy className="w-4 h-4 text-yellow-500" />
                            Score: {userEntry.score}
                        </div>
                    ) : (
                        <button
                            onClick={handlePlay}
                            className="flex-1 bg-green-500 hover:bg-green-600 text-white font-bold py-2 rounded-lg flex items-center justify-center gap-2 transition-all active:scale-95"
                        >
                            <PlayCircle className="w-4 h-4" />
                            Play Now
                        </button>
                    )
                ) : (
                    <button
                        onClick={handleJoin}
                        disabled={isFull || loading}
                        className={`flex-1 font-bold py-2 rounded-lg flex items-center justify-center gap-2 transition-all active:scale-95 text-white
                    ${isFull
                                ? 'bg-gray-600 cursor-not-allowed opacity-50'
                                : 'bg-primary hover:bg-primary/90 shadow-[0_0_15px_rgba(124,58,237,0.4)]'
                            }`}
                    >
                        {loading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isFull ? (
                            'Full'
                        ) : (
                            <>Join Contest</>
                        )}
                    </button>
                )}
            </div>

            {/* Prize Breakdown Modal */}
            {showPrizes && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-[#1a1b26] border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Trophy className="w-5 h-5 text-yellow-500" />
                                Prize Distribution
                            </h3>
                            <button onClick={() => setShowPrizes(false)} className="text-muted-foreground hover:text-white">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                            {contest.prize_breakdown && Object.keys(contest.prize_breakdown).length > 0 ? (
                                Object.entries(contest.prize_breakdown)
                                    .sort(([a], [b]) => Number(a) - Number(b))
                                    .map(([rank, prize]: [string, any]) => (
                                        <div key={rank} className="flex justify-between items-center p-2 bg-white/5 rounded-lg border border-white/5">
                                            <div className="flex items-center gap-2">
                                                <span className={cn(
                                                    "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                                                    rank === '1' ? "bg-yellow-500 text-black" :
                                                        rank === '2' ? "bg-gray-400 text-black" :
                                                            rank === '3' ? "bg-orange-700 text-white" :
                                                                "bg-white/10 text-white"
                                                )}>
                                                    #{rank}
                                                </span>
                                                <span className="text-sm text-gray-300">Rank {rank}</span>
                                            </div>
                                            <div className="font-bold text-green-400">₹{prize}</div>
                                        </div>
                                    ))
                            ) : (
                                <div className="text-center text-muted-foreground py-4 text-sm">
                                    No specific prizes listed.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {/* Winners Modal */}
            {showWinners && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-[#1a1b26] border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Trophy className="w-5 h-5 text-yellow-500" />
                                Winners Board
                            </h3>
                            <button onClick={() => setShowWinners(false)} className="text-muted-foreground hover:text-white">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                            {loadingWinners ? (
                                <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-white" /></div>
                            ) : winners.length > 0 ? (
                                winners.map((winner: any) => (
                                    <div key={winner.id} className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/5">
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shadow-lg",
                                                winner.rank === 1 ? "bg-yellow-500 text-black shadow-yellow-500/20" :
                                                    winner.rank === 2 ? "bg-gray-300 text-black" :
                                                        winner.rank === 3 ? "bg-orange-700 text-white" :
                                                            "bg-white/10 text-white"
                                            )}>
                                                #{winner.rank}
                                            </div>
                                            <div>
                                                {/* Use a placeholder name or fetch? Assuming we fetch or use placeholders if unknown */}
                                                {/* Since we don't have name in contest_entries publicly joined without profile, we might need to rely on what logic provided.
                                                 Admin manual entry updated it. The backend updated entries.
                                                 Does contest_entries have name? No.
                                                 We need to join profiles.
                                                */}
                                                <div className="font-bold text-white text-sm">
                                                    {winner.profiles?.full_name || 'Champion User'}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground">Score: {winner.score}</div>
                                            </div>
                                        </div>
                                        <div className="font-black text-green-400">₹{winner.prize_amount}</div>
                                    </div>
                                ))
                            ) : (
                                <div className="text-center text-muted-foreground py-4 text-sm">
                                    Winners list is being updated.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
