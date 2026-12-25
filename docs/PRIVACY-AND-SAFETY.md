# Privacy and safety

What the app does with people's data today, set beside India's data rules. This is our own reading, not legal advice.

## What goes where

| Data | Where it goes | Kept by us |
|---|---|---|
| Speech | Sarvam or Google Gemini, to become words. With "Phone par hi suno" on, clear Hindi stays on the phone | No |
| Bill photo | Google Gemini | No. A small copy and the lines read from it stay on the phone |
| Packet photo | Google Gemini | No. Only the name, weight, price and dates read from it stay on the phone |
| Photo of torn goods, for a claim | Nowhere, until the owner shares it. No AI sees it | No. A small copy stays on the phone, and is deleted when the claim is settled |
| What a salesman promised | The phone's browser. The owner may send it to him | On the phone only |
| Munshi's spoken replies, which can hold a customer's name and dues | To Sarvam, and to Google when the phone has no voice for the language | No |
| Questions to Munshi | Words and lookup results go to Gemini when the phone cannot answer | No |
| The shop's book, with customer names and credit | The phone's browser | On the phone only |
| Customer comments and orders, helper counts, supplier answers | Supabase, in Mumbai | Yes, for 90 days |
| Talks with the ElevenLabs agent | ElevenLabs. Recording is switched off | The written talk is deleted after 7 days |

The free tier of an AI service may use what is sent to improve its products. A real shop should use a paid plan with terms that forbid this.

## Set beside the DPDP Act and Rules

India's data protection rules were notified in November 2025. The main duties start about 18 months later, in May 2027.

| Asked for | In the app | Gap |
|---|---|---|
| Clear notice of what is collected and why | The microphone text says where speech goes | The notice page (`/niji`) is in Hindi and English only |
| Consent | The microphone and camera open only after the person allows them | Other people near the counter do not give consent |
| Collect only what is needed | No sign-up, phone number, address or payment detail. Long numbers are removed from comments | Customer names are kept for credit |
| Keep it only as long as needed | Speech and photos are not saved by us | A copy the owner saves is theirs to guard |
| Correct and erase | The owner can undo an entry. "Is phone se sab mitao" erases the book here and the messages on our server | A customer cannot erase their own comment |
| Keep it safe | See [SECURITY.md](SECURITY.md) | The book on the phone has no lock of its own |
| A contact for complaints | A link to the team's public GitHub page | A private contact is needed before real use |

## Limits we chose

- It never blames a person for missing goods. It tells a supplier that goods are spoiled only when the owner said so.
- It never gives a customer a credit score. It shows a rule the owner can read.
- It never says food is safe, and never suggests a price above MRP.
- It never pays, and never sends a message by itself.
- In a call it says first that it is an AI. It never agrees to a price, and asks who is speaking before it mentions credit.
- Customers are called only from 8 AM to 7 PM, and never again after they say no.

## Demo rules

No real Aadhaar number, bank detail or OTP is used. The shop, its suppliers and its bills are made up. Real bills stay out of this repository.

**Sources:** [DPDP Rules, government note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf), [start dates, AZB & Partners](https://www.azbpartners.com/bank/indias-digital-personal-data-protection-act-phased-rollout-and-key-compliance-milestones/).
