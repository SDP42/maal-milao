# Test report

What we checked, how, and what we have not checked. Last run: 24 December 2026.

## Automatic tests

`npm test` runs 531 tests in 24 files. All pass. They need no keys and call no AI.

| Area | What must hold |
|---|---|
| Counting and matching | Spoken Hindi and English numbers, item names, boxes and packets |
| Bill against count | Missing goods, extra goods, rate changes, free packs, totals |
| The book | Sales, stock, credit, dues, profit, expiry, undo |
| Forecast | Never uses the days it is tested on |
| Munshi | Never states a figure that no lookup returned. Asks before writing |
| "Haan" and "nahi" | Read by fixed rules |
| Languages | Same figures in every language, right letters, and when to change language |
| Story mode | Spoken figures match the engine, every line has a voice, and the owner's book is not touched |
| Copy and erase | A copy comes back exactly. Erasing one shop leaves the others |
| Speech cutting | One sentence at a time, long speech in parts |

The code also passes the TypeScript and ESLint checks with no errors.

## By hand, in a browser

| What | Result |
|---|---|
| Whole delivery check by voice: count, "ginti poori", photo, result | Worked. The voice was computer-made and the camera saw our sample bill |
| One sale by voice, then the forecast read aloud | Worked |
| Tamil question, Tamil answer, back to Hinglish | Worked |
| Questions typed in 11 languages | Several were answered in Hinglish. Fixed, see [LANGUAGES.md](LANGUAGES.md) |
| **Speaking with the server switched off**, two computer voices | "Ek Maggi" was written, "wapas lo" undid it. Both voices did a whole delivery check, from the count to "haan", with the saved sample bill. "Forecast dikhao" opened the page and read it aloud. "Aaj ki bikri kitni hui?" was unclear at first, and was answered after a fix |
| Our hearing model in the built app, 8 test clips | Same words as in our own tests, about 0.4 seconds each |
| Laptop, tablet and phone sizes | Checked in the browser only |
| Supabase without the right key | Refused |
| ElevenLabs agent, 14 saved tests | 13 passed |

## Faults found by testing, and fixed

| Fault | Fix |
|---|---|
| The hearing model was refused when a device could not store it | It is used anyway, and stored after it has fully arrived |
| The answer to a Tamil question came in Hinglish | The AI must give the owner's language. Otherwise our own translated line is used |
| "Aaj ki kul bikri" went to the larger AI three times | The phone now knows it |
| Two screens were missing without internet | They are now stored on the first visit |
| "पारलेजी" as one word was not matched to "पारले जी" | Names are now compared without spaces too |
| Without internet, opening another screen by voice restarted the app and switched the microphone off | Each screen's data is now kept on the phone too |
| Without internet, a well-heard count was refused as not clear enough | It is now read back, and waits for "haan" |
| Translation reversed who owed whom | Fixed patterns, checked one by one |

## Not tested

- A real person's voice, or a noisy shop
- A creased, dim or handwritten bill
- Any real phone or tablet
- A real phone call to a supplier
- Use by a real shopkeeper
