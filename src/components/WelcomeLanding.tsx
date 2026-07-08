/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Radio, Users, ShieldAlert, ChevronRight, Sparkles, BadgeCheck, Leaf, Mail, Shield } from "lucide-react";

interface WelcomeLandingProps {
  onOpenAuth: (role: "citizen" | "municipal_official") => void;
}

export default function WelcomeLanding({ onOpenAuth }: WelcomeLandingProps) {
  return (
    <div className="min-h-screen w-screen app-shell flex items-center justify-center p-4 relative overflow-hidden text-text-primary">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-12 left-12 w-72 h-72 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute top-1/4 right-8 w-80 h-80 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-[32rem] h-[32rem] rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-6xl grid lg:grid-cols-[1.1fr_0.9fr] gap-6 items-stretch">
        <section className="rounded-[32px] border border-border-warm bg-surface/90 backdrop-blur-xl shadow-[0_24px_80px_rgba(15,23,42,0.10)] p-8 md:p-10 overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-transparent pointer-events-none" />
          <div className="relative space-y-8">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-raised/80 border border-border-warm text-[11px] font-semibold text-text-muted shadow-sm w-fit">
              <Leaf className="w-3.5 h-3.5 text-accent" />
              Clean-air intelligence for citizens and city teams
            </div>

            <div className="space-y-5 max-w-2xl">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-accent/10 border border-accent/15 flex items-center justify-center text-accent shadow-sm">
                  <Radio className="w-7 h-7" />
                </div>
                <div>
                  <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">LocalLungs</h1>
                  <p className="text-sm md:text-base text-text-muted mt-1 max-w-xl leading-relaxed">
                    A clearer, calmer way to track air-quality issues, citizen reports, and municipal response in one elegant view.
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-surface-raised/85 border border-border-warm p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-text-muted">Citizen-first</div>
                  <p className="mt-2 text-sm text-text-primary leading-relaxed">
                    Report issues, follow hotspots, and get alerts without a cluttered console feel.
                  </p>
                </div>
                <div className="rounded-2xl bg-surface-raised/85 border border-border-warm p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-text-muted">Operational clarity</div>
                  <p className="mt-2 text-sm text-text-primary leading-relaxed">
                    Municipal users get a cleaner command workspace with clearer spacing and hierarchy.
                  </p>
                </div>
                <div className="rounded-2xl bg-surface-raised/85 border border-border-warm p-4 shadow-sm">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-text-muted">Trustworthy</div>
                  <p className="mt-2 text-sm text-text-primary leading-relaxed">
                    Softer colors, stronger typography, and subtle motion make the experience feel more professional.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-3xl border border-border-warm bg-surface-raised/90 p-5 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-accent">
                  <Users className="w-5 h-5" />
                </div>
                <h2 className="mt-4 text-xl font-bold">Citizen Portal</h2>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">
                  Sign in with email/password or Google to access your citizen dashboard, reports, and alerts.
                </p>
              </div>
              <div className="rounded-3xl border border-border-warm bg-surface-raised/90 p-5 hover:shadow-md transition-shadow">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="mt-4 text-xl font-bold">Municipal Dashboard</h2>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">
                  Sign in to inspect telemetry, coordinate dispatches, and manage escalations.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-text-muted">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-raised/85 border border-border-warm">
                <BadgeCheck className="w-3.5 h-3.5 text-accent" />
                Polished typography
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-raised/85 border border-border-warm">
                <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                Softer spacing system
              </span>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-raised/85 border border-border-warm">
                <Leaf className="w-3.5 h-3.5 text-emerald-500" />
                Warm cream palette
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-[32px] border border-border-warm bg-surface-raised/95 backdrop-blur-xl shadow-[0_24px_80px_rgba(15,23,42,0.10)] p-6 md:p-8 flex flex-col justify-center">
          <div className="space-y-5 animate-fade-in">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Choose your access path</h2>
              <p className="text-sm text-text-muted mt-1">
                We’ll take you to the Firebase sign-in flow for your selected experience.
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => onOpenAuth("citizen")}
                className="w-full group flex items-center gap-4 p-4 rounded-2xl border border-border-warm bg-surface/70 hover:bg-surface-raised hover:border-accent/20 transition-all text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/15 flex items-center justify-center text-accent shrink-0">
                  <Users className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-lg">Citizen Portal</h3>
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-accent group-hover:translate-x-1 transition-all" />
                  </div>
                  <p className="text-sm text-text-muted mt-1 leading-relaxed">
                    Sign in with email/password or Google to access your citizen dashboard, reports, and alerts.
                  </p>
                </div>
              </button>

              <button
                onClick={() => onOpenAuth("municipal_official")}
                className="w-full group flex items-center gap-4 p-4 rounded-2xl border border-border-warm bg-surface/70 hover:bg-surface-raised hover:border-rose-200 transition-all text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-lg">Municipal Dashboard</h3>
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-rose-500 group-hover:translate-x-1 transition-all" />
                  </div>
                  <p className="text-sm text-text-muted mt-1 leading-relaxed">
                    Sign in to inspect telemetry, coordinate dispatches, and manage escalations.
                  </p>
                </div>
              </button>
            </div>

            <div className="rounded-2xl border border-border-warm bg-emerald-50/60 p-4 flex items-start gap-3">
              <Mail className="w-4 h-4 text-accent mt-0.5" />
              <p className="text-sm text-text-muted leading-relaxed">
                The actual login happens in Firebase Auth, so email/password and Google sign-in are both handled securely from there.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
