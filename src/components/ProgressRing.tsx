"use client";

import React from "react";

interface ProgressRingProps {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  showCountInside?: boolean;
  tone?: "neutral" | "sage" | "amber";
}

export function ProgressRing({
  value,
  max,
  size = 54,
  strokeWidth = 4.5,
  label,
  showCountInside = false,
  tone = "sage",
}: ProgressRingProps) {
  const safeMax = Math.max(1, max);
  const clamped = Math.max(0, Math.min(value, safeMax));
  const ratio = clamped / safeMax;
  const pct = Math.round(ratio * 100);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  const strokeColorClass =
    tone === "amber"
      ? "stroke-amber-600 dark:stroke-amber-400"
      : tone === "neutral"
        ? "stroke-[var(--text)]"
        : "stroke-emerald-600 dark:stroke-emerald-400";

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
        aria-label={label ? `${label}: ${value} of ${max}` : `${value} of ${max}`}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-[var(--border)]"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className={`${strokeColorClass} transition-[stroke-dashoffset] duration-300 ease-out`}
          />
        </svg>
        <span className="absolute font-mono text-[11px] font-semibold text-[var(--text)] tabular-nums">
          {showCountInside ? `${value}/${max}` : `${pct}%`}
        </span>
      </div>
      {label && (
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider truncate">
            {label}
          </p>
          <p className="font-mono text-sm font-semibold tabular-nums">
            {value}
            <span className="text-[var(--text-muted)] font-normal">/{max}</span>
          </p>
        </div>
      )}
    </div>
  );
}
