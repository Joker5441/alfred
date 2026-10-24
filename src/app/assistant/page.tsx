"use client";

import { Trash2 } from "lucide-react";
import { ChatThread, Composer } from "@/components/alfred/chat";
import { AlfredOrb } from "@/components/alfred/orb";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/primitives";
import { useChat } from "@/store/chat-store";

/** The full-page conversation with Alfred. */
export default function AssistantPage() {
  const { messages, clear } = useChat();
  return (
    <div className="mx-auto flex h-[calc(100dvh-7rem)] max-w-3xl flex-col lg:h-[calc(100dvh-8rem)]">
      <div className="flex items-center gap-3 pb-4">
        <AlfredOrb size={34} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[20px] font-semibold tracking-tight text-fg">Alfred</h1>
          <p className="text-[12.5px] text-muted">Your chief of staff. Answers come from Alfred&apos;s data; important actions need your confirmation.</p>
        </div>
        <DemoBadge label="Demo assistant" className="hidden sm:inline-flex" />
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clear}>
            <Trash2 /> Clear
          </Button>
        )}
      </div>
      <div className="scroll-thin card min-h-0 flex-1 overflow-y-auto">
        <ChatThread large />
      </div>
      <div className="pt-3">
        <Composer autoFocus placeholder="Ask Alfred, or press the microphone and speak…" />
        <p className="mt-2 text-center text-[11.5px] text-muted">The demo assistant follows rules rather than using an AI service, so it understands a defined set of requests. It will tell you when it can&apos;t help.</p>
      </div>
    </div>
  );
}
