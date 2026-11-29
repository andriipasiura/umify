'use client';

import { useCallback, useState } from 'react';

import { CreateDiagramModal } from '../create-diagram-modal';
import { GenerateDiagramDialog } from '../generate-diagram-dialog';

type OpenDialog = 'create' | 'generate' | null;

export const useCreateDialogs = () => {
  const [open, setOpen] = useState<OpenDialog>(null);

  return {
    open,
    openCreate: useCallback(() => setOpen('create'), []),
    openGenerate: useCallback(() => setOpen('generate'), []),
    close: useCallback(() => setOpen(null), []),
  };
};

type CreateDialogsProps = {
  open: OpenDialog;
  onClose: () => void;
};

export const CreateDialogs = ({ open, onClose }: CreateDialogsProps) => (
  <>
    <CreateDiagramModal open={open === 'create'} onOpenChange={(next) => !next && onClose()} />
    <GenerateDiagramDialog open={open === 'generate'} onOpenChange={(next) => !next && onClose()} />
  </>
);
