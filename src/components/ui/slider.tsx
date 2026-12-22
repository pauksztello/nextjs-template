import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "cn";

/** A slider for one number, which `thumbLabel` names: https://base-ui.com/react/components/slider.md#labeling-a-slider */
function Slider({
  className,
  thumbLabel,
  ...props
}: SliderPrimitive.Root.Props<number> & { thumbLabel: string }) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn("w-full", className)}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="flex h-(--control) w-full touch-none items-center select-none data-disabled:opacity-50">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative h-1.5 w-full rounded-full bg-input"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="h-full rounded-full bg-primary"
          />
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            aria-label={thumbLabel}
            className="block h-5 w-7 rounded-full bg-white shadow-md ring-1 ring-black/5 after:absolute after:-inset-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
