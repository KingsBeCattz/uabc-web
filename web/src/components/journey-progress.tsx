"use client";

import { Label, ProgressBar } from "@heroui/react";
import type { CSSProperties } from "react";

export function JourneyProgress({ steps, step, available, onNavigate }: {
  steps: readonly string[];
  step: number;
  available: boolean[];
  onNavigate: (index: number) => void;
}) {
  return <div className="journey-progress" style={{ "--journey-count": steps.length, "--journey-track-width": `${100 - 100 / steps.length}%` } as CSSProperties}>
    <ProgressBar minValue={0} maxValue={steps.length - 1} value={step}>
      <Label className="journey-progress-label">Paso {step + 1} de {steps.length}: {steps[step]}</Label>
      <ProgressBar.Track><ProgressBar.Fill /></ProgressBar.Track>
    </ProgressBar>
    <div className="journey-checkpoints">{steps.map((name, index) =>
      <button type="button" className={`journey-checkpoint ${index < step ? "is-complete" : ""} ${index === step ? "is-current" : ""}`} key={name} aria-current={index === step ? "step" : undefined} disabled={!available[index] || index === step} data-cuelume-tap={index > step ? "" : undefined} data-cuelume-close={index < step ? "" : undefined} onClick={() => onNavigate(index)}>
        <span className="journey-dot" /><span className="journey-name">{name}</span>
      </button>,
    )}</div>
  </div>;
}
