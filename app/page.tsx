import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GraduationCap, FileText, HelpCircle, Shield, Zap, ArrowRight } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col">
      {/* ── Top Header ── */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-secondary shadow-md group-hover:scale-105 transition-transform">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="font-[Rasa] text-xl font-bold tracking-tight text-foreground">
              School<span className="text-secondary font-extrabold">PaperGen</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link href="/login">
              <Button variant="ghost" size="sm" className="font-semibold text-foreground hover:text-primary">
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-sm">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        {/* background glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-1/2 top-0 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-[120px]" />
          <div className="absolute bottom-0 right-0 h-[400px] w-[400px] translate-x-1/4 translate-y-1/4 rounded-full bg-secondary/15 blur-[100px]" />
        </div>

        <div className="relative z-10 space-y-8 max-w-3xl">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-secondary/40 bg-secondary/15 px-4 py-1.5 text-sm font-semibold text-foreground backdrop-blur-sm shadow-xs">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
            Multi-Tenant SaaS — School Edition
          </div>

          {/* Logo + Title */}
          <div className="flex flex-col items-center gap-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary shadow-2xl shadow-primary/40 ring-2 ring-secondary/30">
              <GraduationCap className="h-10 w-10 text-secondary" />
            </div>
            <h1 className="font-[Rasa] text-5xl font-bold tracking-tight md:text-7xl">
              School
              <span className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 bg-clip-text text-transparent dark:from-secondary dark:via-amber-300 dark:to-secondary">
                PaperGen
              </span>
            </h1>
          </div>

          <p className="mx-auto max-w-xl font-[Nunito] text-lg leading-relaxed text-muted-foreground">
            Create, manage, and distribute custom exam papers effortlessly.
            Powered by a rich question bank and built for every school.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link href="/register">
              <Button
                size="lg"
                className="bg-primary text-primary-foreground px-10 text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90"
              >
                Get Started Free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button
                variant="outline"
                size="lg"
                className="border-border px-10 text-sm font-semibold text-foreground hover:bg-muted"
              >
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="border-t border-border bg-card/50 px-4 py-20">
        <div className="mx-auto max-w-5xl space-y-12">
          <div className="text-center space-y-3">
            <h2 className="font-[Rasa] text-3xl font-bold tracking-tight">
              Everything you need
            </h2>
            <p className="text-muted-foreground">
              A complete platform for managing exam papers at your school.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: FileText,
                title: "Smart Paper Generator",
                desc: "Auto-generate balanced papers from your question bank using difficulty rules and blueprint templates.",
              },
              {
                icon: HelpCircle,
                title: "Question Bank",
                desc: "Organize questions by subject, chapter, topic, and difficulty. Tag with Bloom's taxonomy for deeper insights.",
              },
              {
                icon: Shield,
                title: "Multi-Tenant SaaS",
                desc: "Each school gets isolated data, customization options, and secure access with role-based permissions.",
              },
              {
                icon: Zap,
                title: "Instant PDF Export",
                desc: "Export print-ready PDFs with watermarks, page numbers, school headers, and optional answer keys.",
              },
              {
                icon: GraduationCap,
                title: "Bloom's Taxonomy",
                desc: "Tag questions with cognitive levels to ensure papers test a range of thinking skills.",
              },
              {
                icon: FileText,
                title: "BluePrint Mode",
                desc: "Define rules for section-wise question count and difficulty split, then let the engine build the paper.",
              },
            ].map((f) => (
              <Card key={f.title} className="group border-border/50 bg-card/80 hover:border-secondary/30 hover:ring-1 hover:ring-secondary/20">
                <CardContent className="p-6 space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/20 text-secondary transition-colors group-hover:bg-secondary/20">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-[Rasa] text-lg font-semibold">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border px-4 py-8 text-center text-xs text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} SchoolPaperGen. Built for schools, by schools.</p>
      </footer>
    </main>
  );
}
