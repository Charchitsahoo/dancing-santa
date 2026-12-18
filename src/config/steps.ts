export interface StudioStep {
  id: "photo" | "dance" | "customize" | "result";
  label: string;
  href: string;
  /** False until the page exists, so the indicator never links to a 404. */
  available: boolean;
}

export const STUDIO_STEPS: readonly StudioStep[] = [
  { id: "photo", label: "Photo", href: "/create", available: true },
  { id: "dance", label: "Dance", href: "/create/dance", available: true },
  { id: "customize", label: "Customize", href: "/create/customize", available: true },
  { id: "result", label: "Video", href: "/create/result", available: false },
];
