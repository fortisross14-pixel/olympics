# World of Sport: the game loop

## What is wrong today (measured over whole campaigns, 1893 to 2024)

| Part | Finding | Verdict |
|---|---|---|
| Trust | 95 or more out of 100 from about 1915 | Dead resource: earned, hardly ever spent |
| Fame | Grows from 45 to 300 and only feeds hidden formulas | Not a choice |
| The five steps | "One more athlete", "grant up 6%" | Treadmill: bigger numbers, nothing new to do |
| Pulling somebody onto a building | The result shows months later, and who else is there does not matter | The main action gives no answer |
| Second target | Still in the code, never offered | Dead feature |
| Money, places, tiredness | Already force choices | Keep |

## 1. Core loop

**Place** an athlete beside the right people -> they grow and **break through** -> **spend** what their results earned (coins, fame, trust) on something new you can do -> a **rival** country answers -> place again, with a harder question.

**Primary verb: place.** Pick a person up, carry them over the campus and put them down.
It is a small puzzle by itself: every building offers different work, and *who already trains there* changes the answer. Somebody better pulls you along. Two equals push each other. The same person is a great partner in the gym and useless on the piste.

## 2. Session loop (15 to 25 minutes: one Olympic cycle)

1. **Start:** the first screen says what is waiting ("Orsato is 0.2 s from the national record"). Sign the agreement, then name the country you want to beat.
2. **Middle:** place people, hold trials, build. Two or three breakthroughs ask for a choice.
3. **Peak:** the Games, with a running score against the rival.
4. **End:** the review closes the four years, lists unfinished business, and offers **Stop here**.

## 3. Meta loop (what lasts)

| Lasts | How it changes later play |
|---|---|
| Powers | New actions, chosen one of two at each step. Two games end up with different tools |
| The beaten | A country you beat comes back for revenge and changes the sports it backs |
| Champions | Come back as coaches, with their strengths |
| Campus | Which venues stand near which |

## 4. Economy

| Resource | Kind | Comes from | Goes to |
|---|---|---|---|
| Coins | Soft | Grant, tickets, backers, prizes | People, buildings, repairs, trials, research, the trip |
| Fame | Scarcer | Medals, records, beating the rival, crowd favourites | **Using powers.** Also fades by itself |
| Trust | Scarcest | Keeping the agreement, medals, beating the rival | **Learning powers**, extra places |
| Places | Hard limit | The agreement, steps | Every signature |
| Freshness | Per athlete | Rest | Hard training, competitions |

- Trust gives a bigger grant and fame sells tickets, so spending either one costs income. That is the choice.
- Trust gets harder to earn near the top, so hoarding is worth less than spending.

## 5. Progression

**Vertical:** ability, building levels, better people at trials.

**Horizontal, new:**
- **Breakthroughs.** About every six points an athlete gains, choose one of two talents. Each changes how you use them.
- **Powers.** Every step opens two; learn one with trust, the other later for more.

| Step | Go deep | Go wide |
|---|---|---|
| Recognised club | **Invite a champion:** a star trains at your venue for six months, and everybody beside them is pulled along | **Ask the schools:** three pupils for an event you name |
| National centre | **Camp abroad:** send one person away for two months | **Change of sport:** move somebody to another sport; the body stays, the technique starts again |
| Elite academy | **Visit a laboratory:** any project at half the price and time | **Host a gala:** turn a good venue into coins |
| Olympic powerhouse | **Second try:** once at each Games, take one event again | **Call somebody home:** a star with family roots here leaves a rival country and competes for you |

| Talent | What you do differently |
|---|---|
| Great partner | Put them where others need pulling |
| Lone wolf | Give them a building of their own |
| Iron will | Extreme training becomes an option |
| Never bored | Stay on one kind of work for eight months |
| Crowd favourite | Send them to every competition: they bring fame |
| Nerves of steel | No need to travel before the Games |
| Two events | Enter both |
| Stays sharp | Rest before the Games without losing form |

