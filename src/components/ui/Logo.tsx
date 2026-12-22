import Image from "next/image";
import trees from "@/assets/logo-trees.webp";

/**
 * The FamilyForest logo: three trees and the name, at the surrounding text size.
 * `sm` is for the mock app window in the landing hero.
 */
export function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  const small = size === "sm";
  return (
    <span
      className={`inline-flex items-center gap-0.5 whitespace-nowrap align-top font-semibold ${
        small ? "text-xs" : ""
      }`}
    >
      {/* Already sized for high-density screens, so it skips the image optimizer. */}
      <Image
        src={trees}
        alt=""
        width={small ? 24 : 36}
        height={small ? 16 : 24}
        loading="eager"
        unoptimized
        className="shrink-0"
      />
      FamilyForest
    </span>
  );
}
