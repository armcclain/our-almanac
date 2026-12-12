import { useEffect, useState } from 'react';

/** Two-step delete (no window.confirm — blocked in some embedded webviews). */
export function ConfirmButton({ label, confirmLabel = 'Tap again to delete', onConfirm, className = 'btn danger', style }: {
  label: string; confirmLabel?: string; onConfirm: () => void; className?: string; style?: React.CSSProperties;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button className={className} style={style} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? confirmLabel : label}
    </button>
  );
}
