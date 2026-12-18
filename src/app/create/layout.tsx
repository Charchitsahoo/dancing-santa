import { StepIndicator } from "@/components/studio/step-indicator";
import { StudioProvider } from "@/components/studio/studio-provider";

/**
 * The studio shell. The provider lives here, not in each page, so the photo and face
 * survive moving between steps.
 */
export default function CreateLayout({ children }: LayoutProps<"/create">) {
  return (
    <StudioProvider>
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-5 pb-8 pt-28">
        <StepIndicator />
        <div className="mt-10">{children}</div>
      </main>
    </StudioProvider>
  );
}
