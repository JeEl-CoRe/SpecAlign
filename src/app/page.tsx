import Link from "next/link";
import { FREELANCERS } from "@/lib/freelancers";
import { getProviderStatus } from "@/lib/ai/provider";
import { LauncherDeck } from "@/components/launcher/LauncherDeck";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const providerStatus = getProviderStatus();

  return (
    <div className="min-h-screen bg-[#D6D6D2] text-[#111111]">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col justify-between px-6 py-6 sm:px-8 lg:min-h-screen">
        {/* Top Swiss Corner Bar */}
        <header className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 bg-[#C83223]" aria-hidden="true" />
            <span className="text-[15px] font-semibold leading-5 tracking-tight text-[#111111]">
              BriefReady
            </span>
          </div>

          <nav aria-label="Primary" className="flex flex-col items-end gap-1">
            <Link
              href="/client"
              className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252] transition-colors duration-100 hover:text-[#111111]"
            >
              01 / Client Portal
            </Link>
            <Link
              href="/freelancer"
              className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252] transition-colors duration-100 hover:text-[#111111]"
            >
              02 / Freelancer Portal
            </Link>
          </nav>
        </header>

        {/* Main Swiss Editorial Centerpiece */}
        <main className="mx-auto flex w-full max-w-5xl flex-col justify-center py-8">
          {/* Top Staggered Display Lines + 01 / Extract */}
          <div className="relative z-0 grid grid-cols-1 items-start gap-4 lg:-mb-8 lg:grid-cols-12">
            <div className="flex flex-col lg:col-span-7 lg:col-start-2">
              <h1 className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:text-[56px]">
                Turn messy
              </h1>
              <p className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:pl-12 lg:text-[56px]">
                client requests
              </p>
            </div>

            <aside
              aria-label="01 Extract"
              className="flex flex-col gap-1 lg:col-span-4 lg:col-start-9 lg:pl-8"
            >
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#69120A]">
                01 / Extract
              </span>
              <h2 className="text-[15px] font-semibold leading-5 text-[#111111]">
                Brief &amp; Requirement Extraction
              </h2>
              <p className="text-[14px] leading-[21px] text-[#525252]">
                Reads client notes and reference images, verifies exact quotes,
                and flags items to confirm.
              </p>
            </aside>
          </div>

          {/* Middle Row: Flanking Display Typography + Stacked Vermilion Portal Deck */}
          <div className="relative z-10 my-6 grid grid-cols-1 items-center gap-4 lg:my-0 lg:grid-cols-12 lg:gap-2">
            <div className="relative z-0 flex flex-col items-start text-left lg:col-span-4 lg:-mr-6 lg:items-end lg:text-right">
              <span className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:text-[56px]">
                into
              </span>
              <span className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:text-[56px]">
                grounded
              </span>
            </div>

            <div className="relative z-20 flex items-center justify-center pt-12 pb-2 lg:col-span-4">
              <LauncherDeck specialistCount={FREELANCERS.length} />
            </div>

            <div className="relative z-0 flex flex-col items-start lg:col-span-4 lg:pl-10">
              <span className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:text-[56px]">
                briefs &amp;
              </span>
              <span className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:text-[56px]">
                live
              </span>
            </div>
          </div>

          {/* Bottom Row: 02 / Clarify + "visual feedback" + 03 / Review */}
          <div className="relative z-0 grid grid-cols-1 items-start gap-6 lg:-mt-2 lg:grid-cols-12 lg:gap-4">
            <aside
              aria-label="02 Clarify"
              className="order-2 flex flex-col gap-1 lg:order-1 lg:col-span-4 lg:col-start-1 lg:pr-4 lg:pt-4"
            >
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#69120A]">
                02 / Clarify
              </span>
              <h2 className="text-[15px] font-semibold leading-5 text-[#111111]">
                Clarification Q&amp;A Loop
              </h2>
              <p className="text-[14px] leading-[21px] text-[#525252]">
                Routes priority questions to the client, resolves conflicts, and
                updates your checklist automatically.
              </p>
            </aside>

            <div className="order-1 flex flex-col lg:order-2 lg:col-span-4 lg:col-start-5">
              <p className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:pl-12 lg:text-[56px]">
                visual
              </p>
              <p className="text-[36px] font-bold leading-none tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:text-[56px]">
                feedback
              </p>
            </div>

            <aside
              aria-label="03 Review"
              className="order-3 flex flex-col gap-1 lg:col-span-4 lg:col-start-9 lg:-mt-8 lg:pl-4"
            >
              <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#69120A]">
                03 / Review
              </span>
              <h2 className="text-[15px] font-semibold leading-5 text-[#111111]">
                Prototype-to-Canvas Editor
              </h2>
              <p className="text-[14px] leading-[21px] text-[#525252]">
                Turns any live URL or HTML into an editable canvas so clients
                send exact visual diffs.
              </p>
            </aside>
          </div>
        </main>

        {/* Bottom Swiss Corner Metadata */}
        <footer className="flex flex-wrap items-end justify-between gap-4 border-t border-[#D1D1CD] pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
              Grounded Briefs &amp; Live Canvas
            </span>
            <span className="text-[#737370]" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252]">
              Engine:{" "}
              {providerStatus.primaryProvider === "heuristic"
                ? "Zero-Key Local ($0)"
                : `${providerStatus.primaryProvider} ($0)`}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="/client"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252] hover:text-[#111111]"
            >
              Client Tab ↗
            </a>
            <a
              href="/freelancer"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[12px] font-medium uppercase tracking-[0.05em] text-[#525252] hover:text-[#111111]"
            >
              Freelancer Tab ↗
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
