# World of Sport

Run one country's Olympic team from 1893 to today. Build the training campus, find and develop a small squad, and see every fourth summer whether your choices were right.

Play it: https://fortisross14-pixel.github.io/olympics/ (made for a laptop or a tablet held sideways; three save slots in your browser)

It can be installed as an app from its first screen and then opens without internet. In Chrome and Edge the app and the browser share the same saves; on an iPad, or in Safari on a Mac, save a game to a file and load it in the app.

**Saving:** the game saves after every change, in two separate places on the device, and says so if it cannot. *Save now* in the menu writes the game, reads it back and compares. The menu also shows the version and can look for a newer one.

- **24 countries**, each with its own strengths and starting difficulty.
- **12 events in 1896, 55 by 2024.** Women's events arrive mostly from the 1920s on.
- **You shape the nation.** Every country has its own specialization; add your own talent points to track, field, swimming, combat and more before you start.
- **You build the campus with a finger:** carry buildings into place, draw roads, plant trees, hedges, flowers and lamps.
- **You book the trials.** Choose who is invited, which events, how long and how good the report is, then watch the day. You see ranges and stars, never exact marks. Coaches are found the same way.
- **Training is a monthly programme** with a difficulty, and every athlete has a chart of their best mark month by month.
- **An agreement opens every four years.** The committee sets how many athletes, which sports and what target. Good results widen it.
- **You organise the nationals, sport by sport.** Only the top three go on.
- **Training is a place.** Pull an athlete onto a building to choose their work.
- **Three challenges** with a deadline and a bronze, silver or gold grade, or play freely with your own country.
- **The campus has rules.** Venues have a set number of places, annexes work only beside their venue, the canteen, clinic and laboratory care for only so many people, and building gangs take works in turn. Map views show what is short.
- **Money for the trip can be kept aside** so that nothing else spends it.
- **Five places in the menu:** Build, Team, Calendar, Committee and World.
- **Research needs an office** and reaches at most twenty years from today. Going early costs more and takes longer; waiting makes it cheap.
- **Every sport wins differently.** Athletics is about your best mark, tennis about the world ranking, others about peaking in the right year, reading a rival or picking the right weight.
- **Coaches are specialists.** Each has eight strengths, from speed to tactics, and room for only a few athletes. Match them to what each event asks for, or let them run a whole sport.
- **There is a season between Games:** invitationals, a major every year, nationals and qualifiers, with standing orders for who goes.
- **Rival countries** rise, fall and change what they back. Win too much in one sport and they come after you.
- **Money with choices:** backers who expect something, long-term programmes, funding by sport, and one state loan in twenty years.
- **Start in 1893, 1949, 1973 or 2001**, at three levels of difficulty.
- The hosts, wars and rule changes follow history. All athletes, results and records are invented.

## Running it

`npm install`, then `npm run dev`. `npm test` plays whole campaigns with an automatic manager; `npm run build` makes the published version. `dev/lost.mjs` tries the ways a tablet can lose a game and `dev/update.mjs` the update button. The `dev/` folder also has pages and scripts for looking at the 3D models and playing through the screens.
