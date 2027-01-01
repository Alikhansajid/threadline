"use client";

import { useEffect, useState } from "react";

// Keep the controlled input immediate. Clearing must also dismiss a result popover immediately.
export function useSearch() {
  const [input, setInput] = useState("");
  const [settled, setSettled] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(input), 250);
    return () => clearTimeout(timer);
  }, [input]);
  return [input ? settled : "", setInput, input] as const;
}
