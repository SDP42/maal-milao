# Research and sources

What we read, and what each thing changed in the app. Read from 23 to 25 December 2026. Every page linked here was opened by us.

## The problem

**Not proven by us yet.** We found no published figure for how often a kirana delivery comes short in India, or what it costs. Shop visits are still to be done. The app's own figure, a bill cut from ₹3,196 to ₹2,946, is from our sample.

What we did find:

| Finding | Source | How far it goes |
|---|---|---|
| Retailers of packaged goods earn an average margin of 8 to 12% | [Business Standard, January 2025](https://www.business-standard.com/industry/news/fmcg-distributors-rally-to-defend-turf-against-online-competitors-125011200488_1.html) | An industry figure in a news report. Our own sum from it: at 8%, one missing packet in a box of 12 costs about as much as the box earns |
| One seller to kiranas takes a claim for short or damaged goods only within 24 hours, and only with an unboxing video | [Kirana Club refund policy](https://kirana.club/refund-policy) | Their rule, for their own orders. A local distributor may have another rule, or none |
| Another gives 7 days for missing or wrong goods and 30 days for damaged food, and wants a signed delivery receipt | [Udaan return policy](https://udaan.com/pages/udaan-return-faq-oct-2020/md) | The same |
| Scheme benefits are at times not passed on to the shop, or only in part | [KPMG, 2019](https://kpmg.com/content/dam/kpmg/in/pdf/2019/07/Sales-and-Distribution-spends-vulnerability-assessment.pdf) | A list of known risks. It gives no share |
| In one Hyderabad drive, rice bags of 25 kg carried labels of 26 kg | [The Hans India, November 2026](https://www.thehansindia.com/news/cities/hyderabad/civil-supplies-department-cracks-down-on-illegal-rice-trade-registers-11-firs-1138639) | One city, three days. It says nothing about suppliers in general |
| Online food sellers must deliver with 30% of shelf life, or 45 days, left | [FSSAI notice, December 2024](https://fssai.gov.in/upload/advisories/2024/12/674efa161d756Adobe%20Scan%203%20Dec%202024.pdf) | For online sellers. We found no such rule for goods sold to a kirana |

## Who else does this

**The check itself is not new, and counting by voice is not new.** We do not claim to be the first or the only ones.

| Product | What it says it does |
|---|---|
| Large firms and their software, such as [Zoho Books](https://www.zoho.com/in/books/help/billpay-addon/bill-reconciliation.html) and [GoFrugal](https://www.gofrugal.com/inventory-app/grn-goods-received-note.html) | Match an order, the goods received and the bill. Someone has to enter all of them |
| [myBillBook](https://mybillbook.in/s/features/scan-and-record-bills/), [Vyapar](https://vyaparapp.in/ocr-scanner-software), [BUSY](https://busy.in/accounting-software/ai-voucher-scan/) | Turn a photo of a supplier's bill into a purchase entry. We found no count of the goods on these pages |
| [Match Scanner](https://matchscanner.app/) | Compares a photo of the goods with a photo of the bill, before paying. We saw no Indian language on its page |
| [MaalCheck](https://github.com/tannirutarunkumar27/voice_hack), a hackathon project of November 2026 | The closest to ours. The shopkeeper speaks each line in Hindi, Hinglish or English, and it is matched to the delivery note. It handles damaged pieces and drafts an objection |
| [Supplier Delivery Truth Checker](https://github.com/ibrahim01-ibu/supplier-delivery-truth-checker), a project of November 2026 | For distributors, in English and Tamil. It reads a bill, keeps photo proof, reads dates on returned goods, and takes open credit notes off a payment |

**What we did not find in the last two**, by reading their own descriptions on 25 December:

1. A comparison with the rate paid last time.
2. A check of what the salesman promised: his rate, or his free goods.
3. Whether the goods will sell before their date, from this shop's own sales.
4. Hindi heard on the phone with no internet.

Taking old dues off a payment, and reading dates from a photo, are in the second project too. We may have missed something in both. We used no code from either.

## What changed the app

| We learned | So we |
|---|---|
| Others already count goods by voice | Stopped saying we found no one else, and built the checks listed above |
| Claims can have a last date, and some need proof | Each claim can hold a photo and shows its last date, from the number of days the owner says that supplier allows |
| Scheme benefits do not always reach the shop | "10 par 1 free" is noted when it is promised, and checked against the bill |
| Shelf life left at delivery matters, and no rule protects a kirana here | One packet is shown to the camera before paying |
| Food licence limits changed in April 2026 | Check shop rules at the source before adding them |
| Nobody has published how much kirana sales rise at each festival | Start at +25%, call it an assumption, and learn from the shop's own sales |
| Speech tools make more mistakes with some speakers than others | Report each test voice apart, and say that no real shop voice is tested |
| Judges check claims against the code | Keep every claim in this folder to what the code does |
| AI guidelines favour small models and human control | Trained a small model for the phone, and kept "haan" |

## Other sources

- [Gemini API prices](https://aistudio.google.com/docs/pricing), used in [COST-AND-SCALE.md](COST-AND-SCALE.md)
- [DPDP Rules 2025, government note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)
- [India AI Governance Guidelines, government note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc2026215790801.pdf)
- [OWASP Top 10 for LLM Applications 2026](https://genai.owasp.org/top-10-for-llm-applications-2026/)
- [How to write a model card, Hugging Face](https://huggingface.co/docs/hub/en/model-card-annotated)
- [Uneven errors between speakers, Bisani and Ney](https://typeset.io/pdf/bootstrap-estimates-for-confidence-intervals-in-asr-4a0uu8tnh9.pdf)
- [What hackathon judges score](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l), [and what a reviewer learned](https://dev.to/amising6/what-i-learned-after-reviewing-many-ai-and-developer-projects-as-a-hackathon-judge-2g06)
- [Sarvam speech reference](https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe)
- Each festival and match date has its own link in [`src/lib/shop/events.ts`](../src/lib/shop/events.ts).
