import type { ReactNode } from "react";

export interface Destination {
  to: string;
}

export type Action =
  Destination | (() => void | Destination | Promise<void | Destination>);

export interface StepInput<Answer> {
  answer: Answer | undefined;
  onAnswer: (answer: Answer) => void;
  disabled: boolean;
}

export interface Step<Answer, Context> {
  id: string;
  title: string;
  body?: string;
  kind: "choice" | "info" | "custom";
  render?: (input: StepInput<Answer>, context: Context) => ReactNode;
  canContinue?: (answer: Answer | undefined, context: Context) => boolean;
  nextLabel?: string | ((context: Context) => string);
  next: (
    answer: Answer | undefined,
    context: Context,
  ) => string | { done: Action };
}

export interface OnboardingFlow<Answer = string, Context = undefined> {
  id: string;
  version: number;
  steps: readonly Step<Answer, Context>[];
  maxSteps?: 1 | 2 | 3 | 4;
}
