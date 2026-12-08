const TICKER_ITEMS = [
  "DROP 001 LIVE",
  "VIBE CODED IN PRODUCTION",
  "NO DEPLOYS ON FRIDAYS",
  "I TEST IN PRODUCTION",
  "PRINTED TO ORDER",
  "FREE SHIPPING $50+",
  "SHIPS TO 31 COUNTRIES",
] as const;

function TickerTrack({ hidden = false }: { hidden?: boolean }) {
  return <div aria-hidden={hidden || undefined} className={`flex shrink-0 items-center ${hidden ? "motion-reduce:hidden" : "motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-2"}`}>
    {TICKER_ITEMS.map((item) => <span key={item} className="inline-flex items-center gap-6 px-4 font-mono text-xs font-medium tracking-[0.18em] text-neutral-100 uppercase">
      <span>{item}</span>
      <span aria-hidden="true" className="text-lime-300">{"//"}</span>
    </span>)}
  </div>;
}

export function HeroMarquee() {
  return <div className="marquee-group relative overflow-x-hidden border-y border-white/15 bg-neutral-950 py-3 text-white select-none">
    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-neutral-950 to-transparent sm:w-20 motion-reduce:hidden" />
    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-neutral-950 to-transparent sm:w-20 motion-reduce:hidden" />
    <div className="animate-marquee flex w-max motion-reduce:w-full motion-reduce:justify-center">
      <TickerTrack />
      <TickerTrack hidden />
    </div>
  </div>;
}
