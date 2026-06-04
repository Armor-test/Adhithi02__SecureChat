import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { getOwnKeys, hasOwnKeys, getPublicKey } from '../crypto/keyStore.js';
import { ensureCryptoKeys } from '../services/cryptoSession.js';
import { keyFingerprint } from '../crypto/utils.js';
import { sendMessage, receiveMessage } from '../services/messageService.js';
import { connectSocket, disconnectSocket, setMessageHandler } from '../socket.js';
import MessageBubble from '../components/MessageBubble.jsx';
import CryptoDemo from '../components/CryptoDemo.jsx';
import LiveAttackDemo from '../components/LiveAttackDemo.jsx';
import KeyVerifyModal from '../components/KeyVerifyModal.jsx';
import { CLASSIFICATIONS } from '../utils/classification.js';

function RawPayloadModal({ message, onClose }) {
  if (!message) return null;
  const raw = message.raw || message;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-gray-900 border border-green-800 rounded-lg max-w-2xl w-full max-h-[80vh] overflow-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-green-400 font-mono uppercase text-sm mb-4">Raw Encrypted Payload</h3>
        <pre className="text-xs font-mono text-gray-400 whitespace-pre-wrap break-all">
          {JSON.stringify(
            {
              ciphertext: raw.ciphertext,
              iv: raw.iv,
              encryptedAESKey: raw.encryptedAESKey,
              signature: raw.signature,
              nonce: raw.nonce,
            },
            null,
            2
          )}
        </pre>
        <p className="text-xs text-gray-600 mt-4 font-mono">
          Server relays this blob — plaintext never transmitted.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 px-4 py-2 border border-gray-600 text-gray-400 text-xs font-mono uppercase hover:border-green-600"
        >
          Close
        </button>
      </div>
    </div>
  );
}

