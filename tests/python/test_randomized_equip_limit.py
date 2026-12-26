"""A randomized Equip Spell prints the limit its script really applies (Belchmaster, Discord Dec 2: "only equip to a face
up monster ... but it would never let me equip"). An always-on effect without a limit of its own opens with "Equip only
to a face-up monster."; the real limit of the card's other effect was then dropped as a repeated sentence.
"""

import game_path

game_path.install()

import randomizer  # noqa: E402

ANY_MONSTER = "Equip only to a face-up monster."


def _effect(act, limits=()):
    return {
        "kind": "continuous",
        "conds": [],
        "costs": [],
        "acts": [act],
        "limits": list(limits),
        "others": [],
    }


OPPONENT_GAINS_LP = _effect({"k": "snatch_steal_recover"})
DARK_ONLY = {
    "k": "equip_only",
    "filter": "a DARK monster",
    "kind": "monster",
    "attr": 32,
}


def _text(*effects):
    return randomizer._deal_text(
        {"slot": "s_equip", "name": "Restructer Revolution", "effects": list(effects)}
    )


def test_the_real_limit_is_printed():
    # as dealt (seed 777): the script only offers it with a DARK monster
    text = _text(OPPONENT_GAINS_LP, _effect({"k": "equip_atk", "n": 800}, [DARK_ONLY]))
    assert text.startswith("Equip only to a DARK monster. "), text
    assert ANY_MONSTER not in text
    assert text.count("Equip only to") == 1
    assert "gains 1000 LP" in text and "gains 800 ATK" in text


def test_without_a_limit_any_face_up_monster():
    text = _text(OPPONENT_GAINS_LP, _effect({"k": "equip_atk", "n": 800}))
    assert text.startswith(ANY_MONSTER), text
    assert text.count("Equip only to") == 1
