import { useEffect } from "react";
import { PageFrame } from "../components/PageFrame.tsx";
import { DataTable } from "../components/DataTable.tsx";
import { back, go, run, store, useStore } from "../store/store.ts";
import { answerEvent, markRead } from "../../engine/game/commands.ts";
import type { InboxItem } from "../../engine/model/types.ts";
import { continueWeek } from "../actions.ts";

const KIND_LABEL: Record<InboxItem["kind"], string> = {
  event: "Club news",
  news: "News",
  training: "Training",
  board: "Board",
  finance: "Finance",
  match: "Result",
  manager: "You",
};

function needsDecision(item: InboxItem, pendingIds: Set<string>): boolean {
  return !!item.eventId && pendingIds.has(item.eventId) && !item.chosen;
}

export function Inbox() {
  const game = useStore((s) => s.game)!;
  const pending = new Set(
    game.events.filter((e) => e.status === "awaitingChoice").map((e) => e.id),
  );
  const items = [...game.inbox].sort(
    (a, b) => Number(needsDecision(b, pending)) - Number(needsDecision(a, pending)),
  );
  const firstPending = items.find((i) => needsDecision(i, pending));

  return (
    <PageFrame
      page={110}
      title="Inbox"
      keys={[
        { label: "Home 100", onSelect: () => go(100) },
        firstPending ? { label: "Next decision", onSelect: () => go(111, firstPending.id) } : null,
        null,
        { label: "Continue", onSelect: () => continueWeek(game) },
      ]}
    >
      {items.length === 0 ? (
        <p>No messages. Your staff will report here after training.</p>
      ) : (
        <DataTable
          caption="Inbox messages, decisions first"
          rows={items}
          rowKey={(i) => i.id}
          onOpen={(i) => go(111, i.id)}
          rowClass={(i) => (needsDecision(i, pending) ? undefined : i.read ? "dim" : undefined)}
          columns={[
            {
              key: "mark",
              label: "",
              render: (i) =>
                needsDecision(i, pending) ? (
                  <span className="c-magenta" title="Needs your decision">
                    ?
                  </span>
                ) : !i.read ? (
                  <span className="c-cyan" title="Unread">
                    •
                  </span>
                ) : (
                  ""
                ),
            },
            { key: "week", label: "Wk", title: "Week", num: true, render: (i) => i.week },
            { key: "kind", label: "Type", render: (i) => KIND_LABEL[i.kind] },
            {
              key: "title",
              label: "Subject",
              render: (i) => (
                <span className={needsDecision(i, pending) ? "c-magenta" : "c-white"}>
                  {i.title}
                </span>
              ),
            },
          ]}
        />
      )}
    </PageFrame>
  );
}

export function InboxItemPage() {
  const game = useStore((s) => s.game)!;
  const id = useStore((s) => s.route.param);
  const item = game.inbox.find((i) => i.id === id);
  const event = item?.eventId ? game.events.find((e) => e.id === item.eventId) : undefined;
  const awaiting = event?.status === "awaitingChoice";

  useEffect(() => {
    if (item && !item.read && !awaiting) {
      const r = markRead(store.get().game!, item.id);
      if (r.ok) store.set({ game: r.state });
    }
  }, [item, awaiting]);

  const choose = (choiceId: string) => {
    if (!item?.eventId) return;
    run(answerEvent(game, item.eventId, choiceId));
  };

  // 1–3 picks a choice.
  useEffect(() => {
    if (!awaiting || !item?.choices) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      const c = item.choices?.[Number(e.key) - 1];
      if (c) {
        e.preventDefault();
        e.stopPropagation();
        choose(c.id);
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  });

  if (!item) {
    return (
      <PageFrame
        page={111}
        title="Inbox"
        keys={[
          { label: "Back", onSelect: back },
          null,
          null,
          { label: "Inbox 110", onSelect: () => go(110) },
        ]}
      >
        <p>That message is no longer in your inbox.</p>
      </PageFrame>
    );
  }

  return (
    <PageFrame
      page={111}
      title="Inbox"
      keys={[
        { label: "Inbox 110", onSelect: () => go(110) },
        { label: "Home 100", onSelect: () => go(100) },
        null,
        { label: "Continue", onSelect: () => continueWeek(game), disabled: awaiting },
      ]}
    >
      <p className={awaiting ? "c-magenta" : "dim"}>
        {awaiting ? "Needs your decision" : `Week ${item.week}`}
      </p>
      <h2>{item.title}</h2>
      <div className="prose">
        {item.body.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      {item.choices && awaiting && (
        <ul className="plain">
          {item.choices.map((c, i) => (
            <li key={c.id}>
              <button type="button" className="btn" onClick={() => choose(c.id)}>
                <span className="c-yellow">{i + 1}</span> {c.label.padEnd(44, " ")}
                <span className="dim">{c.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {item.choices && awaiting && (
        <p className="dim">Press 1–{item.choices.length}, or click a choice.</p>
      )}
      {item.chosen && item.choices && (
        <>
          <p>
            You chose:{" "}
            <span className="c-cyan">{item.choices.find((c) => c.id === item.chosen)?.label}</span>
          </p>
          {item.outcome?.map((o, i) => (
            <p key={i} className="c-green prose">
              {o}
            </p>
          ))}
        </>
      )}
    </PageFrame>
  );
}
