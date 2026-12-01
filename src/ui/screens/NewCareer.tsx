import { useEffect, useRef, useState } from "react";
import { PageFrame } from "../components/PageFrame.tsx";
import { go, notify, setGame } from "../store/store.ts";
import { listPacks, readPack } from "../store/persistence.ts";
import { parsePack, type DataPack } from "../../engine/pack/schema.ts";
import { QUESTIONS, type Answers } from "../../engine/manager/questionnaire.ts";
import {
  startingAttributes,
  startingReputation,
  cheaperBranches,
  BRANCH_LABELS,
  BASE_ATTR,
} from "../../engine/manager/manager.ts";
import { MANAGER_ATTRS, MANAGER_ATTR_LABELS, TIER_LABELS } from "../../engine/model/constants.ts";
import { clubChoices, newCareer } from "../../engine/game/setup.ts";
import { M } from "../../engine/finance/finance.ts";
import { objectiveFor } from "../../engine/finance/board.ts";

async function loadFictional(): Promise<DataPack> {
  const json = (await import("../../data/fictional-pack.json")).default;
  const res = parsePack(json);
  if (!res.ok) throw new Error(res.errors.join("; "));
  return res.pack;
}

function randomSeed(): string {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36)).join("");
}

const Q_COUNT = QUESTIONS.length;
// Steps: 0 name and pack · 1..7 questions · 8 summary · 9 sealed envelope · 10 club
const SUMMARY = Q_COUNT + 1;
const ENVELOPE = Q_COUNT + 2;

