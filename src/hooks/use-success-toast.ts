import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Says in a toast that a change was saved, except on mobile: there the screen shows the change itself, as on the
 * iPhone. For something the screen can't show, and for errors, call `toast.add` directly
 */
export function useSuccessToast() {
  const isMobile = useIsMobile();

  return (title: string) => {
    if (!isMobile) toast.add({ title, type: "success" });
  };
}
