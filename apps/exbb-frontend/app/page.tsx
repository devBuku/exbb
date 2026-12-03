import Logo from "@repo/ui/logo";
import Link from "next/link";

const features = [
  {
    number: "01",
    title: "An infinite canvas",
    body: "Pan, zoom, and spread out. Your board grows with the idea — never the other way around.",
  },
  {
    number: "02",
    title: "Sketch together",
    body: "Share a link and start drawing. Live cursors, instant updates, and zero meeting required.",
  },
  {
    number: "03",
    title: "A hand-drawn feel",
    body: "Rough edges, real texture, and a calm palette that keeps attention on the idea itself.",
  },
  {
    number: "04",
    title: "Yours to keep",
    body: "Export clean PNGs or editable files. No lock-in, no accounts, no clutter.",
  },
];

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "Canvas", href: "#canvas" },
  { label: "About", href: "#about" },
];

const tools = ["↖", "▭", "↗", "T"];

export default function Home() {
  return (
    <div className="min-h-full bg-[#faf9f7] text-zinc-900 dark:bg-[#0b0b0d] dark:text-zinc-100">
      <Header />
      <main className="overflow-hidden">
        <Hero />
        <Features />
        <CallToAction />
      </main>
      <Footer />
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-[#faf9f7]/80 backdrop-blur-xl dark:border-white/10 dark:bg-[#0b0b0d]/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a href="#" className="flex items-center">
          <Logo />
        </a>

        <nav className="hidden items-center gap-8 text-sm text-zinc-600 md:flex dark:text-zinc-400">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-zinc-900 dark:hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/signin"
            className="rounded-full px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 sm:px-4 dark:text-zinc-400 dark:hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-transform hover:-translate-y-0.5 dark:bg-white dark:text-zinc-900"
          >
            Sign up
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative mx-auto max-w-6xl px-6 pt-20 pb-24 text-center sm:pt-28">
      <Glow />
      <p className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/60 px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm dark:border-white/10 dark:bg-white/5 dark:text-zinc-300">
        <span className="size-1.5 rounded-full bg-emerald-500" />A calmer place
        to think out loud
      </p>

      <h1 className="mx-auto mt-6 max-w-3xl text-balance text-5xl font-semibold tracking-tight sm:text-6xl md:text-7xl">
        Ideas look better when they&apos;re{" "}
        <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-amber-500 bg-clip-text text-transparent">
          drawn
        </span>
        .
      </h1>

      <p className="mx-auto mt-6 max-w-xl text-pretty text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
        A fast, collaborative whiteboard with an infinite canvas and a
        hand-drawn feel. No setup, no friction — just open a board and start
        sketching.
      </p>

      <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <a
          href="#canvas"
          className="w-full rounded-full bg-zinc-900 px-6 py-3 text-sm font-medium text-white shadow-lg shadow-zinc-900/10 transition-transform hover:-translate-y-0.5 sm:w-auto dark:bg-white dark:text-zinc-900"
        >
          Start drawing — it&apos;s free
        </a>
        <a
          href="#features"
          className="w-full rounded-full border border-black/10 bg-white/70 px-6 py-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-white sm:w-auto dark:border-white/10 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          See what&apos;s inside
        </a>
      </div>

      <p className="mt-5 text-xs text-zinc-400 dark:text-zinc-500">
        No sign-up · No install · Works in your browser
      </p>

      <CanvasPreview />
    </section>
  );
}

function CanvasPreview() {
  return (
    <div
      id="canvas"
      className="relative mx-auto mt-16 w-full max-w-4xl scroll-mt-24"
    >
      <div className="absolute -inset-8 -z-10 rounded-[3rem] bg-gradient-to-tr from-indigo-300/40 via-transparent to-amber-200/50 blur-3xl dark:from-indigo-600/20 dark:to-amber-500/10" />

      <div className="overflow-hidden rounded-3xl border border-black/10 bg-white text-left shadow-2xl shadow-zinc-900/10 dark:border-white/10 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-black/5 px-4 py-3 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-red-400" />
              <span className="size-2.5 rounded-full bg-amber-400" />
              <span className="size-2.5 rounded-full bg-emerald-400" />
            </div>
            <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
              Untitled board
            </span>
          </div>
          <div className="flex -space-x-1.5">
            <span className="grid size-6 place-items-center rounded-full bg-indigo-500 text-[10px] font-semibold text-white ring-2 ring-white dark:ring-zinc-900">
              M
            </span>
            <span className="grid size-6 place-items-center rounded-full bg-amber-500 text-[10px] font-semibold text-white ring-2 ring-white dark:ring-zinc-900">
              D
            </span>
          </div>
        </div>

        <div className="relative h-80 overflow-hidden bg-[#fbfaf8] bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-[size:22px_22px] dark:bg-[#101013] dark:bg-[radial-gradient(#3f3f46_1px,transparent_1px)]">
          <Sketch />
          <Collaborator
            name="Maya"
            dot="bg-indigo-500"
            className="top-[22%] left-[20%]"
          />
          <Collaborator
            name="Dev"
            dot="bg-amber-500"
            className="top-[58%] right-[18%]"
          />

          <div className="absolute top-8 right-8 hidden w-40 rotate-3 rounded-lg bg-amber-200 p-4 text-sm leading-snug text-amber-950 shadow-lg shadow-amber-900/10 sm:block">
            Ship the simple version first.
          </div>

          <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-black/10 bg-white p-1.5 shadow-lg dark:border-white/10 dark:bg-zinc-800">
            {tools.map((tool, index) => (
              <span
                key={tool}
                className={`grid size-8 place-items-center rounded-lg text-sm ${
                  index === 0
                    ? "bg-indigo-500 text-white"
                    : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-700"
                }`}
              >
                {tool}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Sketch() {
  return (
    <svg
      viewBox="0 0 800 400"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect
        x="110"
        y="90"
        width="220"
        height="125"
        rx="14"
        stroke="#6366f1"
        strokeWidth="3"
      />
      <path d="M150 145h120M150 170h80" stroke="#818cf8" strokeWidth="3" />
      <ellipse
        cx="560"
        cy="145"
        rx="90"
        ry="58"
        stroke="#f59e0b"
        strokeWidth="3"
      />
      <path
        d="M355 152h115m-18-18 20 18-20 18"
        stroke="#3f3f46"
        strokeWidth="3"
        className="dark:stroke-zinc-400"
      />
      <path
        d="M110 275c45-30 90 25 135-5s85 20 130-8"
        stroke="#10b981"
        strokeWidth="3"
      />
      <circle cx="650" cy="290" r="24" stroke="#ec4899" strokeWidth="3" />
      <path
        d="M650 258v-14m0 92v-14m32-32h14m-92 0h14"
        stroke="#ec4899"
        strokeWidth="3"
      />
      <path d="M430 300q30-22 60 0t60 0" stroke="#8b5cf6" strokeWidth="3" />
    </svg>
  );
}

function Collaborator({
  name,
  dot,
  className,
}: {
  name: string;
  dot: string;
  className: string;
}) {
  return (
    <div className={`absolute flex items-center gap-1.5 ${className}`}>
      <svg
        viewBox="0 0 24 24"
        className="size-4 text-zinc-900 drop-shadow dark:text-white"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M5 2.5 21 12l-7.2 1.9L9.5 21z" />
      </svg>
      <span className="flex items-center gap-1.5 rounded-full bg-white px-2 py-1 text-[10px] font-medium text-zinc-700 shadow-md ring-1 ring-black/5 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-white/10">
        <span className={`size-1.5 rounded-full ${dot}`} />
        {name}
      </span>
    </div>
  );
}

function Features() {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-y border-black/5 bg-white/50 py-20 dark:border-white/10 dark:bg-white/[0.02]"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="max-w-lg text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            Everything you need to get the idea out of your head.
          </h2>
          <p className="max-w-sm text-pretty text-zinc-600 dark:text-zinc-400">
            Small enough to stay out of the way. Sharp enough to keep up.
          </p>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-black/10 bg-black/10 sm:grid-cols-2 dark:border-white/10 dark:bg-white/10">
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

function CallToAction() {
  const highlights = [
    "No account required",
    "Open source friendly",
    "Export anytime",
  ];

  return (
    <section id="about" className="scroll-mt-20 px-6 py-24">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-800 px-8 py-16 text-center text-white">
        <div className="absolute -top-24 -left-16 size-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -right-16 -bottom-24 size-72 rounded-full bg-amber-300/20 blur-2xl" />

        <h2 className="relative text-balance text-3xl font-semibold tracking-tight sm:text-5xl">
          Ready when you are.
        </h2>
        <p className="relative mx-auto mt-4 max-w-md text-pretty text-indigo-100">
          Open a blank canvas, invite a teammate, and see where the idea goes.
        </p>

        <a
          href="#canvas"
          className="relative mt-8 inline-block rounded-full bg-white px-6 py-3 text-sm font-medium text-indigo-700 shadow-lg transition-transform hover:-translate-y-0.5"
        >
          Start drawing — it&apos;s free
        </a>

        <div className="relative mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-indigo-200">
          {highlights.map((item) => (
            <span key={item} className="flex items-center gap-1.5">
              <span className="size-1 rounded-full bg-indigo-300" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-black/5 dark:border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-zinc-500 sm:flex-row dark:text-zinc-400">
        <div className="text-zinc-900 dark:text-zinc-100">
          <Logo />
        </div>
        <p>Think in shapes. Built for the web.</p>
        <a
          href="#"
          className="transition-colors hover:text-zinc-900 dark:hover:text-white"
        >
          Back to top ↑
        </a>
      </div>
    </footer>
  );
}

function Glow() {
  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute top-0 left-1/2 size-[34rem] -translate-x-1/2 -translate-y-1/3 rounded-full bg-indigo-300/30 blur-3xl dark:bg-indigo-600/15" />
      <div className="absolute top-40 right-0 size-72 rounded-full bg-amber-200/40 blur-3xl dark:bg-amber-500/10" />
      <div className="absolute top-56 left-0 size-72 rounded-full bg-emerald-200/30 blur-3xl dark:bg-emerald-500/10" />
    </div>
  );
}
