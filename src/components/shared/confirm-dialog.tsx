"use client";

import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Подтвердите действие",
  description = "Это действие нельзя отменить.",
  confirmLabel = "Подтвердить",
  danger,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="mb-6 text-sm text-ink/60">{description}</p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={loading}>
          Отмена
        </Button>
        <Button
          variant={danger ? "danger" : "lime"}
          onClick={() => void onConfirm()}
          disabled={loading}
        >
          {loading ? "…" : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
