# The Show: design

Draft. Waits for Creed's yes. Nothing in it is built yet, apart from a try-out of the last song that lives outside the game.

**In one line:** one night, six songs in a row, and every perfect drop makes more people drop everything and come. Can you get the whole planet?

## Why

- The jam wants at least 15 minutes of play with a clear beginning and ending. Ten separate songs have neither.
- The name gets a meaning. At the start one person drops everything. At the end it can be everyone on Earth.
- It gives a reason to play again: another way through the night, and a bigger number.

## How it plays

1. **Beginning.** "The Show" is the first thing under Play. You pick a level, as now. The screen is dark, with one light: "1 person dropped everything."
2. **Songs.** Six songs, no menu in between. Between two songs the road runs on through the dark for a few seconds, past a light for everyone who came, and two gates show the next two songs. Steer with the left or the right keys, or the frets. The next song loads behind this.
3. **People.** A perfect drop makes the crowd about 1.5 times as big, a good one 1.25 times, and a missed one loses a fifth. The exact number follows from the gates of the night, so that a perfect night always ends at 8.2 billion. With half of the drops perfect it is about a million. The number grows under the score, with a comparison that anyone gets: a full school bus, a sold-out Bell Centre, Montreal, Canada, everyone on Earth.
4. **Ending.** The last song is short and new: "The Last Minute", the biggest drop of all ten songs, one after another, each in another world. At the end the band goes silent for three seconds. You hold everything, let go, and everything drops.
5. **Last screen.** "You started with one. Tonight 1,204,311 people dropped everything." Then the songs of the night with their gates, and "Another night".

16 to 19 minutes, plus 90 seconds for the ending. Whoever stops can go on with the next song later. Nobody can fail.

## Not in it

- No stage, musicians, story, shop or unlocks. All single songs stay open in the menu.
- No online leaderboard. The number is only on this computer.

## Ways to build it

| | What you get | Price |
| --- | --- | --- |
| **A. Six songs and two gates to choose from (my pick)** | Every night is different, and it fits in one sitting | A short passage between songs, about a day of work |
| B. All ten songs in a fixed order | Simplest, shows everything | 29 minutes is long for a judge, and every night is the same |
| C. Only a counter over single songs | Half a day | Still no beginning and ending |

## How it is made

- `The Last Minute` is an ordinary song file with ten gates and eleven stops, each in another world. A tool cuts it from the finished songs and their charts, so no new music and no new engine.
- The passage between songs is a small world of its own, which is always loaded. Songs load one at a time, as now.
- The crowd is arithmetic on the drops that the judge already reports, so it is easy to test.

## Creed decides

1. Yes or no, and A, B or C.
2. Is "how many people dropped everything" the right thing to count?
3. Which song opens the night?