**How the ages differ**
- **Early:** two or three people. You place everyone yourself. Fame is too scarce to waste.
- **Middle:** pairs matter, the first powers set your style, and rivals answer.
- **Late:** coaches run most sports. You run the few that decide the duel, and use powers against giants.

## 6. Escalation (not just bigger numbers)

- After signing, choose whom to beat: a neighbour, an equal or a giant. More risk, more fame and trust.
- A beaten country **changes its plan**: it puts its money into your best sport and leaves another. One door closes and one opens.
- A step up brings new actions, and rivals who study you.

## 7. Choices that change the next cycle

1. Which country to beat: decides who hunts you next.
2. Which power to learn: decides what you can do for the rest of the game.
3. Fame now, or fame kept for ticket money.
4. Who trains beside whom: decides who breaks through before the Games.

## 8. Feedback for "place"

- **While carrying:** every building shows how good it is, and the face of the partner waiting there.
- **On release, at once:** a number for the next four months, the partner's name, a rising sound (three heights: fair, good, perfect), the building bounces.
- **Each month:** gains float up, as today.
- **Breakthrough:** a gold star over the head. It waits; it never stops the clock.

## 9. Why come back

- The first screen shows the most urgent unfinished thing for each saved game.
- The review ends with up to three: a record within reach, the country that wants revenge, what the next step needs.
- No daily rewards, no timers, nothing lost by staying away.

## Watch list: treadmills and dead ends

- **Steps with only "+1" perks:** fixed by powers.
- **Trust at the ceiling:** fixed by learning, and by smaller gains near the top.
- **Second target:** removed; the country to beat takes its place.
- **Late game with 50 people:** talents are asked only for sports you run yourself; coaches choose for the rest.
- **Still open:** a careless player piles up coins they never spend. Fame and trust do not fix that.

## Data

```ts
Athlete.gifts?: TalentId[]        // at most three
Athlete.due?: [TalentId, TalentId] // a breakthrough waiting for a choice
Athlete.next?: number             // ability at which the next one comes
Game.powers: PowerId[]            // learnt for good
Game.uses: number                 // powers used this cycle: each one costs more
Game.duel?: { nat; w: 1|2|3 }     // the country to beat
Game.beaten: Record<nat, year>    // who wants revenge
```
Session flow: `cycle` (agreement) -> `duel` (country to beat) -> play -> Games -> `review` (score and unfinished business). Everything is in the normal save; older saves get empty values.

## Order of work

1. Partners, and the answer on release (the verb).
2. Breakthroughs (the reward).
3. Powers, with trust and fame as prices (reinvestment).
4. The country to beat, and its revenge (escalation).
5. Unfinished business and Stop here (the session).
6. Balance: whole campaigns and every scenario again. **Best placing must clearly beat careless placing with nothing else in play.**

Short campaign levels keep fixed limits: they get 1 and 2 only.

## As built

- **Partners.** Somebody better but within reach is worth 20 to 34% faster learning, an equal 14%, a beginner 3%. Alone: nothing. A bit of everything counts half, and more than two others in one place share the attention.
- **Trust can also pay for a power.** Once everything is learnt, trust would have no use. Now each use costs fame *or* trust, and more each time until the next Games. The committee can be asked for more places or sports up to three times in four years, at 6, 13 and 22 trust.
- **Trust grows slower near the top**, so it no longer sits at the ceiling from 1915.
- **Call somebody home** replaced "Open door": one more place is a bigger number, a star who leaves a rival is a new situation.
- **The verb alone** (`src/sim/verb.test.ts`: same people, sixteen months, nothing else in play): careful placing gains about 40% more than careless placing and 30% more than random placing. Most of that is the right work at the right time. Partners add a few percent on top in a small squad, and more when you recruit two people of one sport.
- **Still open:** a careless player still ends up with 15 to 20 months of income in the bank. After 1960 trust and fame are plentiful for a strong country.
