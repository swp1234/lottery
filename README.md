# 6/45 number picker

One tap picks six different numbers from 1 to 45. A simulation then plays the same set 10,000 or 100,000 times and counts the matches.

## Contract

- `crypto.getRandomValues()` with rejection sampling; no `Math.random()`.
- 1, 3, 5 or 10 sets, up to five kept numbers.
- No past draws, hot numbers, AI, winning claims or prize amounts. The page says that every set has the same chance.
- No ticket sales, wagers or links to gambling operators.
- Saved sets stay in local storage. Numbers never enter the address, the shared text or an event.
- All texts are in the 12 locale files.

## Events, once per load

`lottery_random_view`, `lottery_random_generate`, `lottery_random_simulate`, `lottery_random_save`, `lottery_random_share`, `lottery_random_related_click`, `content_cta_click`.

Check with `npm run verify:apps -- lottery --all-langs` in the root repository.
