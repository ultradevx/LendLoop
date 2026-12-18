"use client";

import { Button, Notice } from "@/components/ui";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start">
      <Notice>This page couldn&apos;t be loaded.</Notice>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
