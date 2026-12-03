import Logo from "@repo/ui/logo";

export function Footer() {
  return (
    <footer className="border-t border-black/5 dark:border-white/10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-zinc-500 sm:flex-row dark:text-zinc-400">
        <div className="text-zinc-900 dark:text-zinc-100">
          <Logo />
        </div>
        <p>Think in shapes. Built for real-time collaboration.</p>
      </div>
    </footer>
  );
}
