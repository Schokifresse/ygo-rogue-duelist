// The ATK shown for a card in the hand ("On the field") and in the deck builder, with Name Changer and the relics that
// raise "Dark Magician" or Toon monsters, against the ATK the monster really has once it is Summoned in the duel engine.
// Same kind as Eriko's (Discord Dec 3) and Nori's (Dec 16) reports, whose own relics already match.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { MobileDuel, M, R, I, L } from "../../android/web/src/engine/duel.js";
import { smartContext } from "../../android/web/src/ai/smart_policy.js";
import { deckStats } from "../../android/web/src/relics/feedback-ui.js";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const json = (p) =>
  JSON.parse(
    fs.readFileSync(path.join(ROOT, p), "utf8").replace(/^\uFEFF/, ""),
  );
const meta = json("android/web/public/content.json");
const cardNamed = (name) => meta.cards.find((c) => c.name === name);
const DARK_MAGICIAN = 0x10a2; // archetype set codes, as Name Changer stores them
const TOON = 0x62;

// [relic, archetype chosen with Name Changer (null: not owned), card, its ATK on the field]
const CASES = [
  ["mage", null, "Celtic Guardian", 1400],
  ["mage", DARK_MAGICIAN, "Celtic Guardian", 1400 + 300 + 300],
  ["mage", null, "Skilled Dark Magician", 1900 + 300 + 300],
  ["immortal_dark_magic", null, "Celtic Guardian", 1400],
  ["immortal_dark_magic", DARK_MAGICIAN, "Celtic Guardian", 1400 + 600],
  ["toon_kingdom", null, "Celtic Guardian", 1400],
  ["toon_kingdom", TOON, "Celtic Guardian", 1400 + 500],
  ["toon_kingdom", null, "Toon Alligator", 800], // "Toon" in its name, but not a Toon monster
];
const runs = CASES.map(([relic, archetype, name]) => ({
  artifacts: archetype ? [relic, "name_changer"] : [relic],
  name_changes: archetype ? [archetype] : [],
  curses: [],
  loop: 0,
  round: 1,
  character: 0,
  lp: 8000,
  challenge_level: 0,
  pool: [cardNamed(name).id],
  card_mods: {},
}));
// Each run's duel script and the relic facts the client gets, as the campaign writes them.
const campaign = JSON.parse(
  execFileSync(
    path.join(ROOT, "python/python.exe"),
    [
      "-B",
      "-c",
      "import sys,json;sys.path.insert(0,'game');import game_path;game_path.install();import passives\n" +
        "print(json.dumps([[passives.script(dict(r),telemetry=False),passives.ai_modifiers(dict(r))] for r in json.loads(sys.stdin.read())],default=str))",
    ],
    {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 1 << 28,
      input: JSON.stringify(runs),
    },
  ),
);
const duel = await new MobileDuel([
  ...meta.cards,
  ...(meta.tokenCards || []),
]).init([
  json("android/web/public/engine-data.json"),
  json("android/web/public/scripts.json"),
]);
const toMainPhase = () => {
  for (let i = 0; i < 40 && duel.pending?.type !== M.SELECT_IDLECMD; i++)
    duel.respond(duel.auto());
};

CASES.forEach(([relic, archetype, name, attack], i) => {
  const renamed = archetype ? " with Name Changer" : "";
  it(`${relic}${renamed}: ${name} shows ${attack}`, () => {
    const card = cardNamed(name),
      [lua, modifiers] = campaign[i];
    const deck = Array(40).fill(card.id);
    duel.start(deck, deck, 8000, 8000, 5, 7, [], [], lua, 0, null, null);
    duel.aiModifiers = modifiers;
    toMainPhase();
    const inHand = duel.query(0, L.HAND).find(Boolean);
    const preview = smartContext(duel, 0, L).projectedAttack(
      { ...inHand, controller: 0, location: L.HAND, sequence: 0 },
      { equips: false },
    );
    duel.respond({
      type: R.SELECT_IDLECMD,
      action: I.SELECT_SUMMON,
      index: duel.pending.summons.findIndex((c) => c.code === card.id),
    });
    toMainPhase();
    const onField = duel.query(0, L.MZONE).find((c) => c?.code === card.id);
    expect(onField.attack, "in the duel").toBe(attack);
    expect.soft(preview, "in the hand").toBe(attack);
    expect
      .soft(deckStats(card, runs[i], 0, meta.artifactInfo)[0], "deck builder")
      .toBe(attack);
  });
});
