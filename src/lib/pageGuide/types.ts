export type GuideOptions = {
  isAdmin?: boolean;
  showCultureHandbook?: boolean;
  canModerate?: boolean;
  canEdit?: boolean;
  isMember?: boolean;
  canExport?: boolean;
  hasSelection?: boolean;
  canRestore?: boolean;
  showOverview?: boolean;
  showLineage?: boolean;
  showImageExport?: boolean;
};

export type GuideStep = string | { instruction: string; choices: readonly string[] };
export type Task = { title: string; steps: GuideStep[] };
export type Guide = {
  summary: (options: GuideOptions) => string;
  tasks: (options: GuideOptions) => (Task | false | undefined)[];
  article?: () => { slug: string; label: string };
  video?: string;
  videoWhen?: (options: GuideOptions) => boolean | undefined;
};

export function task(title: string, ...steps: GuideStep[]): Task {
  return { title, steps };
}

export type GuideGroup = Record<string, {
  intro: () => string;
  sections: Record<string, Guide>;
}>;
