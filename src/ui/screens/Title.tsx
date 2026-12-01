import { useEffect, useRef, useState } from "react";
import { PageFrame } from "../components/PageFrame.tsx";
import { go, notify, setGame, store, useStore } from "../store/store.ts";
import {
  listPacks,
  listSlots,
  readSlot,
  storePack,
  type SaveMeta,
  type SlotId,
} from "../store/persistence.ts";
import { importSave } from "../../engine/save/save.ts";
import { parsePack } from "../../engine/pack/schema.ts";

type Status = "loading" | "ready" | "error";

const SLOT_LABEL: Record<SlotId, string> = {
  auto: "Autosave",
  slot1: "Slot 1",
  slot2: "Slot 2",
  slot3: "Slot 3",
};

export function Title() {
  const [status, setStatus] = useState<Status>("loading");
  const [slots, setSlots] = useState<Partial<Record<SlotId, SaveMeta>>>({});
  const [packs, setPacks] = useState<{ id: string; name: string }[]>([]);
  const saveInput = useRef<HTMLInputElement>(null);
  const packInput = useRef<HTMLInputElement>(null);
  const calm = useStore((s) => s.calm);

  const refresh = () => {
    Promise.all([listSlots(), listPacks()])
      .then(([s, p]) => {
        setSlots(s);
        setPacks(p);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  };
  useEffect(refresh, []);

  const load = async (slot: SlotId) => {
    const state = await readSlot(slot);
    if (!state) return notify("That save slot is empty.", "error");
    setGame(state);
    go(state.phase === "seasonEnd" ? 690 : 100);
  };

  const onSaveFile = async (file: File | undefined) => {
    if (!file) return;
    const res = importSave(await file.text());
    if (!res.ok) return notify(res.error, "error");
    setGame(res.state);
    notify("Save imported.");
    go(100);
  };

  const onPackFile = async (file: File | undefined) => {
    if (!file) return;
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      return notify("That file isn't a data pack (not valid JSON).", "error");
    }
    const res = parsePack(json);
    if (!res.ok) return notify(`That data pack is invalid: ${res.errors[0]}`, "error");
    await storePack(res.pack);
    notify(`Data pack "${res.pack.name}" is ready. Choose it when you start a new career.`);
    refresh();
  };

  const toggleCalm = () => {
    const next = !calm;
    localStorage.setItem("terrace-calm", next ? "1" : "0");
    store.set({ calm: next });
  };

  const continueSlot = slots.auto;

  return (
    <PageFrame
      page={1}
      title="Terrace"
      keys={[
        { label: "Import save", onSelect: () => saveInput.current?.click() },
        { label: "Load data pack", onSelect: () => packInput.current?.click() },
        { label: calm ? "Bright screen" : "Calm screen", onSelect: toggleCalm },
        continueSlot
          ? { label: "Continue", onSelect: () => void load("auto") }
          : { label: "New career", onSelect: () => go(2) },
      ]}
    >
      <p className="prose">
        A football management game. Take a small club through a Premier League season, shape how
        they play, develop your players and manage the people behind the shirts.
      </p>

      <h2>Careers</h2>
      {status === "loading" && <p className="dim">Searching for saved careers…</p>}
      {status === "error" && (
        <p className="c-red">
          ! Saved games can't be read in this browser (storage is blocked). You can still play, but
          progress won't be kept.
        </p>
      )}
      {status === "ready" && (
        <ul className="plain">
          {(Object.keys(SLOT_LABEL) as SlotId[]).map((slot) => {
            const meta = slots[slot];
            return (
              <li key={slot}>
                {meta ? (
                  <button type="button" className="btn" onClick={() => void load(slot)}>
                    {SLOT_LABEL[slot].padEnd(9, " ")} {meta.manager}, {meta.club}, {meta.season}{" "}
                    week {meta.week}
                  </button>
                ) : (
                  <span className="dim" style={{ paddingLeft: "1ch" }}>
                    {SLOT_LABEL[slot].padEnd(9, " ")} empty
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p>
        <button type="button" className="btn primary" onClick={() => go(2)}>
          Start a new career
        </button>
      </p>

      <h2>Data packs</h2>
      <ul className="plain">
        <li>
          <span className="c-cyan">Built in</span> Fictional league (2025/26)
        </li>
        {packs.map((p) => (
          <li key={p.id}>
            <span className="c-cyan">Loaded</span> {p.name}
          </li>
        ))}
      </ul>
      <p className="dim prose">
        To play with real 2025/26 squads, build the local pack with <code>npm run pack:real</code>{" "}
        and load the file here. It stays on your computer.
      </p>

      <h2>About</h2>
      <p className="prose dim">
        Player attributes are game ratings generated from a few public facts. They are not real
        assessments of real players. Fonts: Bedstead (public domain) and Atkinson Hyperlegible Mono
        (SIL OFL).
      </p>

      <input
        ref={saveInput}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Import a save file"
        onChange={(e) => void onSaveFile(e.target.files?.[0])}
      />
      <input
        ref={packInput}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Load a data pack file"
        onChange={(e) => void onPackFile(e.target.files?.[0])}
      />
    </PageFrame>
  );
}
