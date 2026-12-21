"use client";

import { Fragment, type ReactNode } from "react";
import { splitFeedMarkdown, splitRichText, type FeedMdPart } from "@/lib/feed-links";

type Props = {
  body: string;
  onOpenProfile?: (userId: string, anchor: HTMLElement) => void;
};

export function FeedMarkdown({ body, onOpenProfile }: Props) {
  function mentionNode(value: string, key: string | number) {
    if (!onOpenProfile) return <span className="feed-mention" key={key}>{value}</span>;
    return <button type="button" className="feed-mention" key={key} aria-label={`Ver perfil de ${value}`} onClick={async event => {
      event.preventDefault();
      event.stopPropagation();
      const anchor = event.currentTarget;
      const handle = value.slice(1);
      try {
        const response = await fetch(`/api/users/search?q=${encodeURIComponent(handle)}&exact=1`);
        if (!response.ok) return;
        const result = await response.json() as { users: { id: string; handle: string | null }[] };
        const user = result.users.find(entry => entry.handle?.toLowerCase() === handle.toLowerCase()) ?? result.users[0];
        if (user) onOpenProfile(user.id, anchor);
      } catch {
        /* ignore lookup failures */
      }
    }}>{value}</button>;
  }

  function renderRich(parts: ReturnType<typeof splitRichText>, keyPrefix: string): ReactNode[] {
    return parts.map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      if (part.type === "mention") return mentionNode(part.value, key);
      if (part.type === "url") {
        return <a key={key} className="feed-link" href={part.href} target="_blank" rel="noopener noreferrer" onClick={event => event.stopPropagation()}>{part.value}</a>;
      }
      return <Fragment key={key}>{part.value}</Fragment>;
    });
  }

  function renderMarkdown(parts: FeedMdPart[]): ReactNode[] {
    return parts.map((part, index) => {
      if (part.type === "mention") return mentionNode(part.value, index);
      if (part.type === "url") {
        return <a key={index} className="feed-link" href={part.href} target="_blank" rel="noopener noreferrer" onClick={event => event.stopPropagation()}>{part.value}</a>;
      }
      if (part.type === "code") return <code className="feed-md-code" key={index}>{part.value}</code>;
      if (part.type === "strong") {
        return <strong className="feed-md-strong" key={index}>{renderRich(splitRichText(part.value), `s${index}`)}</strong>;
      }
      if (part.type === "em") {
        return <em className="feed-md-em" key={index}>{renderRich(splitRichText(part.value), `e${index}`)}</em>;
      }
      if (part.type === "strike") {
        return <s className="feed-md-strike" key={index}>{renderRich(splitRichText(part.value), `k${index}`)}</s>;
      }
      return <Fragment key={index}>{part.value}</Fragment>;
    });
  }

  return <>{renderMarkdown(splitFeedMarkdown(body))}</>;
}
