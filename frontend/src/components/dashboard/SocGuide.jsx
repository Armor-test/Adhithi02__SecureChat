import React, { useState } from 'react';

const STEPS = [
  {
    n: 1,
    title: 'Overview',
    text: 'See who is online on the global session map and summary stats.',
  },
  {
    n: 2,
    title: 'Threats',
    text: 'Review charts and the alert feed when something suspicious happens.',
  },
  {
    n: 3,
    title: 'Traffic',
    text: 'Watch encrypted packets move when users chat.',
  },
  {
    n: 4,
    title: 'Security lab',
    text: 'Run full crypto demo (6 attacks) — then open Threats for charts and the alert feed.',
  },
];

export default function SocGuide() {
  const [open, setOpen] = useState(true);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-cyan-600 hover:text-cyan-400 border border-cyan-900 rounded px-3 py-1.5 bg-cyan-950/30"
      >
        Show quick guide
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-cyan-900/50 bg-cyan-950/20 p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-medium text-cyan-400">How to use this dashboard</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-gray-500 hover:text-gray-300"
        >
          Hide
        </button>
      </div>
      <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {STEPS.map((s) => (
          <li key={s.n} className="flex gap-2 text-xs text-gray-400 leading-relaxed">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-cyan-900/50 text-cyan-400 flex items-center justify-center font-bold text-[11px]">
              {s.n}
            </span>
            <span>
              <strong className="text-gray-300 block mb-0.5">{s.title}</strong>
              {s.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
