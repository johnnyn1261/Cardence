import { useState } from 'react';

/**
 * Reusable confirmation dialog component with Promise-based API.
 * 
 * Usage:
 *   const [confirmDialog, showConfirm] = useConfirmDialog();
 *   // In an async handler:
 *   const confirmed = await showConfirm('Are you sure?', 'Delete');
 *   if (confirmed) { ... }
 *   // In JSX:
 *   <ConfirmModal dialog={confirmDialog} />
 */

/**
 * Custom hook that provides confirm dialog state and a showConfirm function.
 * @returns {[object|null, function]} Tuple of [dialogState, showConfirm]
 */
export function useConfirmDialog() {
  const [confirmDialog, setConfirmDialog] = useState(null);

  const showConfirm = (message, confirmText = 'Delete') =>
    new Promise((resolve) => {
      setConfirmDialog({
        message,
        confirmText,
        onConfirm: () => { setConfirmDialog(null); resolve(true); },
        onCancel: () => { setConfirmDialog(null); resolve(false); },
      });
    });

  return [confirmDialog, showConfirm];
}

/**
 * Confirm dialog modal component.
 * @param {{ dialog: object|null }} props
 */
export default function ConfirmModal({ dialog }) {
  if (!dialog) return null;

  return (
    <div
      className="confirm-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={dialog.onCancel}
    >
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="confirm-dialog__header">
          <h3 className="confirm-dialog__title" id="confirm-title">Are you sure?</h3>
          <p className="confirm-dialog__message">{dialog.message}</p>
        </div>
        <div className="confirm-dialog__actions">
          <button className="confirm-dialog__cancel" type="button" onClick={dialog.onCancel}>
            Cancel
          </button>
          <button className="confirm-dialog__confirm" type="button" onClick={dialog.onConfirm}>
            {dialog.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
