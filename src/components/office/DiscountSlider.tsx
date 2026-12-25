import { MAX_DISCOUNT_PERCENT } from "@/lib/pricing";
import { Slider, type SliderProps } from "../Slider";

export function DiscountSlider(props: Pick<SliderProps, "value" | "isDisabled" | "onChange">) {
  return <Slider label="Try a discount" shown={`${props.value}%`} min={0} max={MAX_DISCOUNT_PERCENT} {...props} />;
}
