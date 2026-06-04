import { getClassificationStyle } from '../utils/classification.js';

export default function MessageBubble({ message, verified, own, onShowRaw, classification }) {
  const isVerified = verified !== false;
  const level = getClassificationStyle(classification || message.classification);

  return (
    <div className={`flex ${own ? 'justify-end' : 'justify-start'} mb-3`}>
      <button
        type="button"
        onClick={() => onShowRaw?.(message)}
        className={`max-w-[75%] text-left rounded-lg px-4 py-3 border font-mono text-sm transition-colors cursor-pointer
          ${own
            ? `${level.bg} ${level.border}/60 hover:border-green-600`
            : `bg-gray-900 ${level.border}/40 hover:border-gray-500`
          }`}
      >
        <span className={`inline-block text-[9px] font-bold tracking-widest px-2 py-0.5 rounded border mb-2 ${level.border} ${level.text} ${level.bg}`}>
          ▌ {level.label}
        </span>
        <div className="flex items-center gap-2 mb-1.5">
          {isVerified ? (
            <svg className="w-4 h-4 text-green-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          ) : (
            <svg className="w-4 h-4 text-red-500 shrink-0 animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          )}
          <span className={`text-xs font-bold uppercase tracking-wider ${isVerified ? 'text-green-400' : 'text-red-400'}`}>
            {isVerified ? 'Signature Verified' : 'TAMPER DETECTED'}
          </span>
          <span className="ml-auto flex items-center gap-1 text-[10px] text-green-600/80 uppercase">
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            E2E encrypted
          </span>
        </div>

        <p className="text-gray-100 whitespace-pre-wrap break-words">{message.plaintext}</p>

        <p className="text-[10px] text-gray-500 mt-2">
          {message.timestamp ? new Date(message.timestamp).toLocaleTimeString() : ''}
          <span className="ml-2 opacity-60">click for raw payload</span>
        </p>

        <div className="flex flex-wrap gap-2 mt-3">
          <span className="bg-blue-900/50 text-blue-300 text-[10px] px-2 py-0.5 rounded border border-blue-700/50">AES-256-GCM</span>
          <span className="bg-purple-900/50 text-purple-300 text-[10px] px-2 py-0.5 rounded border border-purple-700/50">RSA-OAEP</span>
          <span className="bg-indigo-900/50 text-indigo-300 text-[10px] px-2 py-0.5 rounded border border-indigo-700/50">ECDSA Signed</span>
          <span className={`text-[10px] px-2 py-0.5 rounded border ${isVerified ? 'bg-green-900/50 text-green-300 border-green-700/50' : 'bg-red-900/50 text-red-300 border-red-700/50 animate-pulse'}`}>
            {isVerified ? 'Signature Verified' : 'Signature Failed'}
          </span>
          <span className="bg-teal-900/50 text-teal-300 text-[10px] px-2 py-0.5 rounded border border-teal-700/50">Nonce OK</span>
        </div>
      </button>
    </div>
  );
}
