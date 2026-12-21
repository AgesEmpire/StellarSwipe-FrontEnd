"use client";

import { MessageCircle, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AvatarImage } from "@/components/AvatarImage";

export interface MatchUser {
  name: string;
  avatarUrl?: string | null;
}

export interface MatchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The signed-in user */
  currentUser: MatchUser;
  /** The user who mutually matched with the signed-in user */
  matchedUser: MatchUser;
  /** Called when the user chooses "Send Message" */
  onSendMessage: () => void;
  /** Called when the user chooses "Keep Swiping" */
  onKeepSwiping: () => void;
}

/**
 * MatchModal — celebratory dialog shown after a mutual like.
 *
 * Displays both avatars and names, with two actions:
 *  - Send Message: hands off to the caller's messaging flow
 *  - Keep Swiping: dismisses the modal and returns to the deck
 *
 * Presentational only: the caller decides when a match has occurred.
 */
export function MatchModal({
  open,
  onOpenChange,
  currentUser,
  matchedUser,
  onSendMessage,
  onKeepSwiping,
}: MatchModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader className="items-center sm:text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/15">
            <Sparkles className="h-6 w-6 text-primary" aria-hidden="true" />
          </span>
          <DialogTitle>It&apos;s a match!</DialogTitle>
          <DialogDescription>
            You and {matchedUser.name} liked each other.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-4 py-2">
          <div className="flex flex-col items-center gap-2">
            <AvatarImage
              src={currentUser.avatarUrl}
              name={currentUser.name}
              size={80}
            />
            <span className="max-w-[8rem] truncate text-sm font-medium">
              {currentUser.name}
            </span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <AvatarImage
              src={matchedUser.avatarUrl}
              name={matchedUser.name}
              size={80}
            />
            <span className="max-w-[8rem] truncate text-sm font-medium">
              {matchedUser.name}
            </span>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
          <Button className="w-full" onClick={onSendMessage}>
            <MessageCircle className="mr-2 h-4 w-4" aria-hidden="true" />
            Send Message
          </Button>
          <Button variant="outline" className="w-full" onClick={onKeepSwiping}>
            Keep Swiping
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
