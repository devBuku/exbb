import { BoardPreview } from "@/components/landing/BoardPreview";
import { Features } from "@/components/landing/Features";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";

export default function Home() {
  return (
    <div className="min-h-full bg-[#faf9f7] text-zinc-900 dark:bg-[#0b0b0d] dark:text-zinc-100">
      <Header />
      <main className="overflow-hidden">
        <Hero />
        <BoardPreview />
        <Features />
      </main>
      <Footer />
    </div>
  );
}
