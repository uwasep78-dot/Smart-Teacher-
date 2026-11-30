import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

const isStandaloneMode = () => (
  window.matchMedia('(display-mode: standalone)').matches
  || window.navigator.standalone === true
);

export default function InstallApp() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(isStandaloneMode());
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const handlePrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowHelp(false);
    };
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (installed) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) {
      setShowHelp(true);
      return;
    }
    deferredPrompt.prompt();
    try {
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') setInstalled(true);
    } catch (error) { /* prompt dismissed */ }
    setDeferredPrompt(null);
  };

  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-primary-50 text-primary-800 hover:bg-primary-100 transition-colors"
      >
        <Download className="w-5 h-5" />
        <span className="text-sm font-medium">Install App</span>
      </button>

      {showHelp && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setShowHelp(false)} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
              <div className="flex items-start justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Install Smart Attendance</h3>
                <button onClick={() => setShowHelp(false)} className="p-1 text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-4 space-y-4 text-sm text-gray-700">
                {isIos ? (
                  <>
                    <p className="flex items-start gap-2">
                      <Share className="w-5 h-5 text-primary-600 flex-shrink-0" />
                      Open this site in Safari, tap the <strong>Share</strong> button, then choose <strong>Add to Home Screen</strong>.
                    </p>
                    <p>Launch it from your home screen for a full-screen app experience.</p>
                  </>
                ) : (
                  <>
                    <p>Open the browser menu (⋮ or ⋯) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                    <p>If the option is missing, make sure the app is served over HTTPS or localhost and reload the page.</p>
                  </>
                )}
                <p className="text-xs text-gray-500">Installation is available on Android, iOS, Windows, macOS and tablets. The app works offline for page browsing and queues attendance scans until verified.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
