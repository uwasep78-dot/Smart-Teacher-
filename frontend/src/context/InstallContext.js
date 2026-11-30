import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const CONFIRMED_KEY = 'sta.installConfirmed';

const isStandaloneMode = () => {
  if (typeof window === 'undefined') return false;
  try {
    return window.matchMedia('(display-mode: standalone)').matches
      || window.matchMedia('(display-mode: fullscreen)').matches
      || window.matchMedia('(display-mode: minimal-ui)').matches
      || window.matchMedia('(display-mode: window-controls-overlay)').matches
      || window.navigator.standalone === true;
  } catch (error) {
    return false;
  }
};

const readConfirmed = () => {
  try {
    return window.localStorage.getItem(CONFIRMED_KEY) === 'true';
  } catch (error) {
    return false;
  }
};

const writeConfirmed = () => {
  try {
    window.localStorage.setItem(CONFIRMED_KEY, 'true');
  } catch (error) { /* storage unavailable */ }
};

const isIos = () => {
  const ua = window.navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports itself as Macintosh
  return /Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1;
};

const isAndroid = () => /Android/i.test(window.navigator.userAgent || '');

const InstallContext = createContext(null);

export const InstallProvider = ({ children }) => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => isStandaloneMode() || readConfirmed());
  const [checking, setChecking] = useState(false);

  const markInstalled = useCallback(() => {
    writeConfirmed();
    setInstalled(true);
    setDeferredPrompt(null);
  }, []);

  useEffect(() => {
    if (isStandaloneMode()) markInstalled();

    const handlePrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const handleInstalled = () => markInstalled();

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);

    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = () => {
      if (isStandaloneMode()) markInstalled();
    };
    if (standaloneQuery.addEventListener) {
      standaloneQuery.addEventListener('change', handleDisplayChange);
    } else if (standaloneQuery.addListener) {
      standaloneQuery.addListener(handleDisplayChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
      if (standaloneQuery.removeEventListener) {
        standaloneQuery.removeEventListener('change', handleDisplayChange);
      } else if (standaloneQuery.removeListener) {
        standaloneQuery.removeListener(handleDisplayChange);
      }
    };
  }, [markInstalled]);

  const promptInstall = async () => {
    if (!deferredPrompt) return 'unavailable';

    let outcome = 'dismissed';
    try {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      outcome = choice?.outcome || 'dismissed';
    } catch (error) {
      outcome = 'dismissed';
    }
    setDeferredPrompt(null);

    if (outcome === 'accepted') {
      markInstalled();
    }
    return outcome;
  };

  const recheck = async () => {
    setChecking(true);
    try {
      if (isStandaloneMode()) {
        markInstalled();
        return true;
      }
      if (navigator.getInstalledRelatedApps) {
        const apps = await navigator.getInstalledRelatedApps();
        if (Array.isArray(apps) && apps.length > 0) {
          markInstalled();
          return true;
        }
      }
    } catch (error) {
      // Browser does not expose installed-app information
    } finally {
      setChecking(false);
    }
    return isStandaloneMode() || readConfirmed();
  };

  const value = {
    installed,
    checking,
    canPrompt: !!deferredPrompt,
    platform: isIos() ? 'ios' : isAndroid() ? 'android' : 'desktop',
    promptInstall,
    recheck,
    markInstalled,
  };

  return (
    <InstallContext.Provider value={value}>
      {children}
    </InstallContext.Provider>
  );
};

export const useInstall = () => {
  const context = useContext(InstallContext);
  if (!context) {
    throw new Error('useInstall must be used within an InstallProvider');
  }
  return context;
};
