import { useState } from "react";
import { PageFrame } from "../components/PageFrame.tsx";
import { go, notify, setGame, store, useStore } from "../store/store.ts";
import { PAGE_INDEX } from "../pages.ts";
import { writeSlot, type SlotId } from "../store/persistence.ts";
import { exportSave } from "../../engine/save/save.ts";

export function Index() {
  const game = useStore((s) => s.game);
  const [busy, setBusy] = useState(false);
  const pages = PAGE_INDEX.filter((p) => !p.needsGame || game);

  const save = async (slot: SlotId) => {
    if (!game) return;
    setBusy(true);
    try {
      await writeSlot(slot, game);
      notify(`Game saved to ${slot.replace("slot", "slot ")}.`);
    } catch {
      notify("Saving failed. Try exporting the save to a file instead.", "error");
    } finally {
      setBusy(false);
    }
  };

  const exportFile = () => {
    if (!game) return;
    const blob = new Blob([exportSave(game)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `terrace-${game.manager.name.replace(/\W+/g, "-").toLowerCase()}-week${Math.min(game.week, 38)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Save exported. Keep the file somewhere safe.");
  };

  const quit = () => {
    setGame(null);
    store.set({ history: [] });
    go(1);
  };

  return (
    <PageFrame
      page={0}
      title="Index"
      keys={[
        game ? { label: "Export save", onSelect: exportFile } : null,
        game
          ? { label: "Save to slot 1", onSelect: () => void save("slot1"), disabled: busy }
          : null,
        game ? { label: "Quit to title", onSelect: quit } : null,
        game
          ? { label: "Home 100", onSelect: () => go(100) }
          : { label: "Title 001", onSelect: () => go(1) },
      ]}
    >
      <p className="dim">Type a page number at any time, or choose one below.</p>
      <ul className="plain">
        {pages.map((p) => (
          <li key={p.page}>
            <button type="button" className="btn" onClick={() => go(p.page)}>
              <span className="c-cyan">{String(p.page).padStart(3, "0")}</span> {p.title}
            </button>
          </li>
        ))}
      </ul>
      {game && (
        <>
          <h2>Save game</h2>
          <div className="row">
            {(["slot1", "slot2", "slot3"] as SlotId[]).map((slot) => (
              <button
                key={slot}
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void save(slot)}
              >
                Save to {slot.replace("slot", "slot ")}
              </button>
            ))}
          </div>
          <p className="dim">The game also saves itself automatically after every action.</p>
        </>
      )}
      <h2>Keys</h2>
      <ul className="plain dim">
        <li>Three digits: go to that page. 0: this index. Esc: back.</li>
        <li>F1–F4 or Shift+1–4: the coloured keys at the bottom.</li>
        <li>Tab, arrow keys and Enter move through tables and lists.</li>
      </ul>
    </PageFrame>
  );
}
