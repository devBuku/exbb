export function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute -top-24 -left-24 size-72 rounded-full bg-white/10 blur-2xl" />
      <div className="absolute -right-24 -bottom-24 size-72 rounded-full bg-amber-300/20 blur-2xl" />

      <p className="relative text-sm font-medium text-indigo-200">
        The whiteboard for fast ideas
      </p>

      <div className="relative">
        <p className="text-balance text-4xl font-semibold tracking-tight">
          Ideas look better when they&apos;re drawn.
        </p>
        <p className="mt-4 max-w-sm text-indigo-100">
          Sketch, share a room link, and collaborate in real time.
        </p>
      </div>

      <p className="relative text-xs text-indigo-200">
        Shared rooms. Persistent boards. Built for teams.
      </p>
    </aside>
  );
}
