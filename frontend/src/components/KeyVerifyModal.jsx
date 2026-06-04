import React from 'react';

/**
 * Out-of-band key verification — compare fingerprints like Signal/WhatsApp safety numbers.
 */
export default function KeyVerifyModal({ fingerprint, username, onClose }) {
  if (!fingerprint) return null;

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
    `SECURECHAT-KEY:${fingerprint}`
  )}`;

  return (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-gray-900 border-2 border-cyan-700 rounded-xl max-w-md w-full p-6 shadow-lg shadow-cyan-900/30"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-cyan-400 font-mono text-sm tracking-widest uppercase mb-1">Identity Verification</h3>
        <p className="text-xs font-mono text-gray-500 mb-4">
          Scan with a partner device to confirm you are talking to the real <span className="text-gray-300">{username}</span>.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 items-center">
          <img src={qrUrl} alt="Key fingerprint QR" className="rounded border border-gray-700 bg-white p-2" />
          <div className="flex-1 w-full">
            <p className="text-[10px] font-mono text-gray-600 uppercase mb-1">SHA-256 fingerprint</p>
            <p className="text-xs font-mono text-green-400 break-all leading-relaxed select-all">{fingerprint}</p>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(fingerprint)}
              className="mt-3 text-xs font-mono px-3 py-1 border border-gray-600 text-gray-400 hover:border-cyan-600 hover:text-cyan-400"
            >
              Copy fingerprint
            </button>
          </div>
        </div>

        <p className="text-[10px] font-mono text-gray-600 mt-4 leading-relaxed">
          If fingerprints match on both devices, there is no MITM on your public keys.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-2 border border-cyan-800 text-cyan-500 font-mono text-xs uppercase hover:bg-cyan-950"
        >
          Verified — Close
        </button>
      </div>
    </div>
  );
}
