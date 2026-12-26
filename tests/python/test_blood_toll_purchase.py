"""Buying Blood Toll itself (a shadow relic Deal with the Devil can put in the shop since 0.2.67) costs the coins on its
price tag. The relic was added before the payment, so the payment already took LP: 10 for every coin.
"""

import random

import campaign as g
import campaign_expansion  # noqa: F401  (adds new_run and the run rules to campaign)
import pytest

BLOOD_TOLL = "cursed_blood_toll"


def _shop_run(price, coins, lp=8000):
    run = g.new_run(0)
    run.update(stage="shop", gold=coins, lp=lp)
    run["artifacts"].append("deal_with_the_devil")
    run["shop"] = [
        dict(kind="artifact", id=BLOOD_TOLL, price=price, sold=False, devil=True),
        dict(kind="artifact", id="dragon", price=30, sold=False),
    ]
    return run


@pytest.mark.parametrize("price", [10, 160])
def test_blood_toll_costs_coins(price):
    run = _shop_run(price, coins=price + 5)
    g.buy(run, 0, random.Random(1))
    assert (run["gold"], run["lp"]) == (5, 8000)
    assert BLOOD_TOLL in run["artifacts"] and run["shop"][0]["sold"]


def test_blood_toll_can_be_bought_with_few_lp():
    # 160 coins would be 1600 LP: the payment failed after the relic was already in the run
    run = _shop_run(160, coins=160, lp=500)
    g.buy(run, 0, random.Random(1))
    assert (run["gold"], run["lp"]) == (0, 500)
    assert run["shop"][0]["sold"]


def test_a_cart_with_blood_toll_is_paid_in_coins():
    run = _shop_run(10, coins=40)
    g.buy_many(run, [0, 1], random.Random(1))
    assert (run["gold"], run["lp"]) == (0, 8000)


def test_the_next_purchase_is_paid_in_lp():
    run = _shop_run(10, coins=40)
    g.buy(run, 0, random.Random(1))
    g.buy(run, 1, random.Random(1))
    assert (run["gold"], run["lp"]) == (30, 8000 - 300)


def test_a_refused_purchase_changes_nothing():
    run = _shop_run(160, coins=100)
    with pytest.raises(ValueError, match="Not enough coins"):
        g.buy(run, 0, random.Random(1))
    assert BLOOD_TOLL not in run["artifacts"] and run["gold"] == 100
