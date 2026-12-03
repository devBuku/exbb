const features = [
  {
    number: "01",
    title: "Real-time rooms",
    body: "Create a room, share the slug, and sketch together with live updates and presence.",
  },
  {
    number: "02",
    title: "Shapes & eraser",
    body: "Draw rectangles, ellipses, arrows, and freehand strokes, or clean up with a live eraser.",
  },
  {
    number: "03",
    title: "Saved boards",
    body: "Sign in to keep every room and stroke persisted in your workspace across reloads.",
  },
];

export function Features() {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-y border-black/5 bg-white/50 py-20 dark:border-white/10 dark:bg-white/[0.02]"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <h2 className="max-w-lg text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            Focused tools for fast collaboration.
          </h2>
          <p className="max-w-sm text-pretty text-zinc-600 dark:text-zinc-400">
            Sign up, open a board, and share a room link with your team.
          </p>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-black/10 bg-black/10 md:grid-cols-3 dark:border-white/10 dark:bg-white/10">
          {features.map((feature) => (
            <article
              key={feature.number}
              className="bg-[#faf9f7] p-8 dark:bg-[#0b0b0d]"
            >
              <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
                {feature.number}
              </span>
              <h3 className="mt-4 text-lg font-medium">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {feature.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
