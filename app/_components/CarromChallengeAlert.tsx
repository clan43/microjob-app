"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Swords, X } from "lucide-react";
import { useI18n } from "@/components/i18n/I18nProvider";

type Challenge = { id: string; name: string };

/**
 * "X challenged you to carrom": shown on any page of the site except the carrom page itself
 * (the game has its own Accept / Decline box). It comes with the presence heartbeat, so a friend
 * who is on another page of the site still gets the challenge.
 */
export default function CarromChallengeAlert() {
  const { locale } = useI18n();
  const pathname = usePathname() || "";
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [closedId, setClosedId] = useState("");
  const bn = locale !== "en";

  useEffect(() => {
    const onChallenge = (event: Event) => {
      const detail = (event as CustomEvent<Challenge | null>).detail;
      setChallenge(detail && typeof detail.id === "string" ? detail : null);
    };
    window.addEventListener("sebalagbe:carrom-challenge", onChallenge);
    return () => window.removeEventListener("sebalagbe:carrom-challenge", onChallenge);
  }, []);

  if (!challenge || challenge.id === closedId || pathname.startsWith("/games/carrom")) return null;

  return (
    <div role="alert" className="fixed bottom-4 left-1/2 z-[9999] flex w-[min(92vw,420px)] -translate-x-1/2 items-center gap-3 rounded-2xl border border-black/10 bg-white p-3 shadow-2xl">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
        <Swords size={18} />
      </span>
      <p className="min-w-0 flex-1 text-[13.5px] font-semibold leading-snug text-gray-900">
        {bn ? `${challenge.name} আপনাকে ক্যারামে চ্যালেঞ্জ দিয়েছে!` : `${challenge.name} challenged you to Carrom!`}
      </p>
      <Link href="/games/carrom" className="shrink-0 rounded-lg bg-red-600 px-3 py-2 text-[12.5px] font-bold text-white">
        {bn ? "খেলতে যান" : "Play now"}
      </Link>
      <button type="button" aria-label={bn ? "বন্ধ করুন" : "Close"} onClick={() => setClosedId(challenge.id)} className="shrink-0 cursor-pointer text-gray-500">
        <X size={16} />
      </button>
    </div>
  );
}
