import { createContext, useContext, useState, type ReactNode } from 'react';

interface Settings {
  theme: 'light' | 'dark' | 'system' | 'high-contrast';
  titleLanguage: 'en' | 'romaji' | 'native';
  autoplay: boolean;
  hideFromCompare: boolean;
  hideAdult: boolean;
  hideSequels: boolean;
  hideInList: boolean;
}

const defaultSettings: Settings = {
  theme: 'system',
  titleLanguage: 'en',
  autoplay: false,
  hideFromCompare: false,
  hideAdult: false,
  hideSequels: false,
  hideInList: false,
};

type SettingsContextType = Settings & {
  settings: Settings;
  updateSettings: (updates: Partial<Settings>) => void;
};

const SettingsContext = createContext<SettingsContextType | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const saved = localStorage.getItem('settings');
      return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
    } catch {
      return defaultSettings;
    }
  });

  const updateSettings = (updates: Partial<Settings>) => {
    const next = { ...settings, ...updates };
    setSettings(next);
    localStorage.setItem('settings', JSON.stringify(next));
  };

  return (
    <SettingsContext.Provider value={{ ...settings, settings, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
