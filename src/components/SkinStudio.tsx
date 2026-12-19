import React, { useEffect, useRef, useState } from 'react';
import { X, Save, Trash2, Check, Sparkles } from 'lucide-react';
import {
  ARCHETYPE_OPTIONS,
  HEADGEAR_OPTIONS,
  SKIN_PALETTE_SWATCHES,
  SKIN_PRESETS,
  TRAIL_OPTIONS,
  VISOR_OPTIONS,
} from '../game/constants';
import { drawCharacter } from '../game/skinRenderer';
import { SavedSkin, SkinConfig } from '../game/types';

interface SkinStudioProps {
  activeSkin: SkinConfig;
  savedSkins: SavedSkin[];
  displayName: string;
  onDisplayNameChange: (name: string) => void;
  onChangeSkin: (skin: SkinConfig) => void;
  onSaveSkin: (name: string, skin: SkinConfig) => Promise<void>;
  onDeleteSkin: (id: string) => Promise<void>;
  onClose: () => void;
}

export const SkinStudio: React.FC<SkinStudioProps> = ({
  activeSkin,
  savedSkins,
  displayName,
  onDisplayNameChange,
  onChangeSkin,
  onSaveSkin,
  onDeleteSkin,
  onClose,
}) => {
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const [previewAnim, setPreviewAnim] = useState<'idle' | 'run' | 'jump' | 'dash'>('run');
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const render = (ts: number) => {
      const t = (ts - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 280;
      const h = 230;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Clean studio backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#17233b');
      grad.addColorStop(1, '#0b1220');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle pedestal disc
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h - 42, 68, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const jumpOffset = previewAnim === 'jump' ? Math.abs(Math.sin(t * 3.8)) * 28 : 0;
      drawCharacter(ctx, {
        x: w / 2,
        y: h - 44 - jumpOffset,
        facing: 1,
        anim: previewAnim,
        time: t,
        skin: activeSkin,
        scale: 2.35,
      });

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [activeSkin, previewAnim]);

  const handleSave = async () => {
    const label = saveName.trim() || `${activeSkin.archetype} look`;
    setSaving(true);
    try {
      await onSaveSkin(label, activeSkin);
      setSaveName('');
    } finally {
      setSaving(false);
    }
  };

  const renderColorRow = (label: string, key: keyof Pick<SkinConfig, 'primaryColor' | 'secondaryColor' | 'visorColor' | 'accentColor'>) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono-num text-slate-400 uppercase">{activeSkin[key]}</span>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        {SKIN_PALETTE_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onChangeSkin({ ...activeSkin, [key]: hex })}
            className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
              activeSkin[key].toLowerCase() === hex.toLowerCase()
                ? 'border-white scale-110 ring-1 ring-amber-400'
                : 'border-slate-700 hover:scale-105'
            }`}
            style={{ backgroundColor: hex }}
            aria-label={`${label} ${hex}`}
          />
        ))}
        <input
          type="color"
          value={activeSkin[key]}
          onChange={(e) => onChangeSkin({ ...activeSkin, [key]: e.target.value })}
          className="w-6 h-6 rounded border border-slate-600 bg-transparent cursor-pointer p-0"
          title="Custom color"
        />
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0f172a] border border-slate-700/80 rounded-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-100">Skin Studio</h2>
            <p className="text-xs text-slate-400">Customize your runner and sync it live in multiplayer rooms.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
          {/* Left: Live HD Preview */}
          <div className="md:col-span-5 flex flex-col gap-4">
            <div className="rounded-xl overflow-hidden border border-slate-700/80 bg-[#0b1220] flex flex-col items-center">
              <canvas ref={previewRef} className="w-[280px] h-[230px]" />
              <div className="w-full flex items-center justify-center gap-1 p-2.5 bg-slate-900/90 border-t border-slate-800">
                {(['idle', 'run', 'jump', 'dash'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setPreviewAnim(a)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      previewAnim === a ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Player Name (Multiplayer)</label>
              <input
                type="text"
                maxLength={20}
                value={displayName}
                onChange={(e) => onDisplayNameChange(e.target.value)}
                placeholder="Runner"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Save custom skin */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={28}
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Name this look..."
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            {/* Presets */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">Presets</div>
              <div className="grid grid-cols-3 gap-1.5">
                {SKIN_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => onChangeSkin({ ...p.skin })}
                    className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/70 text-[11px] font-medium text-slate-200 truncate cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Saved custom skins */}
            {savedSkins.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">Saved Closet</div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {savedSkins.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onChangeSkin({
                            archetype: s.archetype,
                            primaryColor: s.primaryColor,
                            secondaryColor: s.secondaryColor,
                            visorColor: s.visorColor,
                            accentColor: s.accentColor,
                            headgear: s.headgear,
                            trail: s.trail,
                            visorStyle: s.visorStyle,
                          })
                        }
                        className="flex items-center gap-2 text-xs text-slate-200 hover:text-amber-300 truncate cursor-pointer"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-slate-600 shrink-0"
                          style={{ backgroundColor: s.primaryColor }}
                        />
                        <span className="truncate">{s.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteSkin(s.id)}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        aria-label="Delete saved skin"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Customization Controls */}
          <div className="md:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Character Body</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {ARCHETYPE_OPTIONS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onChangeSkin({ ...activeSkin, archetype: o.id })}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      activeSkin.archetype === o.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 text-slate-200 border-slate-700/70 hover:bg-slate-800'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Headgear</div>
              <div className="grid grid-cols-4 gap-1.5">
                {HEADGEAR_OPTIONS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onChangeSkin({ ...activeSkin, headgear: o.id })}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      activeSkin.headgear === o.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 text-slate-200 border-slate-700/70 hover:bg-slate-800'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">Back / Trail</div>
                <div className="flex flex-wrap gap-1.5">
                  {TRAIL_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onChangeSkin({ ...activeSkin, trail: o.id })}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        activeSkin.trail === o.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-200 border-slate-700/70 hover:bg-slate-800'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">Eyes / Visor</div>
                <div className="flex flex-wrap gap-1.5">
                  {VISOR_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onChangeSkin({ ...activeSkin, visorStyle: o.id })}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        activeSkin.visorStyle === o.id
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-200 border-slate-700/70 hover:bg-slate-800'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-800">
              {renderColorRow('Primary Color', 'primaryColor')}
              {renderColorRow('Secondary / Trim', 'secondaryColor')}
              {renderColorRow('Accent / Scarf / Hat', 'accentColor')}
              {renderColorRow('Visor / Eye Glow', 'visorColor')}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const pick = SKIN_PRESETS[Math.floor(Math.random() * SKIN_PRESETS.length)].skin;
                  const rand = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
                  onChangeSkin({
                    ...pick,
                    primaryColor: rand(SKIN_PALETTE_SWATCHES),
                    accentColor: rand(SKIN_PALETTE_SWATCHES),
                    visorColor: rand(SKIN_PALETTE_SWATCHES),
                  });
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Randomize</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Done</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
