# Speed, weak phones and no internet

Measured on 24 December 2026 on one Apple M1 laptop, with the production build. **No real phone has been measured yet.**

## Speed

| What | Result |
|---|---|
| 3D shop ready, laptop size | 1.2 to 1.4 seconds |
| 3D shop ready, phone size | 0.8 to 1.1 seconds |
| Drawing | Steady 60 frames a second at 1440 by 800 |
| First page, everything | About 1.6 MB in 25 files |
| Bill reading | 3.8 seconds on our sample |
| Choosing a lookup (Gemini) | About 1.2 seconds in the middle case, 9.3 at worst |
| Hearing with Gemini | About 2.5 to 5.3 seconds for one sentence |
| Hearing on the phone (our model, laptop browser) | About 0.4 seconds a line, 0.7 seconds to open |
| Gemini's voice, when the phone has none | About 3 to 10 seconds. The text shows at once |
| Training the four forecasts on the phone | About 0.2 seconds |

A laptop on home internet is kinder than a cheap phone on a weak network, so expect slower times in a shop.

## Weak phones

- 2 GB of memory or less, data saver on, or no 3D support: a still picture is shown.
- Other phones draw 30 frames a second to save battery.
- Nothing is drawn once the shop has scrolled out of sight.
- People who ask for less motion get none.

## No internet

| Works | Does not work |
|---|---|
| Opening the seven main pages, after one visit | Reading a bill photo |
| The book, sums, forecast and dashboard | Questions that need the larger AI |
| Typed sales and common questions, and spoken Hindi ones if "Phone par hi suno" is on | Messages to and from customers |

We switched the server off and opened five owner screens. All five opened and we could move between them.
