/** What the Graph view shows; saved per tree in localStorage. */
export interface TreeViewOptions {
  showDates: boolean;
  showPhotos: boolean;
  showPlaces: boolean;
  showLanes: boolean;
  showLabels: boolean;
  status: "all" | "living" | "deceased";
  /** Dim everyone outside the selected person's ancestors and descendants. */
  focusBranch: boolean;
}

export const DEFAULT_VIEW_OPTIONS: TreeViewOptions = {
  showDates: true,
  showPhotos: true,
  showPlaces: false,
  showLanes: true,
  showLabels: true,
  status: "all",
  focusBranch: false,
};

export const viewOptionsKey = (treeId: string) => `ff:view-opts:${treeId}`;
export const collapsedKey = (treeId: string) => `ff:collapsed:${treeId}`;

/** Reads saved options, keeping defaults for anything missing or malformed. */
export function parseViewOptions(raw: string | null): TreeViewOptions {
  if (!raw) return DEFAULT_VIEW_OPTIONS;
  try {
    const saved = JSON.parse(raw) as Partial<TreeViewOptions>;
    const options = { ...DEFAULT_VIEW_OPTIONS };
    for (const key of Object.keys(DEFAULT_VIEW_OPTIONS) as (keyof TreeViewOptions)[]) {
      if (typeof saved[key] === typeof DEFAULT_VIEW_OPTIONS[key])
        Object.assign(options, { [key]: saved[key] });
    }
    if (!["all", "living", "deceased"].includes(options.status)) options.status = "all";
    return options;
  } catch {
    return DEFAULT_VIEW_OPTIONS;
  }
}

/** Living / deceased, or null when unknown (no death date but born over 110 years ago). */
export function lifeStatus(
  member: { birthDate: Date | null; deathDate: Date | null },
  now = new Date(),
): "living" | "deceased" | null {
  if (member.deathDate) return "deceased";
  if (member.birthDate && now.getUTCFullYear() - member.birthDate.getUTCFullYear() > 110) return null;
  return "living";
}
