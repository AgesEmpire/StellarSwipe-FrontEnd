"use client";

import { Wallet, Users, Zap } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import {
  fadeUpVariants,
  fadeUpVariantsReduced,
  useScrollViewport,
} from "@/hooks/useScrollAnimation";

const steps = [
  {
    icon: Wallet,
    title: "Connect Wallet",
    description:
      "Link your Freighter wallet in one click. No sign-up, no custody — you stay in control.",
  },
  {
    icon: Users,
    title: "Follow Providers",
    description:
      "Browse verified signal providers ranked by performance and follow the ones you trust.",
  },
  {
    icon: Zap,
    title: "Swipe to Trade",
    description:
      "Review live signals and execute trades directly on the Stellar SDEX with a single swipe.",
  },
];

export function HowItWorks() {
  const scrollProps = useScrollViewport();
  const prefersReduced = useReducedMotion();
  const variants = prefersReduced ? fadeUpVariantsReduced : fadeUpVariants;
  return (
    <section
      className="w-full py-16 px-4 sm:px-6 lg:py-24"
      aria-labelledby="how-heading"
    >
      <div className="mx-auto max-w-5xl text-center mb-10 sm:mb-14">
        <p className="text-xs uppercase tracking-widest text-sky-400 mb-2">
          How it works
        </p>
        <h2
          id="how-heading"
          className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight"
        >
          Three steps to master the SDEX
        </h2>
        <p className="mt-3 text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
          Get from wallet connection to your first trade in under a minute.
        </p>
      </div>

      <div className="mx-auto max-w-5xl relative">
        {/* Horizontal connector — desktop only */}
        <div
          className="hidden md:block absolute top-10 left-[calc(16.67%+2.5rem)] right-[calc(16.67%+2.5rem)] h-px bg-white/10"
          aria-hidden
        />

        <ol className="grid gap-8 sm:gap-10 md:grid-cols-3 md:gap-6">
          {steps.map((step, i) => {
            const Icon = step.icon;
            return (
              <motion.li
                key={step.title}
                custom={i}
                variants={variants}
                {...scrollProps}
                className="flex flex-col items-center text-center gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-6 md:border-0 md:bg-transparent md:p-0"
              >
                <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-slate-900 shadow-lg">
                  <Icon size={28} className="text-sky-400" aria-hidden />
                  <span
                    className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-sky-500 text-xs font-bold text-white"
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    <span className="sr-only">Step {i + 1}: </span>
                    {step.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-400 leading-relaxed max-w-xs mx-auto">
                    {step.description}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
