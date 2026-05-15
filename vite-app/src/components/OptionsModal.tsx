import { useSettings } from '../lib/settings-context';

interface OptionsModalProps {
  onClose: () => void;
}

export default function OptionsModal({ onClose }: OptionsModalProps) {
  const { settings, updateSettings } = useSettings();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div
        className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold">Settings</h2>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-xl"
              aria-label="Close settings"
            >
              ×
            </button>
          </div>

          {/* Title language */}
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Title language</label>
            <select
              value={settings.titleLanguage}
              onChange={(e) => updateSettings({ titleLanguage: e.target.value as 'en' | 'romaji' | 'native' })}
              className="w-full px-3 py-1.5 text-sm border rounded"
            >
              <option value="romaji">Romaji</option>
              <option value="en">English</option>
              <option value="native">Native</option>
            </select>
          </div>

          {/* Theme */}
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1">Theme</label>
            <select
              value={settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as 'light' | 'dark' | 'system' | 'high-contrast' })}
              className="w-full px-3 py-1.5 text-sm border rounded"
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="high-contrast">High Contrast</option>
            </select>
          </div>

          {/* Autoplay trailer */}
          <div className="mb-4 flex items-center gap-2">
            <input
              type="checkbox"
              id="autoplay"
              checked={settings.autoplay}
              onChange={(e) => updateSettings({ autoplay: e.target.checked })}
            />
            <label htmlFor="autoplay" className="text-sm">Autoplay trailer in detail modal</label>
          </div>
        </div>
      </div>
    </div>
  );
}
