
'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Loader2, Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function WithdrawalsPage() {
    const [requests, setRequests] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending')
    const supabase = createClient()

    useEffect(() => {
        fetchRequests()
    }, [activeTab])

    const fetchRequests = async () => {
        setLoading(true)
        let query = supabase
            .from('transactions')
            .select('*, profiles(full_name, email)')
            .eq('type', 'withdraw')
            .order('created_at', { ascending: false })

        if (activeTab === 'pending') {
            query = query.eq('status', 'pending')
        } else {
            query = query.neq('status', 'pending')
        }

        const { data } = await query

        setRequests(data || [])
        setLoading(false)
    }

    const handleAction = async (id: string, action: 'completed' | 'rejected') => {
        // If rejected, we need to refund the balance.
        // My schema deducted balance immediately on 'request'.
        // So 'rejected' -> add balance back.
        // 'completed' -> do nothing (balance already deducted).

        try {
            if (action === 'rejected') {
                // Need RPC or simple update?
                // Need to know user_id and amount from the transaction row.
                // I'll do it client side for speed, but use RPC is safer.
                // Let's rely on stored procedure if possible, but for now strict RLS prevents updates.
                // I need an RPC for admin to reject withdrawal.

                await supabase.rpc('reject_withdrawal', { p_transaction_id: id })
            } else {
                // Just update status
                await supabase.from('transactions').update({ status: 'completed' }).eq('id', id)
            }

            fetchRequests()
        } catch (e: any) {
            alert(e.message)
        }
    }

    return (
        <div className="space-y-8">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-black text-white">Withdrawal Requests</h1>
                <div className="flex bg-white/5 p-1 rounded-xl">
                    <button
                        onClick={() => setActiveTab('pending')}
                        className={cn(
                            "px-4 py-2 text-xs font-bold rounded-lg transition-all",
                            activeTab === 'pending' ? "bg-primary text-white shadow" : "text-muted-foreground hover:text-white"
                        )}
                    >
                        Pending
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={cn(
                            "px-4 py-2 text-xs font-bold rounded-lg transition-all",
                            activeTab === 'history' ? "bg-primary text-white shadow" : "text-muted-foreground hover:text-white"
                        )}
                    >
                        Processed
                    </button>
                </div>
            </div>

            <div className="glass-card rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm text-muted-foreground">
                    <thead className="bg-white/5 uppercase tracking-wider font-bold text-xs">
                        <tr>
                            <th className="p-4">User</th>
                            <th className="p-4">Details</th>
                            <th className="p-4">Amount</th>
                            <th className="p-4">Time</th>
                            <th className="p-4">{activeTab === 'pending' ? 'Actions' : 'Status'}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {requests.map(req => (
                            <tr key={req.id} className="hover:bg-white/5 transition-colors">
                                <td className="p-4">
                                    <div className="font-bold text-white">{req.profiles?.full_name}</div>
                                    <div className="text-xs">{req.profiles?.email}</div>
                                </td>
                                <td className="p-4 text-xs font-mono">
                                    <div className="text-white">{req.metadata?.name || '-'}</div>
                                    <div className="text-muted-foreground">{req.metadata?.upiId || '-'}</div>
                                </td>
                                <td className="p-4 font-bold text-white">₹{req.amount}</td>
                                <td className="p-4">{new Date(req.created_at).toLocaleString()}</td>
                                <td className="p-4">
                                    {activeTab === 'pending' ? (
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => handleAction(req.id, 'completed')}
                                                className="p-2 bg-green-500/20 text-green-400 hover:bg-green-500 hover:text-white rounded-lg transition-all"
                                                title="Mark Paid"
                                            >
                                                <Check className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleAction(req.id, 'rejected')}
                                                className="p-2 bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white rounded-lg transition-all"
                                                title="Reject & Refund"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ) : (
                                        <span className={cn(
                                            "text-xs px-2 py-1 rounded-full font-bold",
                                            req.status === 'completed' ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                                        )}>
                                            {req.status}
                                        </span>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {requests.length === 0 && (
                            <tr>
                                <td colSpan={4} className="p-8 text-center">No pending requests.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
