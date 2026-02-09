'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Loader2, Trash2, Award, Save } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function AdminDashboard() {
    const [contests, setContests] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedContest, setSelectedContest] = useState<any | null>(null)
    const [publishing, setPublishing] = useState(false)
    const [activeTab, setActiveTab] = useState<'live' | 'history'>('live')

    // Manual Winners Input State
    // Array of 10 winners
    const [winners, setWinners] = useState(Array(10).fill({
        uid: '',
        name: '',
        score: '',
        prize: ''
    }))

    const supabase = createClient()

    useEffect(() => {
        fetchContests()
    }, [])

    const fetchContests = async () => {
        const { data } = await supabase
            .from('contests')
            .select('*')
            .order('created_at', { ascending: false })
        setContests(data || [])
        setLoading(false)
    }

    const filteredContests = contests.filter(c => {
        if (activeTab === 'live') return ['open', 'full'].includes(c.status)
        return c.status === 'completed'
    })

    const handleSelectContest = async (contest: any) => {
        setSelectedContest(contest)
        // Set default empty winners
        const emptyWinners = Array(10).fill({ uid: '', name: '', score: '', prize: '' })
        setWinners(emptyWinners)

        // Try to load existing ranked entries
        const { data } = await supabase
            .from('contest_entries')
            .select('*, profiles(full_name)')
            .eq('contest_id', contest.id)
            .gt('rank', 0)
            .order('rank', { ascending: true })
            .limit(10)

        if (data && data.length > 0) {
            const loadedWinners = [...emptyWinners]
            data.forEach((entry, idx) => {
                if (idx < 10) {
                    loadedWinners[idx] = {
                        uid: entry.user_id,
                        name: entry.profiles?.full_name || '',
                        score: entry.score?.toString() || '',
                        prize: entry.prize_amount?.toString() || ''
                    }
                }
            })
            setWinners(loadedWinners)
        }
    }

    const handleWinnerChange = (index: number, field: string, value: string) => {
        const newWinners = [...winners]
        newWinners[index] = { ...newWinners[index], [field]: value }
        setWinners(newWinners)
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure? This cannot be undone.')) return
        await supabase.from('contests').delete().eq('id', id)
        fetchContests()
        if (selectedContest?.id === id) setSelectedContest(null)
    }

    const publishResult = async () => {
        if (!selectedContest) return
        setPublishing(true)

        try {
            // Filter out empty rows (must have UID)
            const validWinners = winners.map((w, i) => ({
                uid: w.uid.trim(),
                score: parseInt(w.score) || 0,
                prize: parseFloat(w.prize) || 0,
                rank: i + 1
            })).filter(w => w.uid) // Only need UID to update/insert

            if (validWinners.length === 0) {
                alert('Please enter at least one user UID.')
                setPublishing(false)
                return
            }

            console.log('Publishing results:', validWinners)

            const { error } = await supabase.rpc('declare_contest_results', {
                p_contest_id: selectedContest.id,
                p_results: validWinners
            })

            if (error) throw error

            alert('Results Published & Winnings Credited!')
            fetchContests()
            // Don't deselect, just refresh
            handleSelectContest(selectedContest)

        } catch (e: any) {
            alert('Error: ' + e.message)
        } finally {
            setPublishing(false)
        }
    }

    return (
        <div className="space-y-8">
            <h1 className="text-3xl font-black text-white">Tournaments Manager</h1>

            <div className="grid lg:grid-cols-12 gap-8">
                {/* List */}
                <div className="lg:col-span-4 space-y-4">
                    {/* Admin Tabs */}
                    <div className="flex bg-white/5 p-1 rounded-xl">
                        <button
                            onClick={() => { setActiveTab('live'); setSelectedContest(null) }}
                            className={cn(
                                "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                                activeTab === 'live' ? "bg-primary text-white shadow" : "text-muted-foreground hover:text-white"
                            )}
                        >
                            Active
                        </button>
                        <button
                            onClick={() => { setActiveTab('history'); setSelectedContest(null) }}
                            className={cn(
                                "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                                activeTab === 'history' ? "bg-primary text-white shadow" : "text-muted-foreground hover:text-white"
                            )}
                        >
                            History
                        </button>
                    </div>

                    <div className="space-y-2 max-h-[75vh] overflow-y-auto pr-2">
                        {filteredContests.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground text-sm border border-dashed border-white/10 rounded-xl">
                                No {activeTab} contests found.
                            </div>
                        ) : (
                            filteredContests.map(c => (
                                <div
                                    key={c.id}
                                    onClick={() => handleSelectContest(c)}
                                    className={cn(
                                        "p-4 rounded-xl border cursor-pointer hover:bg-white/5 transition-all text-left relative",
                                        selectedContest?.id === c.id ? "bg-white/10 border-primary" : "border-white/10 bg-black/20"
                                    )}
                                >
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <h3 className="font-bold text-white line-clamp-1">{c.title}</h3>
                                            <div className="text-xs text-muted-foreground capitalize flex gap-2">
                                                <span className={cn(
                                                    "px-1.5 py-0.5 rounded",
                                                    c.status === 'completed' ? "bg-green-500/20 text-green-400" :
                                                        c.status === 'open' ? "bg-blue-500/20 text-blue-400" : "bg-gray-500/20"
                                                )}>{c.status}</span>
                                                <span>Fee: ₹{c.entry_fee}</span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDelete(c.id) }}
                                            className="p-2 hover:bg-red-500/20 text-red-500 rounded-lg absolute top-2 right-2"
                                            title="Delete Contest"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Detail / Winners Form */}
                <div className="lg:col-span-8">
                    <div className="glass-card p-6 rounded-xl min-h-[500px]">
                        {selectedContest ? (
                            <div className="space-y-6">
                                <div className="flex justify-between items-center border-b border-white/10 pb-4">
                                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                        <Award className="w-5 h-5 text-yellow-500" />
                                        Declare Results: {selectedContest.title}
                                    </h2>
                                    <div className="text-xs text-muted-foreground font-mono">{selectedContest.id}</div>
                                </div>

                                <div className="bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg text-xs text-yellow-200">
                                    Enter <b>User ID (UID)</b> carefully. Winning Amount will be credited to this UID instantly upon update.
                                </div>

                                <div className="space-y-2">
                                    <div className="grid grid-cols-12 gap-2 text-xs text-muted-foreground font-bold px-2 uppercase tracking-wide">
                                        <div className="col-span-1 text-center">Rank</div>
                                        <div className="col-span-4">User ID (UID)</div>
                                        <div className="col-span-3">Name (Optional/Ref)</div>
                                        <div className="col-span-2 text-center">Score</div>
                                        <div className="col-span-2 text-right">Prize (₹)</div>
                                    </div>

                                    <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
                                        {winners.map((winner, idx) => (
                                            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                                                <div className="col-span-1 flex justify-center">
                                                    <div className={cn(
                                                        "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                                                        idx === 0 ? "bg-yellow-500 text-black shadow-lg shadow-yellow-500/50" :
                                                            idx === 1 ? "bg-gray-400 text-black" :
                                                                idx === 2 ? "bg-orange-700 text-white" :
                                                                    "bg-white/10 text-white"
                                                    )}>
                                                        {idx + 1}
                                                    </div>
                                                </div>
                                                <div className="col-span-4">
                                                    <input
                                                        value={winner.uid}
                                                        onChange={(e) => handleWinnerChange(idx, 'uid', e.target.value)}
                                                        className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white font-mono placeholder:text-white/20 focus:border-primary/50 focus:outline-none"
                                                        placeholder="User UUID..."
                                                    />
                                                </div>
                                                <div className="col-span-3">
                                                    <input
                                                        value={winner.name}
                                                        onChange={(e) => handleWinnerChange(idx, 'name', e.target.value)}
                                                        className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-white placeholder:text-white/20 focus:border-primary/50 focus:outline-none"
                                                        placeholder="Display Name"
                                                    />
                                                </div>
                                                <div className="col-span-2">
                                                    <input
                                                        type="number"
                                                        value={winner.score}
                                                        onChange={(e) => handleWinnerChange(idx, 'score', e.target.value)}
                                                        className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-center text-white placeholder:text-white/20 focus:border-primary/50 focus:outline-none"
                                                        placeholder="0"
                                                    />
                                                </div>
                                                <div className="col-span-2">
                                                    <input
                                                        type="number"
                                                        value={winner.prize}
                                                        onChange={(e) => handleWinnerChange(idx, 'prize', e.target.value)}
                                                        className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 text-xs text-right text-green-400 font-bold placeholder:text-white/20 focus:border-green-500/50 focus:outline-none"
                                                        placeholder="₹0"
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-white/10">
                                    <button
                                        onClick={publishResult}
                                        disabled={publishing}
                                        className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-3 rounded-lg transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:shadow-[0_0_30px_rgba(34,197,94,0.5)]"
                                    >
                                        {publishing ? (
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                        ) : (
                                            <>
                                                <Save className="w-5 h-5" />
                                                Publish Results & Distribute Winnings
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-4 opacity-50">
                                <Award className="w-16 h-16" />
                                <p>Select a tournament from the left to manage results</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
