"use client";

import { useState, useCallback } from "react";

// ─── Supabase config ────────────────────────────────────────────────────────
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// ─── SQL to create the Supabase table ───────────────────────────────────────
// Run this once in your Supabase SQL editor:
//
// create table roi_leads (
//   id               uuid primary key default gen_random_uuid(),
//   email            text not null,
//   hrs_per_week     int  not null,
//   hourly_rate      int  not null,
//   num_employees    int  not null,
//   annual_savings   int  not null,
//   submitted_at     timestamptz not null default now()
// );
// alter table roi_leads enable row level security;
// create policy "insert only" on roi_leads for insert with check (true);
// ────────────────────────────────────────────────────────────────────────────

//Format number as USD currency string
function fmtUSD(n) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

//Format number with commas
function fmtNum(n) {
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function SliderRow({ label, min, max, step, value, onChange, display, trackMin, trackMid, trackMax, ariaLabel }) {
  return (
    <div className="mb-7">
      <div className="flex justify-between items-baseline mb-2">
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
        <span className="text-xl font-medium text-gray-900 dark:text-white">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 rounded-full appearance-none bg-gray-200 dark:bg-gray-700
                   [&::-webkit-slider-thumb]:appearance-none
                   [&::-webkit-slider-thumb]:h-[18px]
                   [&::-webkit-slider-thumb]:w-[18px]
                   [&::-webkit-slider-thumb]:rounded-full
                   [&::-webkit-slider-thumb]:bg-teal-600
                   [&::-webkit-slider-thumb]:cursor-pointer
                   [&::-moz-range-thumb]:h-[18px]
                   [&::-moz-range-thumb]:w-[18px]
                   [&::-moz-range-thumb]:rounded-full
                   [&::-moz-range-thumb]:bg-teal-600
                   [&::-moz-range-thumb]:border-0
                   [&::-moz-range-thumb]:cursor-pointer
                   cursor-pointer"
        aria-label={ariaLabel}
      />
      <div className="flex justify-between text-[11px] text-gray-400 mt-1">
        <span>{trackMin}</span>
        <span>{trackMid}</span>
        <span>{trackMax}</span>
      </div>
    </div>
  );
}

function MetricCard({ label, value, accent = false }) {
  return (
    <div className="bg-white dark:bg-gray-900 p-4">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{label}</p>
      <p className={`text-2xl font-medium ${accent ? "text-teal-700 dark:text-teal-600" : "text-gray-900 dark:text-white"}`}>
        {value}
      </p>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function ROICalculator() {
  const [hrs, setHrs] = useState(10);
  const [rate, setRate] = useState(50);
  const [employees, setEmployees] = useState(10); // number of employees

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [status, setStatus] = useState("idle"); // "idle" | "loading" | "done"

  // ── Derived values ──────────────────────────────────────────────────────────
  // Total manual hours across all employees per week
  const totalWeeklyHrs = hrs * employees;
  // Annual hours spent on manual tasks across the team
  const annualHrs = Math.round(totalWeeklyHrs * 52);
  // Dollar value of those hours
  const annualSavings = totalWeeklyHrs * 52 * rate;
  const monthlySavings = annualSavings / 12;
  const paybackMonths = annualSavings > 0 ? Math.max(1, Math.round(1200 / annualSavings)) : 0;

  // ── Email capture ───────────────────────────────────────────────────────────
  const handleUnlock = useCallback(async () => {
    setEmailError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    setStatus("loading");

    try {
      const payload = {
        email,
        hrs_per_week: hrs,
        hourly_rate: rate,
        num_employees: employees,
        annual_savings: Math.round(annualSavings),
        submitted_at: new Date().toISOString(),
      };

      const res = await fetch(`${SUPABASE_URL}/rest/v1/roi_leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Request failed");
      }

      setStatus("done");
    } catch (err) {
      console.error("Supabase insert error:", err);
      setEmailError("Something went wrong — please try again.");
      setStatus("idle");
    }
  }, [email, hrs, rate, employees, annualSavings]);

  return (
    <div className="w-full max-w-xl mx-auto py-8 px-1">
      {/* ── Sliders ─────────────────────────────────────────────────────────── */}
      <SliderRow
        label="Hours spent on manual tasks per employee / week"
        min={1}
        max={80}
        step={1}
        value={hrs}
        onChange={setHrs}
        display={`${hrs} hrs`}
        trackMin="1 hr"
        trackMid="40 hrs"
        trackMax="80 hrs"
        ariaLabel="Hours per week on manual tasks per employee"
      />

      <SliderRow
        label="Average hourly rate (USD)"
        min={15}
        max={300}
        step={5}
        value={rate}
        onChange={setRate}
        display={`$${rate}`}
        trackMin="$15"
        trackMid="$150"
        trackMax="$300"
        ariaLabel="Hourly rate in USD"
      />

      <SliderRow
        label="Number of employees"
        min={1}
        max={500}
        step={1}
        value={employees}
        onChange={setEmployees}
        display={`${employees} ${employees === 1 ? "employee" : "employees"}`}
        trackMin="1"
        trackMid="250"
        trackMax="500"
        ariaLabel="Number of employees"
      />

      {/* ── Results card ─────────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Metric row */}
        <div className="grid grid-cols-3 divide-x divide-gray-200 dark:divide-gray-700">
          <MetricCard label="Hours saved / year" value={fmtNum(annualHrs)} />
          <MetricCard label="Annual savings" value={fmtUSD(annualSavings)} accent />
          <MetricCard label="Payback in months" value={paybackMonths < 1 ? "<1" : String(paybackMonths)} />
        </div>

        {/* Breakdown */}
        <div className="border-t border-gray-200 dark:border-gray-700 px-5 py-4 space-y-2">
          {[
            ["Total manual hrs / week (team)", `${totalWeeklyHrs.toFixed(1)} hrs`],
            ["Monthly savings", fmtUSD(monthlySavings)],
            ["5-year savings", fmtUSD(annualSavings * 5)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between text-sm">
              <span className="text-gray-500 dark:text-gray-400">{k}</span>
              <span className="font-medium text-gray-900 dark:text-white">{v}</span>
            </div>
          ))}
        </div>

        {/* Email gate */}
        <div className="border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 px-5 py-4">
          {status === "done" ? (
            <p className="text-sm text-green-600 dark:text-green-400 flex items-center gap-2">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                  clipRule="evenodd"
                />
              </svg>
              Saved! Your personalised report has been sent.
            </p>
          ) : (
            <>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-3">
                Enter your email to unlock the full report
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleUnlock()}
                  placeholder="you@company.com"
                  autoComplete="email"
                  className="flex-1 h-9 px-3 text-sm rounded-lg border border-gray-300 dark:border-gray-600
                             bg-white dark:bg-gray-900 text-gray-900 dark:text-white
                             placeholder:text-gray-400 outline-none
                             focus:ring-2 focus:ring-blue-400 focus:border-transparent"
                />
                <button
                  onClick={handleUnlock}
                  disabled={status === "loading"}
                  className="h-9 px-4 text-sm font-medium rounded-lg bg-teal-700 text-white
                             hover:bg-teal-800 active:scale-[0.98] transition-all
                             disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {status === "loading" ? "Saving…" : "Unlock →"}
                </button>
              </div>
              {emailError && (
                <p className="mt-2 text-xs text-red-500">{emailError}</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}