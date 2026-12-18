import './App.css'
import type { ReactNode } from 'react'
import { ArrowRight, MapPin, Repeat2, ShieldCheck } from 'lucide-react'
import logo from './assets/logo.svg'

function App() {
  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <nav className="relative z-20 mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10">
        <img src={logo} alt="Zuvygo" className="h-10 w-auto sm:h-12" />
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="rounded-full px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:text-secondary sm:px-5"
          >
            Login
          </button>
          <button
            type="button"
            className="rounded-full bg-secondary px-4 py-2.5 text-sm font-bold text-secondary-foreground transition-all hover:-translate-y-0.5 hover:brightness-105 sm:px-5"
          >
            Join Zuvygo
          </button>
        </div>
      </nav>

      <section className="relative mx-auto grid min-h-[calc(100vh-80px)] max-w-7xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-20 lg:pt-10">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-secondary/30 bg-secondary/10 px-4 py-2 text-sm font-semibold text-secondary">
            <span className="h-2 w-2 rounded-full bg-secondary" />
            Books, better in good company
          </div>

          <h1 className="max-w-xl text-5xl leading-[0.98] font-bold tracking-tight text-white sm:text-6xl lg:text-7xl">
            Give old books
            <span className="block text-secondary">a new chapter.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-300 sm:text-xl">
            Discover books around you and swap the stories you have finished
            for something you cannot wait to read.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-secondary px-6 py-4 text-base font-bold text-secondary-foreground transition-all hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(196,241,99,0.22)]"
            >
              Start swapping
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              className="rounded-full border border-white/15 bg-white/5 px-6 py-4 text-base font-semibold text-white transition-colors hover:border-secondary/50 hover:text-secondary"
            >
              Explore nearby books
            </button>
          </div>

          <div className="mt-10 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
            <Feature icon={<MapPin />} label="Near you" />
            <Feature icon={<Repeat2 />} label="Easy swaps" />
            <Feature icon={<ShieldCheck />} label="Safer chats" />
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-lg lg:max-w-xl">
          <div className="hero-glow absolute inset-10 rounded-full" />
          <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-sm sm:p-5">
            <div className="flex items-center justify-between px-2 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
                  Nearby books
                </p>
                <p className="mt-1 text-lg font-bold text-white">Stories around you</p>
              </div>
              <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground">
                5 km
              </span>
            </div>

            <div className="grid gap-3">
              <BookPreview
                accent="bg-secondary"
                title="The Midnight Library"
                author="Matt Haig"
                meta="2.4 km away"
              />
              <BookPreview
                accent="bg-white"
                title="Atomic Habits"
                author="James Clear"
                meta="3.1 km away"
              />
              <BookPreview
                accent="bg-secondary/70"
                title="The Alchemist"
                author="Paulo Coelho"
                meta="4.8 km away"
              />
            </div>
          </div>

          <div className="absolute -bottom-5 -left-3 rounded-2xl border border-secondary/20 bg-secondary px-4 py-3 text-secondary-foreground shadow-xl sm:-left-8">
            <p className="text-xs font-semibold">New match</p>
            <p className="mt-0.5 text-sm font-bold">2 books you want</p>
          </div>
        </div>
      </section>
    </main>
  )
}

function Feature({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3 text-sm font-semibold text-zinc-200">
      <span className="text-secondary [&_svg]:size-5">{icon}</span>
      {label}
    </div>
  )
}

function BookPreview({
  accent,
  title,
  author,
  meta,
}: {
  accent: string
  title: string
  author: string
  meta: string
}) {
  return (
    <article className="flex items-center gap-4 rounded-2xl bg-white p-3 text-[#0a1122] sm:p-4">
      <div className={`relative h-20 w-14 shrink-0 overflow-hidden rounded-lg ${accent}`}>
        <div className="absolute inset-y-0 left-2 w-px bg-black/10" />
        <div className="absolute bottom-2 right-2 h-5 w-5 rounded-full border border-black/10" />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-base font-bold">{title}</h2>
        <p className="mt-1 text-sm text-zinc-500">{author}</p>
        <p className="mt-3 text-xs font-bold text-[#657d28]">{meta}</p>
      </div>
      <button
        type="button"
        aria-label={`View ${title}`}
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
      >
        <ArrowRight className="size-4" />
      </button>
    </article>
  )
}

export default App
