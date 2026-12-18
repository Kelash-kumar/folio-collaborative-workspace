import { useLayoutEffect, useState, createContext, useContext } from "react";
import { Monitor, Sun, Moon, Check, RotateCcw, ChevronDown } from "lucide-react";
import { fonts } from "../config";
import "./appearance.css";

const modes = { Light: Sun, Dark: Moon, System: Monitor };
const accents = {
  Forest: ["#176850", "#89daba"],
  Ocean: ["#2061ab", "#92c6ff"],
  Violet: ["#7250b6", "#c6adff"],
  Rose: ["#b4446b", "#ffacca"],
  Amber: ["#a6501c", "#ffb78a"],
};
const sizes = [14, 15, 16, 17, 18, 20, 22];
type Preferences = {
  mode: keyof typeof modes;
  accent: keyof typeof accents;
  font: string;
  size: number;
};
const defaults: Preferences = {
  mode: "Light",
  accent: "Forest",
  font: "Inter",
  size: 16,
};
const key = "folioAppearance";
function read(): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!value)
      return {
        ...defaults,
        mode: localStorage.folioTheme === "dark" ? "Dark" : "Light",
      };
    return {
      mode: Object.hasOwn(modes, value.mode) ? value.mode : defaults.mode,
      accent: Object.hasOwn(accents, value.accent) ? value.accent : defaults.accent,
      font: Object.hasOwn(fonts, value.font) ? value.font : defaults.font,
      size: sizes.includes(value.size) ? value.size : defaults.size,
    };
  } catch {
    return defaults;
  }
}
export const Typography = createContext(defaults.font);
export function useAppearance() {
  const [prefs, set] = useState(read);
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const dark = prefs.mode === "System" ? systemDark : prefs.mode === "Dark";
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(media.matches);
    const storage = (event: StorageEvent) => {
      if (event.key === key) set(read());
    };
    media.addEventListener("change", sync);
    window.addEventListener("storage", storage);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", storage);
    };
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    const [base, highlight] = accents[prefs.accent];
    root.style.setProperty("--base", base);
    root.style.setProperty("--highlight", highlight);
    root.style.setProperty("--body-font", fonts[prefs.font as keyof typeof fonts]);
    root.style.setProperty("--body-size", prefs.size + "px");
    localStorage.setItem(key, JSON.stringify(prefs));
  }, [dark, prefs]);
  return {
    prefs,
    dark,
    update: (patch: Partial<Preferences>) => set((prev) => ({ ...prev, ...patch })),
  };
}

export function FontOptions() {
  return (
    <>
      {Object.entries(fonts).map(([name, stack]) => (
        <option key={name} style={{ fontFamily: stack }} value={name}>
          {name}
        </option>
      ))}
    </>
  );
}
export function FontPicker({
  value,
  onChange,
  heading,
}: {
  value: string;
  onChange: (name: string) => void;
  heading: boolean;
}) {
  const defaultFont = useContext(Typography);
  return (
    <label className="select font-picker" title="Font family">
      <select aria-label="Font family" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Default · {heading ? "Source Serif" : defaultFont}</option>
        <FontOptions />
      </select>
      <ChevronDown />
    </label>
  );
}
export function Settings({
  prefs,
  update,
  close,
}: {
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  close: () => void;
}) {
  return (
    <div className="preferences">
      <h3>Appearance</h3>
      <div className="modes">
        {(Object.keys(modes) as Preferences["mode"][]).map((mode) => {
          const Icon = modes[mode];
          return (
            <button key={mode} aria-pressed={prefs.mode === mode} onClick={() => update({ mode })}>
              <span className={"sample " + mode}>
                <i />
                <i />
                <i />
              </span>
              <span>
                <Icon />
                {mode}
              </span>
            </button>
          );
        })}
      </div>
      <div className="palette">
        <h3>Accent color</h3>
        {Object.entries(accents).map(([name, [color]]) => (
          <button
            aria-label={name}
            title={name}
            key={name}
            style={{ background: color }}
            aria-pressed={prefs.accent === name}
            onClick={() => update({ accent: name as Preferences["accent"] })}
          >
            {prefs.accent === name && <Check />}
          </button>
        ))}
      </div>
      <div className="type-options">
        <label>
          Default body font
          <select
            aria-label="Default body font"
            value={prefs.font}
            onChange={(e) => update({ font: e.target.value })}
          >
            <FontOptions />
          </select>
        </label>
        <label>
          Size
          <select
            aria-label="Size"
            value={prefs.size}
            onChange={(e) => update({ size: Number(e.target.value) })}
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {n} px
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="preview">The quick brown fox jumps over the lazy dog.</div>
      <p>Applies across Folio in this browser. Text with its own font keeps its formatting.</p>
      <div className="actions">
        <button onClick={() => update(defaults)}>
          <RotateCcw />
          Reset defaults
        </button>
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </div>
  );
}
