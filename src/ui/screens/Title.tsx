/**
 * Title screen (page 1): the opening scene.
 *
 * A floodlit stadium at night (the lights flicker on as the game loads), the Terrace wordmark,
 * and your ways in: continue the latest career, start a new one, load a saved slot, import a
 * save file or load a data pack (e.g. your local real-world pack).
 *
 * Saves and packs live in the browser's IndexedDB (ui/store/persistence.ts). This screen reads
 * them when it opens; loading a save puts it in the store (setGame) and moves to Home.
 */
import { useEffect, useRef, useState } from "react";
import { FolderOpen, Play, Plus, Upload } from "lucide-react";
import { go, notify, setGame } from "../store/store.ts";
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
import { setKeyHandlers } from "../components/keys.ts";
import { Toasts } from "../app/Toasts.tsx";

/** Loading state of the saved-career list. */
type Status = "loading" | "ready" | "error";

/** Friendly names for the save slots. */
const SLOT_LABEL: Record<SlotId, string> = {
  auto: "Autosave",
  slot1: "Slot 1",
  slot2: "Slot 2",
  slot3: "Slot 3",
};

/** The night stadium drawn behind the title. Pure decoration, so screen readers skip it. */
function TitleScene() {
  return (
    <svg
      className="title-scene"
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        {/* Sky fading from deep night to the floodlit haze above the stands. */}
        <linearGradient id="title-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B141C" />
          <stop offset="1" stopColor="#1D3447" />
        </linearGradient>
        {/* From transparent to the page colour, used to fade the bottom of the scene. */}
        <linearGradient id="title-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0F1820" stopOpacity="0" />
          <stop offset="1" stopColor="#0F1820" stopOpacity="1" />
        </linearGradient>
        {/* Soft glow around each floodlight. */}
        <radialGradient id="title-glow">
          <stop offset="0" stopColor="#FFF2CC" stopOpacity="0.6" />
          <stop offset="1" stopColor="#FFF2CC" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="420" fill="url(#title-sky)" />
      {/* Four floodlight towers; each flickers on with a slightly different delay. */}
      {[140, 420, 780, 1060].map((x, i) => (
        <g key={x} className="title-light" style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
          <circle cx={x} cy="70" r="130" fill="url(#title-glow)" />
          <rect x={x - 30} y="56" width="60" height="22" rx="3" fill="#FFF4D8" />
        </g>
      ))}
      {/* Tower poles. */}
      {[140, 420, 780, 1060].map((x) => (
        <rect key={`pole-${x}`} x={x - 3} y="78" width="6" height="200" fill="#1A2836" />
      ))}
      {/* The stand: three tiers of darker shapes. */}
      <path d="M0 300 L120 220 H1080 L1200 300 Z" fill="#162636" />
      <path d="M60 300 L150 245 H1050 L1140 300 Z" fill="#1C3043" />
      {/* Pitch with mown stripes. */}
      {Array.from({ length: 16 }, (_, i) => (
        <rect
          key={i}
          x={i * 75}
          y="300"
          width="75"
          height="120"
          fill={i % 2 === 0 ? "#1F6B43" : "#227149"}
        />
      ))}
      <path d="M0 306 H1200" stroke="#E8F3EA" strokeOpacity="0.55" strokeWidth="3" />
      {/* Fade the pitch into the page colour so the menu sits on solid ground. */}
      <rect y="250" width="1200" height="170" fill="url(#title-fade)" />
    </svg>
  );
}

