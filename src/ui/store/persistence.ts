/**
 * IndexedDB persistence (docs/ARCHITECTURE.md §10): an autosave slot, three manual slots and
 * imported data packs (so new careers work offline with a locally built real pack).
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { GameState } from "../../engine/model/types.ts";
import type { DataPack } from "../../engine/pack/schema.ts";

export type SlotId = "auto" | "slot1" | "slot2" | "slot3";
export const SLOTS: SlotId[] = ["auto", "slot1", "slot2", "slot3"];

export interface SaveMeta {
  manager: string;
  club: string;
  season: string;
  week: number;
  updatedAt: string;
}

interface SaveRecord {
  slot: SlotId;
  meta: SaveMeta;
  state: GameState;
}

interface PackRecord {
  id: string;
  name: string;
  pack: DataPack;
}

interface TerraceDB extends DBSchema {
  saves: { key: SlotId; value: SaveRecord };
  packs: { key: string; value: PackRecord };
}

let dbPromise: Promise<IDBPDatabase<TerraceDB>> | null = null;

function db(): Promise<IDBPDatabase<TerraceDB>> {
  dbPromise ??= openDB<TerraceDB>("terrace", 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("saves"))
        database.createObjectStore("saves", { keyPath: "slot" });
      if (!database.objectStoreNames.contains("packs"))
        database.createObjectStore("packs", { keyPath: "id" });
    },
  });
  return dbPromise;
}

export function metaOf(state: GameState): SaveMeta {
  return {
    manager: state.manager.name,
    club: state.clubs[state.manager.clubId]?.name ?? "",
    season: state.season.label,
    week: Math.min(state.week, 38),
    updatedAt: new Date().toISOString(),
  };
}

export async function writeSlot(slot: SlotId, state: GameState): Promise<void> {
  await (await db()).put("saves", { slot, meta: metaOf(state), state });
}

export async function readSlot(slot: SlotId): Promise<GameState | null> {
  const record = await (await db()).get("saves", slot);
  return record?.state ?? null;
}

export async function listSlots(): Promise<Partial<Record<SlotId, SaveMeta>>> {
  const all = await (await db()).getAll("saves");
  return Object.fromEntries(all.map((r) => [r.slot, r.meta]));
}

export async function deleteSlot(slot: SlotId): Promise<void> {
  await (await db()).delete("saves", slot);
}

export async function storePack(pack: DataPack): Promise<void> {
  await (await db()).put("packs", { id: pack.id, name: pack.name, pack });
}

export async function listPacks(): Promise<{ id: string; name: string }[]> {
  const all = await (await db()).getAll("packs");
  return all.map((p) => ({ id: p.id, name: p.name }));
}

export async function readPack(id: string): Promise<DataPack | null> {
  return (await (await db()).get("packs", id))?.pack ?? null;
}