export default function ChatPage() {
  const { user, logout, unknownDevice, setUnknownDevice } = useAuth();
  const navigate = useNavigate();
  const [contacts, setContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [rawModal, setRawModal] = useState(null);
  const [fingerprint, setFingerprint] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [classification, setClassification] = useState('UNCLASSIFIED');
  const [showKeyVerify, setShowKeyVerify] = useState(false);
  const [contactTrust, setContactTrust] = useState(null);
  const [lastWirePayload, setLastWirePayload] = useState(null);
  const messagesEndRef = useRef(null);
  const selectedContactRef = useRef(null);

  useEffect(() => {
    selectedContactRef.current = selectedContact;
  }, [selectedContact]);

  const loadContacts = useCallback(async () => {
    try {
      const data = await api.getActiveUsers();
      const filtered = data.users.filter((u) => u.id !== user?.id);
      setContacts(filtered);
    } catch (err) {
      console.error(err);
    }
  }, [user?.id]);

  const loadMessages = useCallback(async (contactId) => {
    try {
      const data = await api.getMessages(contactId);
      const decrypted = await Promise.all(
        data.messages.map(async (msg) => {
          try {
            const result = await receiveMessage(msg);
            return {
              id: msg.id,
              ...result,
              own: msg.from === user?.id,
            };
          } catch {
            return {
              id: msg.id,
              plaintext: '[unable to decrypt — keys not in memory]',
              verified: false,
              from: msg.from,
              timestamp: msg.timestamp,
              own: msg.from === user?.id,
              raw: msg,
            };
          }
        })
      );
      setMessages(decrypted);
      const verifiedCount = decrypted.filter((m) => m.verified && !m.own).length;
      const totalInbound = decrypted.filter((m) => !m.own).length;
      setContactTrust(
        totalInbound === 0 ? null : Math.round((verifiedCount / totalInbound) * 100)
      );
    } catch (err) {
      console.error(err);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      navigate('/');
      return;
    }

    let cancelled = false;

    async function boot() {
      const hadKeys = hasOwnKeys();
      const keysReady = await ensureCryptoKeys();
      if (cancelled || !keysReady) return;

      if (!hadKeys && hasOwnKeys()) {
        toast('New encryption keys generated for this browser session', {
          icon: '🔐',
          duration: 5000,
        });
      }

      if (!hasOwnKeys()) {
        toast.error('Encryption keys unavailable — please log in again');
        navigate('/');
        return;
      }

      initFingerprint();
      loadContacts();
    }

    async function initFingerprint() {
      const pubB64 = getPublicKey();
      if (pubB64) {
        setFingerprint(await keyFingerprint(pubB64));
      }
    }
    boot();

    const socket = connectSocket({
      role: user?.role,
      onMessage: (msg) => {
        const active = selectedContactRef.current;
        if (active?.id === msg.from) {
          setMessages((prev) => [...prev, { ...msg, own: false }]);
        } else {
          toast.success('New encrypted message — select sender in contacts', {
            style: { background: '#052e16', color: '#86efac' },
          });
        }
        loadContacts();
      },
      onUnknownDevice: () => setUnknownDevice(true),
    });

    if (socket) {
      setSessionId(socket.id || 'connecting…');
      socket.on('connect', () => setSessionId(socket.id));
    }

    const interval = setInterval(loadContacts, 15000);

    return () => {
      cancelled = true;
      clearInterval(interval);
      disconnectSocket();
    };
  }, [user, navigate, loadContacts, setUnknownDevice]);

  useEffect(() => {
    setMessageHandler((msg) => {
      const active = selectedContactRef.current;
      if (active?.id === msg.from) {
        setMessages((prev) => [...prev, { ...msg, own: false }]);
      }
    });
  }, []);

  useEffect(() => {
    if (selectedContact) {
      loadMessages(selectedContact.id);
    }
  }, [selectedContact, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSend(e) {
    e.preventDefault();
    if (!draft.trim() || !selectedContact) return;

    setSending(true);
    try {
      const payload = await sendMessage(selectedContact.id, draft.trim(), classification);
      setLastWirePayload({
        to: selectedContact.id,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        encryptedAESKey: payload.encryptedAESKey,
        signature: payload.signature,
        nonce: payload.nonce,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          plaintext: draft.trim(),
          classification: payload.classification || classification,
          verified: true,
          from: user.id,
          timestamp: payload.timestamp,
          own: true,
          raw: payload,
        },
      ]);
      setDraft('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/', { replace: true, state: { loggedOut: true } });
  }

  return (
    <div className="h-screen bg-gray-950 flex flex-col">
      <Toaster position="top-right" />

      {unknownDevice && (
        <div className="bg-amber-950/80 border-b border-amber-700 px-4 py-2 flex items-center gap-2">
          <span className="text-amber-400 text-xs font-mono uppercase animate-pulse">
            ⚠ Unknown Device — Login from unrecognized fingerprint
          </span>
          <button
            type="button"
            onClick={() => setUnknownDevice(false)}
            className="ml-auto text-amber-600 text-xs font-mono hover:text-amber-400"
          >
            dismiss
          </button>
        </div>
      )}

      {/* Removed redundant ChatPage internal header — global navbar handles it */}

      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar — contacts */}
        <aside className="w-64 border-r border-gray-800 bg-gray-900/30 flex flex-col">
          <div className="p-3 border-b border-gray-800">
            <h2 className="text-xs font-mono text-green-600 uppercase tracking-widest">Active Contacts</h2>
          </div>
          <ul className="flex-1 overflow-y-auto">
            {contacts.length === 0 && (
              <li className="p-4 text-xs font-mono text-gray-600">No users online</li>
            )}
            {contacts.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedContact(c)}
                  className={`w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-gray-800/50 transition-colors
                    ${selectedContact?.id === c.id ? 'bg-green-950/30 border-l-2 border-green-500' : ''}`}
                >
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0" />
                  <div className="min-w-0">
                    <p className="font-mono text-sm text-gray-200 truncate">{c.username}</p>
                    <p className="text-[10px] font-mono text-gray-600 truncate">fp:{c.keyFingerprint}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* Center — message thread */}
        <main className="flex-1 flex flex-col min-w-0">
          {selectedContact ? (
            <>
              <div className="px-4 py-3 border-b border-gray-800 bg-gray-900/20 flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-sm text-green-400">{selectedContact.username}</p>
                  <p className="text-[10px] font-mono text-gray-600">E2E encrypted channel</p>
                </div>
                {contactTrust !== null && (
                  <span
                    className={`text-[10px] font-mono px-2 py-1 rounded border ${
                      contactTrust >= 100
                        ? 'border-green-700 text-green-400 bg-green-950/40'
                        : 'border-amber-700 text-amber-400 bg-amber-950/40'
                    }`}
                    title="Verified signature rate on inbound messages"
                  >
                    TRUST {contactTrust}%
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowKeyVerify(true)}
                  className="text-[10px] font-mono px-2 py-1 border border-cyan-800 text-cyan-500 rounded hover:bg-cyan-950"
                >
                  Verify keys
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    verified={msg.verified}
                    own={msg.own}
                    classification={msg.classification}
                    onShowRaw={setRawModal}
                  />
                ))}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-gray-800 flex flex-col gap-2">
                <div className="flex flex-wrap gap-1">
                  {CLASSIFICATIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setClassification(c.id)}
                      className={`text-[9px] font-mono px-2 py-0.5 rounded border tracking-wider ${
                        classification === c.id
                          ? `${c.border} ${c.text} ${c.bg}`
                          : 'border-gray-800 text-gray-600'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type encrypted message…"
                  className="flex-1 bg-gray-950 border border-gray-700 rounded px-4 py-2 font-mono text-sm focus:border-green-600 outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="px-6 py-2 bg-green-900/40 border border-green-700 text-green-400 font-mono text-xs uppercase hover:bg-green-900/60 disabled:opacity-50"
                >
                  Send
                </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-gray-600 font-mono text-sm">Select a contact to begin secure comms</p>
            </div>
          )}
        </main>

        {/* Right panel — session info + demo */}
        <aside className="w-80 border-l border-gray-800 bg-gray-900/30 overflow-y-auto p-4 space-y-4 hidden lg:block">
          <div className="border border-gray-800 rounded-lg p-4">
            <h3 className="text-xs font-mono text-green-600 uppercase tracking-widest mb-3">Session Info</h3>
            <dl className="space-y-2 font-mono text-xs">
              <div>
                <dt className="text-gray-600">Public Key Fingerprint</dt>
                <dd className="text-green-400 break-all">{fingerprint || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-600">Session ID</dt>
                <dd className="text-gray-400 break-all">{sessionId || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-600">User ID</dt>
                <dd className="text-gray-400 break-all">{user?.id}</dd>
              </div>
              <div>
                <dt className="text-gray-600">Keys in Memory</dt>
                <dd className={hasOwnKeys() ? 'text-green-400' : 'text-red-400'}>
                  {hasOwnKeys() ? 'YES — E2E active' : 'NO — register required'}
                </dd>
              </div>
            </dl>
          </div>

          <LiveAttackDemo
            recipientId={selectedContact?.id}
            recipientName={selectedContact?.username}
            lastPayload={lastWirePayload}
          />
          <CryptoDemo recipientId={selectedContact?.id} />
        </aside>
      </div>

      <RawPayloadModal message={rawModal} onClose={() => setRawModal(null)} />
      {showKeyVerify && (
        <KeyVerifyModal
          fingerprint={selectedContact?.keyFingerprint || fingerprint}
          username={selectedContact?.username || user?.username}
          onClose={() => setShowKeyVerify(false)}
        />
      )}
    </div>
  );
}
