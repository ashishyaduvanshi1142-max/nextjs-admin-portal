
import { Ban } from 'lucide-react'

export default function BannedPage() {
    return (
        <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 text-center space-y-6">
            <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center animate-pulse">
                <Ban className="w-12 h-12 text-red-500" />
            </div>
            <h1 className="text-3xl font-black text-white">Account Banned</h1>
            <p className="text-muted-foreground max-w-md">
                Your account has been suspended due to violation of our fair play policy.
                If you believe this is a mistake, please contact support.
            </p>
        </div>
    )
}
