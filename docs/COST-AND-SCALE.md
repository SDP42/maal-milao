# Cost and scale

What it costs to run, and what would break first. So far everything ran on free tiers and sign-up credit, so nothing here was paid. **We have not measured a real shop's month.**

## AI cost of one delivery check

**About ₹0.13**, worked out from what our own code used on 25 December 2026:

| Step | Words and picture sent (tokens) | Answer (tokens) | Cost |
|---|---|---|---|
| Bill photo | 1,264 | 295 | ₹0.10 |
| Spoken count, heard online | 522 | 63 | ₹0.03 |
| Comparing, sums, saving | none | none | ₹0 |
| **Total** | | | **₹0.13** |

- Price of the model we use, Gemini 3.5 Flash-Lite: $0.30 for a million tokens in and $2.50 out, on [Google's price page](https://aistudio.google.com/docs/pricing), read on 25 December. One dollar was ₹92.95 that day.
- One sample bill with three lines was measured. A longer bill costs more.
- A packet photo is one more small call. We have not measured it.
- With "Phone par hi suno" on, our own Hindi model hears the count, so that part is free.
- The result is spoken by the phone's own voice, which is free. If a phone has no voice for a language, an online voice is used, and that cost is not in the table.

**An example, not a measurement:** a shop with 10 deliveries a day would use about ₹40 of AI in a month for the checks. Questions to Munshi that the phone cannot answer cost extra.

## What keeps the cost low

- Sums, matching, forecasts, common questions, plain sales and "haan" use no paid AI.
- Languages are translated ahead of time, not each time.
- 3D surfaces are painted by the browser, so there is little to download.
- An unavailable service is left alone for some minutes, not asked again for every sentence.

## Calls to paid AI in one delivery check

| Step | Calls |
|---|---|
| Each spoken count | 1 for hearing, or 0 with our own model on the phone |
| One bill photo | 1 for reading |
| One packet photo, if the owner wants it | 1 for reading |
| Comparing | 0 |
| Speaking the result | 0 with the phone's own voice, otherwise 1 for each spoken line |

## What breaks first as it grows

| Limit | What happens | Next step |
|---|---|---|
| Free daily AI limit | Hearing and bills stop until the next day. This happened to us | A paid plan, or our own hearing on the phone |
| The book lives in one browser | A lost phone loses the book | The owner can save a copy now. Accounts would be better |
| Claim photos stay in that browser too | Its space is small, so only the ten newest claims keep a photo, and it goes when the claim is settled | Accounts would be better |
| Request limits in one server's memory | Not a hard cap | A shared counter |
| Vercel's free plan | For personal use, not for a business | A paid plan |

## Business

Not tested. We have not asked any shopkeeper what they would pay.
