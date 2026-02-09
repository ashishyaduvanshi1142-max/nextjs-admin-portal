
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Wallet, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'

export function BottomNav() {
    const pathname = usePathname()

    const links = [
        {
            href: '/',
            label: 'Earn',
            icon: Trophy,
        },
        {
            href: '/wallet',
            label: 'Wallet',
            icon: Wallet,
        },
    ]

    return (
        <div className="fixed bottom-0 left-0 right-0 z-50 p-4 pb-6 bg-background/80 backdrop-blur-lg border-t border-white/10">
            <div className="flex justify-around items-center max-w-md mx-auto">
                {links.map((link) => {
                    const Icon = link.icon
                    const isActive = pathname === link.href

                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={cn(
                                "flex flex-col items-center gap-1 transition-all duration-300 relative",
                                isActive ? "text-primary scale-110" : "text-muted-foreground hover:text-white"
                            )}
                        >
                            {isActive && (
                                <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-12 h-12 bg-primary/20 rounded-full blur-xl animate-pulse" />
                            )}
                            <Icon className={cn("w-6 h-6", isActive && "drop-shadow-[0_0_10px_rgba(124,58,237,0.5)]")} />
                            <span className="text-xs font-medium">{link.label}</span>
                        </Link>
                    )
                })}
            </div>
        </div>
    )
}
