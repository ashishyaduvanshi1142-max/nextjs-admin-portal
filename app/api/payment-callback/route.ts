import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url)
        const orderId = searchParams.get('order_id')
        const status = searchParams.get('status')

        if (!orderId) {
            return NextResponse.redirect(new URL('/wallet', request.url))
        }

        // Use service role to bypass RLS
        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
        )

        // If payment successful, confirm it
        if (status === 'success' || status === 'SUCCESS' || status === '1') {
            // Find transaction by gateway_order_id
            const { data: tx } = await supabase
                .from('transactions')
                .select('id, status')
                .eq('metadata->>gateway_order_id', orderId)
                .maybeSingle()

            if (tx && tx.status === 'pending') {
                await supabase.rpc('confirm_payment', {
                    p_transaction_id: tx.id
                })
            }
        }

        // Redirect to wallet
        return NextResponse.redirect(new URL('/wallet?payment=success', request.url))
    } catch (error) {
        return NextResponse.redirect(new URL('/wallet?payment=error', request.url))
    }
}
