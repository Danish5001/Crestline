import React, { useState } from 'react';
import { X, CloudUpload, Copy, Check, Link2 } from 'lucide-react';
import { encodeLevelCode, LevelData } from '../game/types';

interface PublishModalProps {
  level: LevelData;
  signedIn: boolean;
  onSignIn: () => void;
  onPublish: (description: string, isPublic: boolean) => Promise<void>;
  onClose: () => void;
  onCopyToast: (msg: string) => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  level,
  signedIn,
  onSignIn,
  onPublish,
  onClose,
  onCopyToast,
}) => {
  const [description, setDescription] = useState(level.description || '');
  const [isPublic, setIsPublic] = useState(level.isPublic !== false);
  const [busy, setBusy] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const shareCode = encodeLevelCode(level);
  const shareUrl = `${window.location.origin}${window.location.pathname}?level=${encodeURIComponent(shareCode)}`;

  const copy = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      onCopyToast(kind === 'link' ? 'Share link copied.' : 'Level code copied.');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      onCopyToast('Copy failed.');
    }
  };

  const handlePublish = async () => {
    setBusy(true);
    try {
      await onPublish(description, isPublic);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-lg bg-[#0f172a] border border-slate-700/80 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h2 className="font-display text-xl font-bold text-slate-100">Share & Publish</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Instant Share Link & Code */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">Instant Share Link & Code</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void copy(shareUrl, 'link')}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
              >
                {copiedType === 'link' ? <Check className="w-4 h-4 text-emerald-400" /> : <Link2 className="w-4 h-4" />}
                <span>Copy Share URL</span>
              </button>
              <button
                type="button"
                onClick={() => void copy(shareCode, 'code')}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
              >
                {copiedType === 'code' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>Copy Level Code</span>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 space-y-3">
            <div className="text-xs font-semibold text-slate-300">Publish to Community Library</div>
            {!signedIn ? (
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                <p className="text-xs text-slate-400">
                  Sign in with Google to publish levels to the shared cloud library and track likes.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Sign In with Google
                </button>
              </div>
            ) : (
              <>
                <div className="text-xs text-slate-400">
                  Publishing <span className="text-slate-100 font-semibold">{level.title}</span> · {level.gemCount} gems · {level.starCount} stars
                </div>
                <textarea
                  rows={2}
                  maxLength={140}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description for other players..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                />
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>Visible to all players in Community Library</span>
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePublish()}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-sm font-bold cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>{busy ? 'Publishing...' : 'Publish Level'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
