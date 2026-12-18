import { useState } from "react";
import { Check, ImagePlus, Images, Trash2 } from "lucide-react";
import { covers } from "../config";
import { Modal } from "./ui";

type Props = {
  value: number;
  editable: boolean;
  onChange: (id: number) => void;
};
export function PageCover({ value, editable, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const current = covers[value - 1];
  function pick(next: number) {
    if (next !== value) onChange(next);
    setOpen(false);
  }
  if (!editable && !current) return null;
  return (
    <div className={current ? "page-cover" : "page-cover no-cover"}>
      {current && <img className="cover" alt="" src={current.src} />}
      {editable && (
        <button className="cover-button" onClick={() => setOpen(true)}>
          {current ? (
            <>
              <Images />
              Change cover
            </>
          ) : (
            <>
              <ImagePlus />
              Add cover
            </>
          )}
        </button>
      )}
      {open && (
        <Modal title="Page cover" close={() => setOpen(false)}>
          <div className="cover-grid">
            {covers.map(({ src, name }, i) => (
              <button key={src} aria-pressed={i + 1 === value} onClick={() => pick(i + 1)}>
                <img alt="" src={src} />
                <span>
                  {name}
                  {i + 1 === value && <Check />}
                </span>
              </button>
            ))}
          </div>
          {current && (
            <button className="remove-cover" onClick={() => pick(0)}>
              <Trash2 />
              Remove cover
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
