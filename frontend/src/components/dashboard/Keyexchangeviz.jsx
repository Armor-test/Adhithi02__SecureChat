import React, { useEffect, useState } from 'react';
import socket from '../../socket';

const STEPS = [
    { id: 1, label: 'User A — Plaintext Message', color: '#22d3ee', side: 'left' },
    { id: 2, label: 'AES-256-GCM Encryption', color: '#22d3ee', side: 'left' },
    { id: 3, label: 'AES Key wrapped with RSA-OAEP', color: '#a78bfa', side: 'left' },
    { id: 4, label: 'Packet signed via ECDSA', color: '#a78bfa', side: 'center' },
    { id: 5, label: '🔒 Encrypted Packet in Transit', color: '#f59e0b', side: 'center' },
    { id: 6, label: 'User B decrypts AES key (RSA private)', color: '#4ade80', side: 'right' },
    { id: 7, label: 'Message decrypted + signature verified', color: '#4ade80', side: 'right' },
];

export default function KeyExchangeViz({ embedded = false }) {
    const [activeStep, setActiveStep] = useState(0);
    const [packetX, setPacketX] = useState(0); // 0→100 percent

    useEffect(() => {
        const interval = setInterval(() => {
            setActiveStep(prev => {
                if (prev === 5) return 5; // wait for actual packet
                if (prev >= 6) return 0;
                return prev + 1;
            });
        }, 900);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const onPacket = () => {
            setActiveStep(6); // Step 7: Message decrypted
            setTimeout(() => setActiveStep(0), 3000);
        };
        socket.on('packet:logged', onPacket);
        return () => socket.off('packet:logged', onPacket);
    }, []);

    // Packet travels on step 4 (index 4 = step 5)
    useEffect(() => {
        if (activeStep === 4) setPacketX(0);
        if (activeStep === 5) setPacketX(50);
        if (activeStep === 6) setPacketX(100);
    }, [activeStep]);

    return (
        <div className="flex flex-col h-full">
            {!embedded && (
              <div className="mb-4">
                <h2 className="text-xs font-mono tracking-widest text-gray-400 uppercase">Key Exchange Flow</h2>
                <p className="text-xs font-mono text-gray-600 mt-1">End-to-end encryption visualization</p>
              </div>
            )}

            {/* Animated packet transit bar */}
            <div className="relative bg-gray-900/60 border border-gray-800 rounded mb-4 h-10 overflow-hidden">
                <div className="absolute inset-0 flex items-center px-4">
                    <span className="text-xs font-mono text-gray-700">USER A</span>
                    <div className="flex-1 border-t border-dashed border-gray-800 mx-3" />
                    <span className="text-xs font-mono text-gray-700">USER B</span>
                </div>
                {/* Moving packet */}
                {activeStep >= 4 && activeStep <= 6 && (
                    <div
                        className="absolute top-1/2 -translate-y-1/2 transition-all duration-700 ease-in-out"
                        style={{ left: `calc(${packetX}% - 28px)` }}
                    >
                        <div className="bg-amber-500/20 border border-amber-600 rounded px-2 py-0.5 text-xs font-mono text-amber-400 whitespace-nowrap">
                            🔒 PKT
                        </div>
                    </div>
                )}
            </div>

            {/* Steps */}
            <div className="flex-1 overflow-y-auto space-y-1.5 custom-scroll">
                {STEPS.map((step, i) => {
                    const isActive = activeStep === i;
                    const isPast = activeStep > i;
                    return (
                        <div
                            key={step.id}
                            className={`flex items-center gap-3 px-3 py-2 rounded border transition-all duration-300 ${isActive
                                    ? 'bg-gray-800/80 border-gray-600 scale-[1.01]'
                                    : isPast
                                        ? 'bg-gray-900/30 border-gray-900 opacity-50'
                                        : 'bg-gray-900/30 border-gray-900 opacity-30'
                                }`}
                        >
                            <div
                                className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-mono font-bold transition-all duration-300"
                                style={{
                                    backgroundColor: isActive ? step.color + '33' : 'transparent',
                                    borderColor: isActive || isPast ? step.color : '#374151',
                                    borderWidth: 1,
                                    color: isActive || isPast ? step.color : '#4b5563',
                                }}
                            >
                                {isPast ? '✓' : step.id}
                            </div>
                            <span
                                className="text-xs font-mono"
                                style={{ color: isActive ? step.color : isPast ? step.color + '80' : '#4b5563' }}
                            >
                                {step.label}
                            </span>
                            {isActive && (
                                <span className="ml-auto flex-shrink-0">
                                    <span className="relative flex h-1.5 w-1.5">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: step.color }} />
                                        <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ backgroundColor: step.color }} />
                                    </span>
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}