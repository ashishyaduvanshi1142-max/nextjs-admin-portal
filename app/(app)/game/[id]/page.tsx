'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRouter, useParams } from 'next/navigation'
import { Loader2, Trophy, Clock, XCircle, CheckCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Question {
    num1: number
    num2: number
    id: number
}

export default function GamePage() {
    const params = useParams()
    const contestId = params.id as string

    const [loading, setLoading] = useState(true)
    const [gameState, setGameState] = useState<'waiting' | 'playing' | 'ended'>('waiting')
    const [score, setScore] = useState(0)
    const [timeLeft, setTimeLeft] = useState(30)
    const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null)
    const [answer, setAnswer] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null)

    const timerRef = useRef<NodeJS.Timeout | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)
    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        checkEntry()
        return () => {
            if (timerRef.current) clearInterval(timerRef.current)
        }
    }, [])

    // Timer logic
    useEffect(() => {
        if (gameState !== 'playing') return

        const interval = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    return 0
                }
                return prev - 1
            })
        }, 1000)

        return () => clearInterval(interval)
    }, [gameState])

    // End game trigger
    useEffect(() => {
        if (timeLeft === 0 && gameState === 'playing') {
            endGame()
        }
    }, [timeLeft, gameState])

    const checkEntry = async () => {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
            router.push('/login')
            return
        }

        // Check if user joined
        const { data, error } = await supabase
            .from('contest_entries')
            .select('completed_at, score')
            .eq('contest_id', contestId)
            .eq('user_id', user.id)
            .single()

        if (error || !data) {
            alert('You have not joined this contest!')
            router.push('/')
            return
        }

        if (data.completed_at) {
            // Already played
            setGameState('ended') // Show ended screen instead of redirect?
            // Or better, just redirect or show alert
            setScore(data.score || 0) // Show previous score
            setLoading(false)
            return
        }

        setLoading(false)
        startGame()
    }

    const startGame = () => {
        setGameState('playing')
        generateQuestion()
        // Focus input
        setTimeout(() => inputRef.current?.focus(), 100)
    }

    const generateQuestion = () => {
        // Generate random addition question. Sum < 100.
        // Ensure not too easy (e.g. 2+2).
        // Min number 10?
        let n1, n2;
        do {
            n1 = Math.floor(Math.random() * 80) + 10 // 10 to 89
            n2 = Math.floor(Math.random() * 80) + 10
        } while ((n1 + n2) >= 100)

        setCurrentQuestion({
            num1: n1,
            num2: n2,
            id: Math.random()
        })
        setAnswer('')
        setFeedback(null)
    }

    const handleAnswer = (e: React.FormEvent) => {
        e.preventDefault()
        if (!currentQuestion) return

        const val = parseInt(answer)
        if (isNaN(val)) return

        if (val === currentQuestion.num1 + currentQuestion.num2) {
            setScore(s => s + 1)
            setFeedback('correct')
            setTimeout(() => {
                generateQuestion()
            }, 200) // Brief delay for feedback
        } else {
            setFeedback('wrong')
            // Penalize? Prompt doesn't say. "Correct answer = +1 score".
            // Just next question? Or retry?
            // "One question at a time. New random question each time".
            // Usually in speed games, wrong answer simply moves to next or shakes.
            // I'll just clear and move next to keep flow fast.
            setTimeout(() => {
                generateQuestion()
            }, 200)
        }
    }

    const [submitError, setSubmitError] = useState<string | null>(null)
    const endedRef = useRef(false)

    const endGame = async () => {
        if (endedRef.current) return
        endedRef.current = true

        setGameState('ended')
        setSubmitError(null)
        setIsSubmitting(true)

        // Ensure contestId is a string
        const cid = Array.isArray(contestId) ? contestId[0] : contestId

        if (!cid) {
            console.error('No contest ID found', contestId)
            setSubmitError('Invalid contest ID')
            setIsSubmitting(false)
            return
        }

        try {
            console.log('Submitting score:', score, 'for contest:', cid)

            // Retry logic?
            const { error } = await supabase.rpc('submit_score', {
                p_contest_id: cid,
                p_score: Math.floor(score)
            })

            if (error) {
                console.error('Supabase RPC Error:', JSON.stringify(error, null, 2))
                throw error
            }
            console.log('Score submitted successfully')

        } catch (e: any) {
            console.error('Submit error details:', e)
            setSubmitError(e.message || JSON.stringify(e) || 'Failed to submit score')
            endedRef.current = false // Allow retry if failed
        } finally {
            setIsSubmitting(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-background">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        )
    }

    if (gameState === 'ended') {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4 text-center space-y-6">
                <div className="w-24 h-24 bg-primary/20 rounded-full flex items-center justify-center animate-bounce">
                    <Trophy className="w-12 h-12 text-primary" />
                </div>
                <h1 className="text-4xl font-black text-white">Time's Up!</h1>
                <div className="text-muted-foreground">Your Final Score</div>
                <div className="text-6xl font-black gradient-text">{score}</div>

                <div className="w-full max-w-xs space-y-4">
                    {isSubmitting ? (
                        <div className="flex items-center justify-center gap-2 text-primary">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Submitting Score...
                        </div>
                    ) : submitError ? (
                        <div className="text-center space-y-2">
                            <div className="text-red-500 bg-red-500/10 p-2 rounded">
                                {submitError}
                            </div>
                            <button
                                onClick={() => {
                                    endedRef.current = false
                                    endGame()
                                }}
                                className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-xl transition-all"
                            >
                                Retry Submit
                            </button>
                        </div>
                    ) : (
                        <button
                            onClick={() => router.push('/')}
                            className="w-full bg-white/10 hover:bg-white/20 text-white font-bold py-3 rounded-xl transition-all"
                        >
                            Back to Home
                        </button>
                    )}
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background flex flex-col items-center p-4 relative overflow-hidden">
            {/* Timer Bar */}
            <div className="w-full max-w-md h-2 bg-white/10 rounded-full mb-8 mt-4 overflow-hidden">
                <div
                    className={cn(
                        "h-full transition-all duration-1000 ease-linear",
                        timeLeft < 10 ? "bg-red-500" : "bg-primary"
                    )}
                    style={{ width: `${(timeLeft / 30) * 100}%` }}
                />
            </div>

            <div className="w-full max-w-md flex justify-between items-center mb-12">
                <div className="flex items-center gap-2 bg-white/5 px-4 py-2 rounded-full border border-white/5">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <span className="font-mono font-bold text-xl text-white">{timeLeft}s</span>
                </div>
                <div className="flex items-center gap-2 bg-white/5 px-4 py-2 rounded-full border border-white/5">
                    <Trophy className="w-4 h-4 text-yellow-500" />
                    <span className="font-mono font-bold text-xl text-white">{score} pts</span>
                </div>
            </div>

            {/* Question Card */}
            <div className="w-full max-w-md glass-card p-8 rounded-3xl text-center space-y-8 animate-in zoom-in duration-300">
                <div className="text-muted-foreground text-sm uppercase tracking-widest">Solve this</div>
                <div className="text-6xl font-black text-white flex justify-center items-center gap-4">
                    <span>{currentQuestion?.num1}</span>
                    <span className="text-primary">+</span>
                    <span>{currentQuestion?.num2}</span>
                </div>

                <form onSubmit={handleAnswer} className="relative">
                    <input
                        ref={inputRef}
                        type="number"
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        className={cn(
                            "w-full bg-black/20 border-2 rounded-2xl py-4 text-center text-3xl font-bold text-white placeholder:text-muted-foreground/20 focus:outline-none focus:ring-4 transition-all",
                            feedback === 'correct' ? "border-green-500 ring-green-500/20" :
                                feedback === 'wrong' ? "border-red-500 ring-red-500/20" :
                                    "border-white/10 focus:border-primary ring-primary/20"
                        )}
                        placeholder="?"
                        autoFocus
                    />
                </form>
            </div>

            <div className="mt-8 text-muted-foreground text-sm">
                Press Enter to Submit
            </div>
        </div>
    )
}
