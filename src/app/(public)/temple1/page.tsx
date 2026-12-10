import { notFound } from "next/navigation";
import ParallaxTemple from "@/components/home-v2/ParallaxTemple";

// Dev-only preview of the temple animation: 404 on the live site, and never indexed
export const metadata = { robots: { index: false, follow: false } };

export default function Temple1Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="min-h-screen flex items-center justify-center bg-white p-8">
      <ParallaxTemple />
    </div>
  );
}
