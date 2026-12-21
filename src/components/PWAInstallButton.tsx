import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ label }: { label: string }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="cursor-pointer rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
      >
        ⬇ {label}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="cursor-pointer rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
        >
          {label}
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-xl border border-teal-400/35 bg-[#0e1f27] p-5 text-slate-100 shadow-2xl">
              <h3 className="text-base font-bold">iPhone / iPad</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Choose <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full cursor-pointer rounded-lg bg-teal-500 py-2 text-xs font-bold text-slate-950"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
