
'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'
import { ArrowUp, ArrowDown, History, Loader2, IndianRupee, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function WalletPage() {
    const [wallet, setWallet] = useState<any>(null)
    const [transactions, setTransactions] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [amount, setAmount] = useState('')
    const [upiId, setUpiId] = useState('')
    const [withdrawalName, setWithdrawalName] = useState('')
    const [activeTab, setActiveTab] = useState<'deposit' | 'withdraw'>('deposit')
    const supabase = createClient()
    const router = useRouter()


    useEffect(() => {
        // Initial fetch
        fetchWallet()

        // Auto-confirm pending payments (for when user returns from payment gateway)
        const autoConfirmPending = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // Check for recent pending deposits (within last 5 minutes)
            const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()

            const { data: pendingTx } = await supabase
                .from('transactions')
                .select('id, metadata')
                .eq('user_id', user.id)
                .eq('type', 'deposit')
                .eq('status', 'pending')
                .gte('created_at', fiveMinutesAgo)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle()

            if (pendingTx) {
                // Auto-confirm this payment
                const { error } = await supabase.rpc('confirm_payment', {
                    p_transaction_id: pendingTx.id
                })

                if (!error) {
                    // Refresh wallet to show updated balance
                    setTimeout(() => fetchWallet(), 500)
                }
            }
        }

        // Run auto-confirm after a short delay
        const timer = setTimeout(autoConfirmPending, 1000)

        // Realtime Subscription
        const channel = supabase
            .channel('wallet-changes')
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'wallets',
                },
                (payload) => {
                    fetchWallet()
                }
            )
            .subscribe()

        return () => {
            clearTimeout(timer)
            supabase.removeChannel(channel)
        }
    }, [])

    const fetchWallet = async () => {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
            router.push('/login')
            return
        }

        const { data: walletData } = await supabase
            .from('wallets')
            .select('*')
            .eq('user_id', user.id)
            .single()

        setWallet(walletData)

        const { data: txData } = await supabase
            .from('transactions')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(20)

        setTransactions(txData || [])
        setLoading(false)
    }

    const handleTransaction = async () => {
        if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) return

        const val = Number(amount)
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        if (activeTab === 'deposit') {
            if (val < 10) {
                alert('Minimum deposit is ₹10')
                return
            }

            setLoading(true)
            try {
                const { data, error } = await supabase.functions.invoke('zapupi-init', {
                    body: {
                        amount: val,
                        mobile: user.phone || '9999999999',
                        userId: user.id
                    }
                })

                if (error) throw error

                // Zaprupee might return status as boolean or number or string
                if (data.status === true || data.status === 1 || data.status === 'true' || data.payment_url) {
                    // Redirect to payment gateway
                    window.location.href = data.payment_url
                } else {
                    // Show actual error from gateway if available
                    alert('Error: ' + (data.msg || data.error || JSON.stringify(data)))
                }
            } catch (e: any) {
                alert('Connection Error: ' + e.message)
            } finally {
                setLoading(false)
            }
        } else {
            if (val < 15) {
                alert('Minimum withdrawal is ₹15')
                return
            }
            // Withdraw
            const { error: withdrawError } = await supabase.rpc('request_withdrawal', {
                p_amount: val,
                p_metadata: { upiId, name: withdrawalName }
            })

            if (withdrawError) {
                alert(withdrawError.message)
                return
            }
            alert('Withdrawal Request Sent!')
            setAmount('')
            setUpiId('')
            setWithdrawalName('')
            fetchWallet()
        }
    }

    return (
        <div className="p-4 space-y-6 pb-24">
            <h1 className="text-2xl font-bold text-white mb-6">My Wallet</h1>

            {/* Balance Cards */}
            <div className="grid grid-cols-2 gap-4">
                <div className="glass-card p-4 rounded-xl flex flex-col justify-between h-32 relative overflow-hidden">
                    <div className="absolute top-[-20%] right-[-20%] w-20 h-20 bg-primary/20 rounded-full blur-xl" />
                    <div className="text-sm text-muted-foreground uppercase tracking-wider">Deposit</div>
                    <div className="text-2xl font-bold text-white mt-auto">₹{wallet?.deposit_balance || 0}</div>
                </div>
                <div className="glass-card p-4 rounded-xl flex flex-col justify-between h-32 relative overflow-hidden">
                    <div className="absolute top-[-20%] right-[-20%] w-20 h-20 bg-green-500/20 rounded-full blur-xl" />
                    <div className="text-sm text-muted-foreground uppercase tracking-wider">Winnings</div>
                    <div className="text-2xl font-bold text-green-400 mt-auto">₹{wallet?.winning_balance || 0}</div>
                </div>
            </div>

            {/* Actions */}
            <div className="glass-card rounded-xl p-1 bg-white/5">
                <div className="grid grid-cols-2 gap-1">
                    <button
                        onClick={() => setActiveTab('deposit')}
                        className={cn(
                            "py-2 rounded-lg text-sm font-medium transition-all",
                            activeTab === 'deposit' ? "bg-primary text-white shadow-lg" : "text-muted-foreground hover:text-white"
                        )}
                    >
                        Add Money
                    </button>
                    <button
                        onClick={() => setActiveTab('withdraw')}
                        className={cn(
                            "py-2 rounded-lg text-sm font-medium transition-all",
                            activeTab === 'withdraw' ? "bg-red-500 text-white shadow-lg" : "text-muted-foreground hover:text-white"
                        )}
                    >
                        Withdraw
                    </button>
                </div>

                <div className="p-4 space-y-4">
                    {activeTab === 'withdraw' && (
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs text-muted-foreground block mb-1">Full Name</label>
                                <input
                                    type="text"
                                    value={withdrawalName}
                                    onChange={(e) => setWithdrawalName(e.target.value)}
                                    placeholder="Enter Name"
                                    className="w-full bg-black/20 border border-white/10 rounded-lg py-3 px-4 text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                            </div>
                            <div>
                                <label className="text-xs text-muted-foreground block mb-1">UPI ID (e.g. name@okhdfcbank)</label>
                                <input
                                    type="text"
                                    value={upiId}
                                    onChange={(e) => setUpiId(e.target.value)}
                                    placeholder="Enter UPI ID"
                                    className="w-full bg-black/20 border border-white/10 rounded-lg py-3 px-4 text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                />
                            </div>
                        </div>
                    )}

                    <div className="relative">
                        <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder={activeTab === 'deposit' ? "Enter Amount (Min ₹10)" : "Enter Amount (Min ₹15)"}
                            className="w-full bg-black/20 border border-white/10 rounded-lg py-3 pl-10 pr-4 text-white placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                    </div>
                    <button
                        onClick={handleTransaction}
                        disabled={loading || !amount || (activeTab === 'withdraw' && (!upiId || !withdrawalName))}
                        className={`w-full font-bold py-3 rounded-lg transition-all active:scale-95 border border-white/5 text-white
                        ${loading || !amount || (activeTab === 'withdraw' && (!upiId || !withdrawalName)) ? 'opacity-50 cursor-not-allowed bg-white/5' : 'bg-white/10 hover:bg-white/20'}`}
                    >
                        {activeTab === 'deposit' ? 'Proceed to Pay' : 'Request Withdrawal'}
                    </button>
                    {activeTab === 'withdraw' && (
                        <p className="text-xs text-center text-muted-foreground">
                            Withdrawals are processed manually within 24 hours via UPI.
                        </p>
                    )}
                </div>
            </div>

            {/* Transactions */}
            <div>
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                    <History className="w-4 h-4" />
                    History
                </h3>
                <div className="space-y-3">
                    {transactions.map((tx) => (
                        <div key={tx.id} className="flex justify-between items-center p-3 rounded-lg bg-white/5 border border-white/5">
                            <div className="flex items-center gap-3">
                                <div className={cn(
                                    "w-8 h-8 rounded-full flex items-center justify-center",
                                    tx.type === 'deposit' ? "bg-green-500/20 text-green-400" :
                                        tx.type === 'withdraw' ? "bg-red-500/20 text-red-400" :
                                            "bg-purple-500/20 text-purple-400"
                                )}>
                                    {tx.type === 'deposit' ? <ArrowDown className="w-4 h-4" /> :
                                        tx.type === 'withdraw' ? <ArrowUp className="w-4 h-4" /> :
                                            <Trophy className="w-4 h-4" />}
                                </div>
                                <div>
                                    <div className="text-sm font-medium text-white capitalize">{tx.type}</div>
                                    <div className="text-xs text-muted-foreground">
                                        {new Date(tx.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                    </div>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className={cn(
                                    "font-bold",
                                    tx.type === 'deposit' || tx.type === 'winning' ? "text-green-400" : "text-red-400"
                                )}>
                                    {tx.type === 'deposit' || tx.type === 'winning' ? '+' : '-'}₹{tx.amount}
                                </div>
                                <div className={cn(
                                    "text-[10px] px-1.5 py-0.5 rounded-full inline-block mt-1",
                                    tx.status === 'completed' ? "bg-green-500/10 text-green-400" :
                                        tx.status === 'rejected' ? "bg-red-500/10 text-red-400" :
                                            "bg-yellow-500/10 text-yellow-400"
                                )}>
                                    {tx.status}
                                </div>
                            </div>
                        </div>
                    ))}
                    {transactions.length === 0 && (
                        <div className="text-center text-muted-foreground py-10">No transactions yet.</div>
                    )}
                </div>
            </div>
        </div>
    )
}
