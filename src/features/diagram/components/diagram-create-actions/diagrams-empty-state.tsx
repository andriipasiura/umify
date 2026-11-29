'use client';

import { AiMark } from '@/components/icons/ai-mark';

import { CreateDiagramCard } from '../create-diagram-card';
import { CreateDialogs, useCreateDialogs } from './create-dialogs';

const HEADING = 'Create your first diagram';
const GENERATE_TITLE = 'Generate with AI';
const GENERATE_SUBTITLE = 'Describe your system and get a draft diagram to edit';

export const DiagramsEmptyState = () => {
  const { open, openCreate, openGenerate, close } = useCreateDialogs();

  return (
    <section className="flex flex-col items-center gap-4 py-8">
      <h2 className="text-muted-foreground text-sm font-medium">{HEADING}</h2>
      <div className="grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
        <CreateDiagramCard onClick={openCreate} />
        <CreateDiagramCard
          onClick={openGenerate}
          title={GENERATE_TITLE}
          subtitle={GENERATE_SUBTITLE}
          icon={<AiMark className="text-primary size-5" />}
        />
      </div>
      <CreateDialogs open={open} onClose={close} />
    </section>
  );
};
