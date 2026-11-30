import { Splitty } from "../design/src";
import { useShape } from "../lib/shape";
import { FitSplitty } from "./FitSplitty";

/** The logo in the corner: Splitty as he is right now, buff when the streak is going, worn down when weeks are missed. */
export function FitLogo({ size }: { size: number }) {
  const form = useShape();
  if (form === "plain") return <Splitty scene="logo" size={size} animate={false} />;
  return <FitSplitty form={form} size={size} animate={false} tight />;
}
