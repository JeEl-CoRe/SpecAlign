import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  Layers,
  MessageSquareMore,
  Paintbrush,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { PortalNavbar } from "@/components/shared/PortalNavbar";
import { getProviderStatus } from "@/lib/ai/provider";
import { FREELANCERS } from "@/lib/freelancers";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const providerStatus = getProviderStatus();

  return (
    <div className="min-h-screen bg-slate-50">
      <PortalNavbar activePortal="launcher" />

      <main className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-grid-slate [mask-image:linear-gradient(to_bottom,white,transparent)]" />

        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-12 sm:px-6 lg:px-8">
          {/* Hero */}
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-3.5 py-1 text-xs font-medium text-indigo-800 shadow-2xs">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
              <span>
                Hallucination-Free Grounding · $0 Multi-Agent Architecture
              </span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Turn messy client requests into{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-emerald-600 bg-clip-text text-transparent">
                grounded briefs &amp; live visual feedback
              </span>
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              BriefReady separates <strong>Confirmed</strong> facts from{" "}
              <strong>Unclear</strong> wording, <strong>Contradictions</strong>,
              and <strong>Missing</strong> decisions — quoting the client
              verbatim and marking unresolved fields as{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-amber-900">
                To be confirmed
              </code>
              .
            </p>
          </div>

          {/* Dual Portal Launcher Cards */}
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {/* Client Portal Card */}
            <div className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-7 shadow-sm transition-all hover:border-indigo-300 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                    <UserRound className="h-6 w-6" />
                  </div>
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-[11px] font-medium text-indigo-700">
                    /client
                  </span>
                </div>

                <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                  Client Portal
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Browse {FREELANCERS.length} specialist freelancers, describe
                  what you want to build, attach compressed reference images,
                  answer AI clarifying questions, and visually edit prototype
                  pages in Canvas.
                </p>

                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>
                      Browse freelancer directory &amp; match by skills
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>
                      Submit raw requests + reference image uploads (compressed
                      client-side at $0)
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>
                      Answer prioritized Q&amp;A and edit live prototype pages
                      visually
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
                <Link
                  href="/client"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
                >
                  Open Client Portal
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="/client"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  New tab
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Freelancer Portal Card */}
            <div className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-7 shadow-sm transition-all hover:border-emerald-300 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                    <Briefcase className="h-6 w-6" />
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-medium text-emerald-700">
                    /freelancer
                  </span>
                </div>

                <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                  Freelancer Portal
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Switch freelancer profiles, inspect incoming client requests
                  &amp; reference images synced in real time, audit briefs
                  without hallucinations, track checklists, and receive Canvas
                  change diffs.
                </p>

                <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      Real-time incoming inbox synced across tabs via{" "}
                      <code className="font-mono text-xs text-slate-800">
                        BroadcastChannel
                      </code>
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      Source-cited brief studio, contradiction alerts &amp;
                      tickable deliverables
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      Submit prototype URL &amp; receive Before/After client
                      visual diffs
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
                <Link
                  href="/freelancer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
                >
                  Open Freelancer Portal
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="/freelancer"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  New tab
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* 3-Agent Architecture Strip */}
          <div className="mt-12 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>End-to-End Multi-Agent Architecture</span>
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  Three specialized AI SDK agents + deterministic grounding
                  guards
                </h3>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
                <Layers className="h-4 w-4 text-indigo-600" />
                <span>
                  Active Engine:{" "}
                  <strong className="font-semibold text-slate-900">
                    {providerStatus.primaryProvider === "heuristic"
                      ? "Zero-Key Heuristic Fallback"
                      : `${providerStatus.primaryProvider} (${providerStatus.primaryModelId})`}
                  </strong>
                </span>
              </div>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    <FileSearch className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                      Agent 1 · Multimodal
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">
                      Brief &amp; Requirement Extraction
                    </h4>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  Reads client text + reference images via{" "}
                  <code className="font-mono text-[11px] text-slate-800">
                    Output.object()
                  </code>
                  , then runs our Deterministic Grounding Verifier to verify
                  exact quote spans, flag ambiguities &amp; contradictions, and
                  enforce{" "}
                  <span className="font-medium text-amber-800">
                    To be confirmed
                  </span>
                  .
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                    <MessageSquareMore className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                      Agent 2 · Client Loop
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">
                      Clarification Q&amp;A Auto-Updater
                    </h4>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  Routes prioritized questions to the Client Portal. When the
                  client replies, Agent 2 reconciles answers into confirmed
                  brief fields, resolves conflicts, and updates the
                  freelancer&apos;s tickable checklist automatically.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                    <Paintbrush className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                      Agent 3 · Visual Handoff
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">
                      Prototype-to-Canvas Editor
                    </h4>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  Safely crawls a live prototype URL (or pasted HTML) into an
                  editable multi-page Canvas. The client visually edits copy,
                  colors, and layout, then sends an exact Before/After diff back
                  to the freelancer.
                </p>
              </div>
            </div>
          </div>

          {/* Live Side-by-Side Tip */}
          <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-indigo-200/70 bg-indigo-50/60 px-5 py-4 text-xs text-indigo-900 sm:flex-row sm:items-center">
            <p>
              <strong>Live Demo Tip:</strong> Open{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                /client
              </code>{" "}
              and{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                /freelancer
              </code>{" "}
              side-by-side in two browser tabs. Submitting a project with
              reference images on the Client tab immediately pushes it to the
              Freelancer inbox at $0 cost.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
