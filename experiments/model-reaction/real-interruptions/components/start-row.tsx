import { type ReactNode, useState } from "react";
import { describeDuration, type Pace, secondsPerRound } from "@/lib/series";
import { Button } from "./button";

type Props = {
  rounds: number;
  chats: number;
  pace: Pace;
  /** When nothing can be played yet. */
  hint: string;
  isRunning: boolean;
  onStart: (name: string) => void;
  children?: ReactNode;
};

/** The end of both forms: the name of the run, how long it takes, and Start. */
export function StartRow({ rounds, chats, pace, hint, isRunning, onStart, children }: Props) {
  const [name, setName] = useState("");

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3.5">
      <input
        aria-label="Name of the run"
        placeholder="Name of the run"
        className="min-h-8 w-60 rounded-md border border-line bg-page px-3"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      {children}
      <Button
        disabled={chats === 0 || isRunning}
        className="font-semibold"
        onClick={() => {
          onStart(name.trim());
          setName("");
        }}
      >
        Start
      </Button>
      <p>
        {chats === 0
          ? hint
          : `${chats} chats in ${rounds} rounds, about ${describeDuration(rounds * secondsPerRound(pace))}. The settings cannot change after the start.`}
      </p>
    </div>
  );
}
