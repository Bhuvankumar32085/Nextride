"use client";

import dynamic from "next/dynamic";
import { use } from "react";

const PublicLiveTrack = dynamic(
  () => import("@/components/track/PublicLiveTrack"),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center gap-3 text-white">
        <div className="w-8 h-8 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
        <p className="text-sm text-slate-400 font-mono">
          Loading live location map...
        </p>
      </div>
    ),
  },
);

export default function TrackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  return <PublicLiveTrack token={token} />;
}
