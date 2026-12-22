import { StepIndicator } from "@/components/studio/step-indicator";
import { StudioProvider } from "@/components/studio/studio-provider";

/**
 * The studio shell. The provider lives here, not in each page, so the photo and face
 * survive moving between steps.
 */
export default function CreateLayout({ children }: LayoutProps<"/create">) {
  return (
    <StudioProvider>
      <main id="main" className="studio-glow mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-24 sm:px-6 sm:pb-20 sm:pt-28">
        <StepIndicator />
        <div className="mt-8 sm:mt-12">{children}</div>
      </main>
    </StudioProvider>
  );
}
