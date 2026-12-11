import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({
  title,
  open,
  onClose,
  closeLabel = 'Close place details',
  closeDisabled = false,
  children,
}) {
  const dialogRef = useRef(null);
  const headingId = useId();

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    const returnFocus = document.activeElement;
    dialog.showModal();

    return () => {
      dialog.close();
      if (returnFocus?.isConnected) returnFocus.focus();
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        if (!closeDisabled) onClose();
      }}
    >
      <div className="modal-heading">
        <h2 id={headingId}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          disabled={closeDisabled}
          aria-label={closeLabel}
        >
          <X aria-hidden="true" size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
