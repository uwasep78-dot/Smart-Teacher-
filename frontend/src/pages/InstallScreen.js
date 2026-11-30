import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Share,
  ShieldCheck,
  Zap,
  BarChart3,
  Users,
  X,
} from 'lucide-react';
import { useInstall } from '../context/InstallContext';

const features = [
  { icon: Zap, title: 'Quick', subtitle: 'Access' },
  { icon: ShieldCheck, title: 'Secure', subtitle: '& Reliable' },
  { icon: BarChart3, title: 'Easy', subtitle: 'Management' },
  { icon: Users, title: 'For Teachers', subtitle: '& Administrators' },
];

export default function InstallScreen() {
  const navigate = useNavigate();
  const { installed, canPrompt, promptInstall, recheck, checking, platform } = useInstall();
  const [busy, setBusy] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  const handleAction = useCallback(async () => {
    if (installed) {
      navigate('/login');
      return;
    }

    setBusy(true);
    setShowInstructions(false);
    if (canPrompt) {
      const outcome = await promptInstall();
      if (outcome === 'dismissed') setShowInstructions(true);
    } else {
      setShowInstructions(true);
    }
    setBusy(false);
  }, [installed, canPrompt, promptInstall, navigate]);

  const Steps = () => (
    platform === 'ios' ? (
      <ol className="space-y-3 text-sm text-slate-700">
        <li>1. Open this site in <strong>Safari</strong>.</li>
        <li className="flex items-center gap-1.5">2. Tap <Share className="w-4 h-4" /> <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.</li>
        <li>3. Confirm <strong>Add</strong>, then launch Smart Attendance.</li>
      </ol>
    ) : (
      <ol className="space-y-3 text-sm text-slate-700">
        <li>1. Use <strong>Chrome</strong> or <strong>Edge</strong>.</li>
        <li>2. Open the browser menu and choose <strong>Install app</strong>.</li>
        <li>3. Confirm <strong>Install</strong>, then launch Smart Attendance.</li>
      </ol>
    )
  );

  return (
    <main className="landing-shell">
      <div className="landing-sky" aria-hidden="true">
        <div className="landing-cloud landing-cloud-one" />
        <div className="landing-cloud landing-cloud-two" />
        <div className="landing-tree landing-tree-left" />
        <div className="landing-tree landing-tree-right" />
      </div>

      <header className="landing-header">
        <div className="landing-brand">
          <img src="/logo.png" alt="" className="landing-brand-logo" />
          <div className="landing-brand-copy">
            <strong>Smart Teacher<br />Attendance System</strong>
            <span><em>Attend <b>·</b> Manage <b>·</b> Excel</em></span>
          </div>
        </div>
        <div className="landing-trust">
          <ShieldCheck className="w-5 h-5" />
          <span>Secure <b>•</b> Reliable <b>•</b> Modern</span>
        </div>
      </header>

      <section className="landing-content">
        <div className="landing-copy">
          <h1>
            Welcome to
            <span>
              <b>Smart</b> <strong>Attendance</strong>
            </span>
          </h1>

          <p className="landing-description">
            Install our application for a faster,<br />
            smarter and easier attendance experience.
          </p>

          <button
            type="button"
            onClick={handleAction}
            disabled={busy}
            className="landing-install-button"
          >
            {installed ? <ExternalLink className="w-8 h-8" /> : <Download className="w-9 h-9" />}
            <span className="landing-install-divider" />
            <span>{busy ? 'Please wait...' : installed ? 'OPEN APP' : 'INSTALL APP'}</span>
            {!installed && <ArrowRight className="landing-install-arrow" />}
          </button>

          <p className="landing-click-copy">
            {installed
              ? 'The app is installed. Open it to access the system.'
              : 'Click to install the application on your device.'}
          </p>
        </div>

        <div className="landing-visual" aria-label="Smart Attendance application preview">
          <div className="landing-school">
            <div className="landing-school-sign">BETTER EDUCATION<br />A BRIGHTER FUTURE</div>
            <div className="landing-school-roof" />
            <div className="landing-school-windows">
              {Array.from({ length: 8 }).map((_, index) => <span key={index} />)}
            </div>
          </div>

          <div className="landing-teacher">
            <div className="landing-teacher-head">
              <div className="landing-teacher-hair" />
              <div className="landing-teacher-glasses" />
              <div className="landing-teacher-smile" />
            </div>
            <div className="landing-teacher-body">
              <div className="landing-teacher-shirt" />
              <div className="landing-teacher-arm" />
              <div className="landing-teacher-hand">☝</div>
              <div className="landing-tablet" />
            </div>
          </div>

          {installed && (
            <div className="landing-open-card">
              <CheckCircle2 className="w-6 h-6" />
              <span>App ready<br /><b>to open</b></span>
            </div>
          )}
        </div>
      </section>

      <section className="landing-feature-strip">
        {features.map((feature) => (
          <div className="landing-feature" key={feature.title}>
            <span className="landing-feature-icon"><feature.icon /></span>
            <p>{feature.title}<br /><strong>{feature.subtitle}</strong></p>
          </div>
        ))}
      </section>

      <footer className="landing-footer">
        <img src="/logo.png" alt="" />
        <span>Smart Teacher Attendance System</span>
        <i />
        <strong>Empowering Education Through Technology</strong>
      </footer>

      {showInstructions && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="absolute right-4 top-4 p-1 text-slate-400 hover:text-slate-700"
              aria-label="Close installation instructions"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="pr-8 text-lg font-bold text-slate-900">Install Smart Attendance</h2>
            <div className="mt-5"><Steps /></div>
            <button
              type="button"
              onClick={async () => {
                await recheck();
                setShowInstructions(false);
              }}
              disabled={checking}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking...' : 'I have installed the app'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
