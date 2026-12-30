import type { Attachment } from "svelte/attachments";

export function clickOutside(handler: () => void): Attachment<HTMLElement> {
  return (node: HTMLElement) => {
    const handleClick = (event: MouseEvent) => {
      if (!node.contains(event.target as Node)) handler();
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  };
}
