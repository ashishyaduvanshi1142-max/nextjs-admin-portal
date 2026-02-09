
'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'

export default function CreateContestPage() {
    const [loading, setLoading] = useState(false)
    const supabase = createClient()
    const router = useRouter()

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setLoading(true)
        const formData = new FormData(e.currentTarget)

        const title = formData.get('title')
        const entry_fee = formData.get('entry_fee')
        const max_users = formData.get('max_users')

        // Collect prizes
        const prize_breakdown: Record<string, number> = {}
        for (let i = 1; i <= 10; i++) {
            const val = formData.get(`prize_rank_${i}`)
            if (val && Number(val) > 0) {
                prize_breakdown[i.toString()] = Number(val)
            }
        }

        try {
            const { error } = await supabase.from('contests').insert({
                title,
                entry_fee: Number(entry_fee),
                max_users: Number(max_users),
                status: 'open',
                prize_breakdown
            })

            if (error) throw error

            alert('Contest Created!')
            router.push('/admin')
        } catch (e: any) {
            alert(e.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-2xl mx-auto space-y-8">
            <h1 className="text-3xl font-black text-white">Create Daily Tournament</h1>

            <form onSubmit={handleSubmit} className="space-y-6 glass-card p-8 rounded-xl">
                <div className="space-y-2">
                    <label className="text-sm font-medium text-white">Tournament Name</label>
                    <input
                        name="title"
                        required
                        className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white"
                        placeholder="e.g. Morning Blast ₹50"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-white">Entry Fee</label>
                        <input
                            name="entry_fee"
                            type="number"
                            required
                            className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white"
                            placeholder="10"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-white">Max Users</label>
                        <input
                            name="max_users"
                            type="number"
                            required
                            className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white"
                            placeholder="100"
                        />
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-sm font-medium text-white">Prize Distribution (₹)</label>
                    <div className="grid grid-cols-2 gap-3">
                        {[...Array(10)].map((_, i) => (
                            <div key={i} className="flex items-center gap-2">
                                <span className="text-xs text-muted-foreground w-12">Rank {i + 1}</span>
                                <input
                                    name={`prize_rank_${i + 1}`}
                                    type="number"
                                    className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-white text-sm"
                                    placeholder="0"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                <button
                    disabled={loading}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-lg transition-all"
                >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Create Tournament'}
                </button>
            </form>
        </div>
    )
}
