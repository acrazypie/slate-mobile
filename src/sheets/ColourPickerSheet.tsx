// Adds a shift colour without the system colour picker: a fixed grid of hues in
// three tones. Tapping a chip previews it; Save returns it to the shift form,
// which keeps it in Settings as a custom colour.

import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18n';
import { Sheet } from '../ui/Sheet';
import { haptics } from '../native/platform';

const HUES = 12;
const TONES = [0.35, 0.55, 0.75]; // lightness of each row

/** HSL to a #RRGGBB string. */
export function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

const GRID = TONES.flatMap((l) => Array.from({ length: HUES }, (_, i) => hslToHex((i * 360) / HUES, 0.7, l)));

export function ColourPickerSheet({ open, onSave, onClose }: { open: boolean; onSave: (hex: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState(GRID[HUES * 1 + 2]);

  useEffect(() => {
    if (open) setChosen(GRID[HUES * 1 + 2]);
  }, [open]);

  return (
    <Sheet open={open} onClose={onClose} title={t.colourPicker.title} compact>
      <div className="pad-x stack">
        <div className="colour-preview" style={{ ['--c' as string]: chosen }} aria-hidden="true" />
        <div className="colour-grid" role="radiogroup" aria-label={t.colourPicker.title}>
          {GRID.map((hex) => (
            <button
              key={hex}
              type="button"
              role="radio"
              aria-checked={hex === chosen}
              aria-label={hex}
              className={`colour-chip${hex === chosen ? ' sel' : ''}`}
              style={{ ['--c' as string]: hex }}
              onClick={() => {
                haptics.tick();
                setChosen(hex);
              }}
            />
          ))}
        </div>
        <p className="note">{t.colourPicker.hint}</p>
        <button
          type="button"
          className="btn btn--wide"
          onClick={() => {
            haptics.light();
            onSave(chosen);
          }}
        >
          {t.colourPicker.save}
        </button>
      </div>
    </Sheet>
  );
}
