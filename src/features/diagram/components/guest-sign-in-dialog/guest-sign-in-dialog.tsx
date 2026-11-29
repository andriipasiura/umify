import { type ReactNode } from 'react';

import { UmifyLogo } from '@/components/icons/umify-logo';
import { PrivacyPolicyNotice } from '@/components/privacy-policy-notice';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const TITLE = 'Save your diagram';
const DESCRIPTION = 'Sign in to keep it in your account and edit it anytime.';

type GuestSignInDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

export const GuestSignInDialog = ({ open, onOpenChange, children }: GuestSignInDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="gap-6 p-8">
      <DialogHeader className="items-center gap-5 text-center">
        <UmifyLogo className="mb-2.5 h-7" />
        <div className="flex flex-col gap-2">
          <DialogTitle className="text-xl leading-tight font-semibold tracking-tight">
            {TITLE}
          </DialogTitle>
          <DialogDescription className="max-w-xs text-balance">{DESCRIPTION}</DialogDescription>
        </div>
      </DialogHeader>
      <div className="flex flex-col gap-3">
        {children}
        <PrivacyPolicyNotice terms="By signing in, you agree to the" className="mt-2" />
      </div>
    </DialogContent>
  </Dialog>
);
