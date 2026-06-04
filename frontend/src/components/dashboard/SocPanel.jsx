import React from 'react';

/**
 * Consistent SOC panel wrapper with title and optional help text.
 */
export default function SocPanel({ title, subtitle, help, children, className = '' }) {
  return (
    <section
      className={`bg-gray-900/60 border border-gray-800 rounded-xl overflow-hidden ${className}`}
    >
      <header className="px-4 py-3 border-b border-gray-800/80 bg-black/30">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-gray-100 tracking-wide">{title}</h2>
            {subtitle && (
              <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{subtitle}</p>
            )}
          </div>
        </div>
        {help && (
          <p className="text-[11px] text-cyan-800/90 mt-2 leading-relaxed border-l-2 border-cyan-900 pl-2">
            {help}
          </p>
        )}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}