export function NewCareer() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [answers, setAnswers] = useState<Answers>({});
  const [packs, setPacks] = useState<{ id: string; name: string }[]>([]);
  const [packId, setPackId] = useState("fictional");
  const [loaded, setLoaded] = useState<{ id: string; pack: DataPack | null; error: string | null }>(
    { id: "", pack: null, error: null },
  );
  const pack = loaded.id === packId ? loaded.pack : null;
  const loadError = loaded.id === packId ? loaded.error : null;
  const nameRef = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    listPacks()
      .then(setPacks)
      .catch(() => setPacks([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load =
      packId === "fictional"
        ? loadFictional()
        : readPack(packId).then((p) => {
            if (!p) throw new Error("That data pack is no longer stored in this browser.");
            return p;
          });
    load
      .then((p) => !cancelled && setLoaded({ id: packId, pack: p, error: null }))
      .catch((e: Error) => !cancelled && setLoaded({ id: packId, pack: null, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [packId]);

  useEffect(() => {
    if (step === 0) nameRef.current?.focus();
  }, [step]);

  const next = () => setStep((s) => s + 1);
  const prev = () => (step === 0 ? go(1) : setStep((s) => s - 1));

  const submitName = () => {
    const n = name.trim();
    if (n.length < 1 || n.length > 30) {
      setNameError("Enter a name of 1 to 30 characters.");
      return;
    }
    setNameError(null);
    next();
  };

  const question = step >= 1 && step <= Q_COUNT ? QUESTIONS[step - 1]! : null;

  // Number keys 1–4 answer the current question.
  useEffect(() => {
    if (!question) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      const i = Number(e.key) - 1;
      const option = question.options[i];
      if (option) {
        e.preventDefault();
        e.stopPropagation();
        setAnswers((a) => ({ ...a, [question.id]: option.id }));
        setStep((s) => s + 1);
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [question]);

  const start = (clubId: string) => {
    if (!pack) return;
    const res = newCareer(pack, { managerName: name, answers, clubId, seed: randomSeed() });
    if (!res.ok) return notify(res.error, "error");
    setGame(res.state);
    go(100);
  };

  const pageNo = 2 + Math.min(step, 8);
  const backKey = { label: "Back", onSelect: prev };

  if (step === 0) {
    return (
      <PageFrame
        page={pageNo}
        title="New career"
        keys={[backKey, null, null, { label: "Next", onSelect: submitName }]}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitName();
          }}
        >
          <p>
            <label htmlFor="manager-name">Your name </label>
            <input
              id="manager-name"
              type="text"
              value={name}
              maxLength={30}
              autoComplete="off"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "name-error" : undefined}
              onChange={(e) => setName(e.target.value)}
              ref={nameRef}
            />
          </p>
          {nameError && (
            <p id="name-error" className="c-red" role="alert">
              ! {nameError}
            </p>
          )}
          <fieldset>
            <legend>Data pack</legend>
            <label>
              <input
                type="radio"
                name="pack"
                checked={packId === "fictional"}
                onChange={() => setPackId("fictional")}
              />{" "}
              Fictional league (2025/26)
            </label>
            {packs.map((p) => (
              <div key={p.id}>
                <label>
                  <input
                    type="radio"
                    name="pack"
                    checked={packId === p.id}
                    onChange={() => setPackId(p.id)}
                  />{" "}
                  {p.name}
                </label>
              </div>
            ))}
          </fieldset>
          {loadError && <p className="c-red">! {loadError}</p>}
          <button type="submit" className="btn primary">
            Continue to the questions
          </button>
        </form>
      </PageFrame>
    );
  }

  if (question) {
    return (
      <PageFrame page={pageNo} title="New career" keys={[backKey, null, null, null]}>
        <p className="dim">
          Question {step} of {Q_COUNT}
        </p>
        <p className="c-white">{question.prompt}</p>
        <ul className="plain">
          {question.options.map((o, i) => (
            <li key={o.id}>
              <button
                type="button"
                className="btn"
                aria-pressed={answers[question.id] === o.id}
                onClick={() => {
                  setAnswers((a) => ({ ...a, [question.id]: o.id }));
                  next();
                }}
              >
                <span className="c-yellow">{i + 1}</span> {o.label.padEnd(36, " ")}
                <span className="dim">{o.hint}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="dim">Press 1–4, or click an answer.</p>
      </PageFrame>
    );
  }

  if (step === SUMMARY) {
    const attrs = startingAttributes(answers);
    const branches = cheaperBranches(answers);
    return (
      <PageFrame
        page={pageNo}
        title="Your profile"
        keys={[backKey, null, null, { label: "Next", onSelect: next }]}
      >
        <p>
          <span className="c-yellow">{name.trim()}</span>, reputation {startingReputation(answers)}
          /100.
        </p>
        <div className="table-wrap">
          <table className="data">
            <caption className="sr-only">Starting manager attributes</caption>
            <tbody>
              {MANAGER_ATTRS.map((a) => (
                <tr key={a}>
                  <th scope="row">{MANAGER_ATTR_LABELS[a]}</th>
                  <td className="num">{attrs[a]}</td>
                  <td
                    className={
                      attrs[a] > BASE_ATTR ? "c-green" : attrs[a] < BASE_ATTR ? "c-red" : "dim"
                    }
                  >
                    {attrs[a] > BASE_ATTR
                      ? `+${attrs[a] - BASE_ATTR}`
                      : attrs[a] < BASE_ATTR
                        ? `${attrs[a] - BASE_ATTR}`
                        : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {branches.length > 0 && (
          <p>Cheaper skill-tree branches: {branches.map((b) => BRANCH_LABELS[b]).join(", ")}.</p>
        )}
        <p className="dim">
          Your answers shaped these starting numbers. Experience will change them.
        </p>
      </PageFrame>
    );
  }

  if (step === ENVELOPE) {
    return (
      <PageFrame
        page={pageNo}
        title="Sealed envelope"
        keys={[backKey, null, null, { label: "Next", onSelect: next }]}
      >
        <pre
          className="c-yellow"
          aria-hidden="true"
          style={{ fontFamily: "var(--display)", margin: "0 0 24px" }}
        >
          {
            "▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄\n█▀▄              ▄▀█\n█  ▀▄          ▄▀  █\n█    ▀▄▄▄▄▄▄▄▄▀    █\n▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀"
          }
        </pre>
        <p className="prose">
          Your potential as a manager has been assessed. Nobody, including you, knows the result
          yet.
        </p>
        <p className="prose dim">
          It decides how quickly you grow and how far you can go. Truly special managers are very
          rare. Pundits will start to form a view once your results come in.
        </p>
      </PageFrame>
    );
  }

  // Club choice
  const choices = pack ? clubChoices(pack, answers) : [];
  return (
    <PageFrame page={pageNo} title="Choose your club" keys={[backKey, null, null, null]}>
      {!pack && !loadError && <p className="dim">Loading clubs…</p>}
      {loadError && <p className="c-red">! {loadError}</p>}
      {pack && (
        <>
          <p className="dim">New managers start at smaller clubs. Bigger jobs must be earned.</p>
          <div className="table-wrap">
            <table className="data">
              <caption className="sr-only">Clubs you can manage</caption>
              <thead>
                <tr>
                  <th scope="col">Club</th>
                  <th scope="col">Tier</th>
                  <th scope="col">Board expects</th>
                  <th scope="col" className="num">
                    Squad value
                  </th>
                  <th scope="col" className="num">
                    Stadium
                  </th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {choices.map(({ club, allowed, reason }, i) => (
                  <tr
                    key={club.id}
                    tabIndex={allowed ? 0 : undefined}
                    className={allowed ? undefined : "dim"}
                    onClick={allowed ? () => start(club.id) : undefined}
                    onKeyDown={(e) => {
                      if (allowed && e.key === "Enter") start(club.id);
                    }}
                    aria-disabled={allowed ? undefined : true}
                  >
                    <td className={allowed ? "c-white" : undefined}>{club.name}</td>
                    <td>{TIER_LABELS[club.tier]}</td>
                    <td>{objectiveFor(club.tier, pack.clubs.length - 1 - i).label}</td>
                    <td className="num">€{Math.round(club.squadValue / M)}m</td>
                    <td className="num">{club.stadiumCapacity.toLocaleString("en-GB")}</td>
                    <td>
                      {allowed ? <span className="c-green">Available</span> : <span>{reason}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="dim">Select an available club and press Enter to sign.</p>
        </>
      )}
    </PageFrame>
  );
}
