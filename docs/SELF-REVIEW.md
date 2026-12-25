# Self-review

We questioned our own app as a strict judge would. Each row says what we found and what we did. Last pass: 25 December 2026, night.

**Are we satisfied?** With the core check and the honesty of the answers, yes. With how it hears real people, not yet, because we have not tested that.

## Every feature, questioned

| Feature | Hard question | Our answer |
|---|---|---|
| Delivery check | Does the AI ever decide what is missing? | No. It reads the bill. Code compares, and the owner confirms |
| Spoken count | What if a number is misheard? | It is read back, can be corrected by voice or hand, and nothing is saved without "haan" |
| Bill photo | Does it work on a creased, handwritten bill? | Not tested. Our 3 of 3 lines came from one clean printed sample |
| The whole idea | Is it new? | The check is not, and counting by voice is not. We found others and name them in [RESEARCH.md](RESEARCH.md). What we did not find elsewhere is the last rate, the salesman's promise, the sales before the date, and Hindi heard with no internet |
| The salesman's promise | Is it proof? | No. It is the owner's own note. It becomes stronger when the supplier writes "haan" to the message |
| One packet's date | Does one packet speak for the whole box? | No. It is the one the owner chose to show. The screen shows what is printed, and the owner can change the date |
| "About 93 will sell" | How sure is it? | It is an estimate from this shop's own sales. On the sample shop those sales are made up |
| Torn goods | Could it accuse a supplier wrongly? | It says "kharab" only when the owner did. It never names a person |
| Claims | Who sets the last date? | The owner says how many days that supplier allows. Without that, the app only says to tell him now |
| Automatic sales | Could shop talk become a sale? | Yes, it could. The sale is read back, "wapas lo" removes it, and a switch turns it off. More than the shelf holds is always asked |
| Munshi's answers | Can she invent a figure? | An answer with a number that no lookup gave is rejected |
| Forecast | Is it right for a real shop? | Unknown. The sample shop's sales are made up. A real shop's forecast starts after 7 days of its own sales |
| Festival rise | Where does +25% come from? | It is our assumption, shown as one, and it changes with the shop's own sales |
| Cash plan and advice | Is this financial advice? | It is sums on the shop's own book, with the reason beside each line |
| Phone calls | Does she really call? | On her own, no. The owner rings and keeps the phone on speaker. The two-sided call is marked as a sample |
| Languages | Are 22 languages really good? | They work, but Odia speech is taken for Hindi, the lines were translated by machine, and no native speaker has read them |
| Hearing without internet | Does it hear new product names? | About half the time. See [ACCURACY.md](ACCURACY.md). It then usually knows it is unsure, and asks |
| Customer and supplier links | Can others read a shop's messages? | Not without the private key on the owner's phone |
| 3D shop | Is it only decoration? | The scale and shelves are drawn from the real count and book. Weak phones get a still picture |
| Story mode | Is it a recording? | No. It presses the real app, on a copy of the sample shop. The bill reading is a saved one, and the page says so |

## Weak points we fixed after asking

| Found | Fixed |
|---|---|
| The owner had to choose a language before speaking it | The app now notices the language and answers in it |
| Hindi, Marathi and short questions were answered in English letters, and some languages had no voice | Fixed, with a second voice service. See [LANGUAGES.md](LANGUAGES.md) |
| A lost phone meant a lost book | "Copy rakho" saves the shop to a file, and "Copy wapas lao" brings it back |
| Messages from others were kept with no end, and could not be erased | Deleted after 90 days, or at once with "Is phone se sab mitao" |
| No page said where data goes | `/niji`, in Hindi and English |
| A new visitor saw many features and no clear path | Story mode, in six chapters |
| On a phone, the result was shown twice and hid the page | Shown once |
| Our hearing model turned new goods into goods it knew: 16 of 100 right | Trained again on more goods and everyday talk: 53 of 100. Known goods fell from 96.0% to 92.4% |
| The model file failed to load when a phone was full | It loads first and is stored afterwards |
| Safety headers were missing | Added and checked on the live site |
| Our reports said we had found no one else who does this | We looked harder, found two similar projects and a paid app, and corrected every report |
| Only packets could be counted | Loose goods by kilo and litre too, for the owner and for customers' orders |
| Money owed for torn goods was easy to forget | It is shown before that supplier is paid again |
| Closing the page in the middle lost the count | The delivery comes back |

## Still weak

1. **No real shop has used it.** Our whole case rests on a problem we have not measured.
2. **No real voice has been tested**, only computer voices.
3. **No real phone has been tested**, only phone sizes on a laptop.
4. The book on the phone has no lock of its own.
5. The free AI limits can run out in a busy hour. The app then uses its backups, which know less.
6. The complaint link is a public page.
7. There are many features. A new owner should learn one, the delivery check, and meet the others later.

## What we would do next

Visit three shops with [the user guide](USER-GUIDE.md), check ten real deliveries, and record every miss. That answers points 1 to 3 better than any new feature.
