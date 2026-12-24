import Depth from "@/components/app/Depth";
import MunshiHost from "@/components/munshi/Host";

/** The owner's screens share one Munshi, so her microphone stays open while the screen changes. */
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <><Depth /><MunshiHost>{children}</MunshiHost></>;
}
