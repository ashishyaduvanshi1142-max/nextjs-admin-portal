
'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Ban, CheckCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function UsersPage() {
    const [users, setUsers] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        fetchUsers()

        // Realtime Subscription for instant updates
        const channel = supabase
            .channel('admin-users-list')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
                fetchUsers()
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets' }, () => {
                fetchUsers()
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [])

    const fetchUsers = async () => {
        const { data } = await supabase
            .from('profiles')
            .select('*, wallets(*)')
            .order('created_at', { ascending: false })

        setUsers(data || [])
        setLoading(false)
    }

    const toggleBlock = async (userId: string, currentStatus: boolean) => {
        if (!confirm(`Are you sure you want to ${currentStatus ? 'Unblock' : 'Block'} this user?`)) return

        try {
            const { error } = await supabase
                .from('profiles')
                .update({ is_banned: !currentStatus })
                .eq('id', userId)

            if (error) throw error

        } catch (e: any) {
            alert(e.message)
        }
    }

    return (
        <div className="space-y-8">
            <h1 className="text-3xl font-black text-white">Users Directory</h1>

            <div className="glass-card rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm text-muted-foreground">
                    <thead className="bg-white/5 uppercase tracking-wider font-bold text-xs">
                        <tr>
                            <th className="p-4">User</th>
                            <th className="p-4">UID</th>
                            <th className="p-4">Deposit</th>
                            <th className="p-4">Winning</th>
                            <th className="p-4">Status</th>
                            <th className="p-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {users.map(u => (
                            <tr key={u.id} className={cn("transition-colors", u.is_banned ? "bg-red-500/10 hover:bg-red-500/20" : "hover:bg-white/5")}>
                                <td className="p-4">
                                    <div className="font-bold text-white">{u.full_name}</div>
                                    <div className="text-xs">{u.email}</div>
                                </td>
                                <td
                                    className="p-4 text-xs font-mono cursor-pointer hover:text-primary transition-colors"
                                    onClick={() => {
                                        navigator.clipboard.writeText(u.id)
                                        alert('UID Copied!')
                                    }}
                                    title="Click to copy"
                                >
                                    {u.id}
                                </td>
                                <td className="p-4 text-white">₹{u.wallets?.deposit_balance || 0}</td>
                                <td className="p-4 text-green-400">₹{u.wallets?.winning_balance || 0}</td>
                                <td className="p-4">
                                    {u.is_banned ? (
                                        <span className="text-xs bg-red-500/20 text-red-500 px-2 py-1 rounded-full font-bold">Banned</span>
                                    ) : (
                                        <span className="text-xs bg-green-500/20 text-green-500 px-2 py-1 rounded-full font-bold">Active</span>
                                    )}
                                </td>
                                <td className="p-4 text-right flex justify-end gap-2">
                                    <button
                                        onClick={() => toggleBlock(u.id, u.is_banned || false)}
                                        className={cn(
                                            "p-2 rounded-lg transition-all",
                                            u.is_banned
                                                ? "bg-green-500/20 text-green-400 hover:bg-green-500 hover:text-white"
                                                : "bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white"
                                        )}
                                        title={u.is_banned ? "Unblock User" : "Block User"}
                                    >
                                        {u.is_banned ? <CheckCircle className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
