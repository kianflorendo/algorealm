type Props = {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  pendingAssistance: boolean | null;
  onClose: () => void;
  onConfirm: () => void;
  onDialogClose: () => void;
};

export default function PowerGridDialog({
  dialogRef,
  pendingAssistance,
  onClose,
  onConfirm,
  onDialogClose,
}: Props) {
  return (
    <dialog
      ref={dialogRef}
      className="power-grid-confirm-dialog"
      aria-labelledby="power-grid-dialog-title"
      aria-describedby="power-grid-dialog-description"
      onClose={onDialogClose}
    >
      <div className="power-grid-dialog-heading">
        <span aria-hidden="true">&#x1F4A1;</span>
        <h2 id="power-grid-dialog-title">Change Hint Assistance?</h2>
      </div>
      <p id="power-grid-dialog-description">
        Turning Hint Assistance <strong>{pendingAssistance ? 'ON' : 'OFF'}</strong> will reset your current traversal progress, mistakes, and hints.
      </p>
      <p className="power-grid-dialog-note">Your selected traversal mode and tree size will stay the same.</p>
      <div className="power-grid-dialog-actions">
        <button type="button" className="action-button" autoFocus onClick={onClose}>Cancel</button>
        <button type="button" className="action-button primary" onClick={onConfirm}>Confirm &amp; Reset</button>
      </div>
    </dialog>
  );
}