export function Title() {
  // Saved careers and loaded data packs, read from the browser storage.
  const [status, setStatus] = useState<Status>("loading");
  const [slots, setSlots] = useState<Partial<Record<SlotId, SaveMeta>>>({});
  const [packs, setPacks] = useState<{ id: string; name: string }[]>([]);
  // Hidden file pickers, opened by the Import and Load pack buttons.
  const saveInput = useRef<HTMLInputElement>(null);
  const packInput = useRef<HTMLInputElement>(null);

  // Read the saves and packs (on open, and again after loading a pack).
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

  // Open a saved career from a slot.
  const load = async (slot: SlotId) => {
    const state = await readSlot(slot);
    if (!state) return notify("That save slot is empty.", "error");
    setGame(state);
    go(state.phase === "seasonEnd" ? 690 : 100);
  };

  // Import a save file you exported earlier (validated before anything changes).
  const onSaveFile = async (file: File | undefined) => {
    if (!file) return;
    const res = importSave(await file.text());
    if (!res.ok) return notify(res.error, "error");
    setGame(res.state);
    notify("Save imported.");
    go(100);
  };

  // Load a data pack file (e.g. data-local/real-2025-pack.json) into browser storage.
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

  // The latest autosave powers the big Continue button.
  const latest = slots.auto;

  // Keyboard shortcuts: F1 import, F2 load pack, F4 continue (or start a new career).
  useEffect(() => {
    setKeyHandlers([
      { label: "Import save", onSelect: () => saveInput.current?.click() },
      { label: "Load data pack", onSelect: () => packInput.current?.click() },
      null,
      latest
        ? { label: "Continue", onSelect: () => void load("auto") }
        : { label: "New career", onSelect: () => go(2) },
    ]);
    // The browser tab title.
    document.title = "Terrace";
    return () => setKeyHandlers([]);
  });

  return (
    <div className="title page-enter">
      <TitleScene />
      <div className="title__content">
        {/* Wordmark: the one place the type is allowed to be huge. */}
        <h1 className="title__wordmark">Terrace</h1>
        <p className="title__tagline">Football management under the floodlights</p>

        {/* Main actions. */}
        <div className="title__actions">
          {latest && (
            <button
              type="button"
              className="ui-btn ui-btn--primary title__continue"
              onClick={() => void load("auto")}
            >
              <Play size={20} aria-hidden="true" />
              Continue: {latest.club}, week {latest.week}
            </button>
          )}
          <button
            type="button"
            className={`ui-btn ${latest ? "ui-btn--secondary" : "ui-btn--primary"}`}
            onClick={() => go(2)}
          >
            <Plus size={18} aria-hidden="true" />
            Start a new career
          </button>
        </div>

        <div className="title__panels">
          {/* Saved careers. */}
          <section className="ui-card" aria-labelledby="saves-title">
            <h2 id="saves-title" className="eyebrow">
              Saved careers
            </h2>
            {status === "loading" && <p className="ui-muted">Looking for saved careers…</p>}
            {status === "error" && (
              <p className="title__error">
                This browser blocks saved games, so progress won't be kept. You can still play.
              </p>
            )}
            {status === "ready" && (
              <ul className="title__slots">
                {(Object.keys(SLOT_LABEL) as SlotId[]).map((slot) => {
                  const meta = slots[slot];
                  return (
                    <li key={slot}>
                      {meta ? (
                        <button
                          type="button"
                          className="title__slot"
                          onClick={() => void load(slot)}
                        >
                          <span className="eyebrow">{SLOT_LABEL[slot]}</span>
                          <span>
                            <strong>{meta.manager}</strong>, {meta.club}
                          </span>
                          <span className="ui-muted">
                            {meta.season} · week {meta.week}
                          </span>
                        </button>
                      ) : (
                        <span className="title__slot is-empty">
                          <span className="eyebrow">{SLOT_LABEL[slot]}</span>
                          <span className="ui-muted">Empty</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              onClick={() => saveInput.current?.click()}
            >
              <Upload size={16} aria-hidden="true" />
              Import a save file
            </button>
          </section>

          {/* Data packs. */}
          <section className="ui-card" aria-labelledby="packs-title">
            <h2 id="packs-title" className="eyebrow">
              Football worlds
            </h2>
            <ul className="title__packs">
              <li>
                <strong>Fictional league</strong>
                <span className="ui-muted">Built in · 20 clubs</span>
              </li>
              {packs.map((p) => (
                <li key={p.id}>
                  <strong>{p.name}</strong>
                  <span className="ui-muted">Loaded on this computer</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              onClick={() => packInput.current?.click()}
            >
              <FolderOpen size={16} aria-hidden="true" />
              Load a data pack
            </button>
            <p className="ui-muted">
              For real 2025/26 squads, build your local pack with <code>npm run pack:real</code> and
              load it here. It stays on your computer.
            </p>
          </section>
        </div>

        <p className="title__credits ui-muted">
          Player ratings are generated by Terrace from public facts and are not real assessments.
          Fonts: Barlow (SIL OFL), Bedstead (public domain). Icons: Lucide (ISC).
        </p>
      </div>

      {/* Hidden file pickers (opened by the buttons above). */}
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
      <Toasts />
    </div>
  );
}
