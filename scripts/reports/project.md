tag: PROJECT REPORT · AI FOR BHARAT
date: Hack4Hack Code Clash 2026 · Round 2
title: Count it before you pay for it.
about: A kirana owner counts a delivery aloud and photographs the bill. Maal Milao speaks up when the two do not match, before the money goes. A voice assistant, Munshi, then keeps the rest of the shop’s book.
stats: 5|questions answered before the owner pays ;; ₹250|taken off our sample bill of ₹3,196 ;; 27 MB|for our own Hindi hearing model, on the phone ;; 663|automatic tests pass
===
## One person, one delivery, one chance to notice

A supplier’s tempo stops outside a small neighbourhood shop. Three customers are waiting. The driver is in a hurry, 84 packets are put on the floor, and a bill is held out for a signature. The owner is alone, so the bill gets signed unread. If two packets were missing, or a rate had quietly gone up by five rupees, it is noticed days later. By then it is one person’s word against another’s.

**Maal Milao** (माल मिलाओ, “match the goods”) is built for those five minutes. The owner counts aloud in Hindi or Hinglish, takes one photo of the paper bill, and hears what does not match. AI only listens and reads. Ordinary, tested code does every sum. Nothing about a delivery is saved until the owner says “haan”. The same voice, which we call Munshi after the old shop accountant, then records sales, credit, dues and stock, says what to order, and answers in the language it was asked in.

!stats 1.4 crore|kirana shops in India, by a government figure carried by ANI ;; 8 to 12%|average margin on packaged goods, by one news report ;; ₹0.13|of AI for one delivery check, from measured use ;; 92.4%|of known goods and numbers heard right by our own model

## Contents

!toc

> How to read this report | Every figure here was measured by us, comes from the project’s own code, or has its source in chapter 13. What we have not proved is said plainly, mostly in chapter 9. The shop, suppliers, prices and bills shown are samples. The engineering behind each part is in a second document, the technical documentation, on the same website.

# The problem | A busy owner cannot count goods, read a bill and serve customers at the same time.

## What we solve, in one line

**A kirana owner who takes deliveries alone struggles to check the supplier’s bill while customers wait, which can cost them money on missing goods and quiet price rises.** That sentence names one person, one moment and one mistake. Everything in the product begins there.

!fig moment | The delivery as it usually goes. The mistake happens in under a minute and is found days later.

## Why the check does not happen

The owner knows that a bill should be checked. The trouble is the moment at which it has to be done. We looked at the delivery step by step and found that each step has its own reason to be skipped.

| 20 40 40
| Step | What happens at the counter | Why the check is skipped |
| Counting | Goods arrive mixed, in boxes and loose packets, while customers ask for things | Counting needs both hands and full attention for several minutes |
| Reading the bill | The bill is a small printed or handwritten slip with short names | “SUGAR M-30 LOOSE” has to be linked in the head to “cheeni” |
| Comparing rates | Last month’s bill is in a drawer or on a nail | Nobody searches old paper while the driver waits |
| Remembering promises | The salesman said “118, and one free on ten” on the phone last week | It was never written down, so it cannot be claimed |
| Checking dates | Packets are near their last day | The date is tiny, and is seen only when a customer complains |
| Speaking up | The owner has a doubt but no proof | It feels rude to accuse, so the bill is signed |

## Who feels it

India has over 1.4 crore kirana stores, by a Commerce Ministry figure carried by ANI. Redseer estimates that they held about 91% of India’s grocery market in 2025. Our user is one of these owners: a person who runs the shop alone for much of the day, prefers speaking to typing, thinks in Hindi or a regional language, and uses an ordinary phone on a weak connection. Three other people touch the same delivery, and the problem reaches each of them.

| 18 41 41
| Person | What they lose today | What they need |
| Owner | Money on goods that never came, and time spent arguing later | A check that works while hands and eyes are busy |
| Helper | Blame when a count is wrong, without seeing the bill | A way to count without being shown prices |
| Supplier | Disputes days later, when nobody remembers | One clear difference, told politely and at once |
| Customer | Torn or old packets, and items that are out of stock | A simple way to tell the shop, with no form and no number |

## Why one packet matters

Retailers of packaged goods earn about 8 to 12% on average, by a January 2025 report in Business Standard. The sum below is our own, and it is simple. At 8%, one missing packet in a box of twelve costs about as much as the whole box earns. The owner does not lose a little profit. The profit of that box is gone.

!fig margin | Our own arithmetic at the low end of the reported margin. The ₹100 price is only an example.

Rate rises are quieter still. In our sample bill, Surf goes from ₹120 to ₹125 a packet. On 18 packets that is ₹90, on a line that looks perfectly normal. Only somebody who remembers the last bill would notice. The owner also keeps selling at the old price, so what is earned on each packet falls from ₹20 to ₹15 without a word being said.

## What we do not know

We looked for a published figure on how often a kirana delivery comes short in India, or what it costs in a year. **We found none.** We will not make one up. What we did find are signs that the problem is real enough for others to write rules about it, and they are listed with their limits.

| 46 54
| What we found | How far it goes |
| One seller to kiranas accepts a claim for short or damaged goods only within 24 hours, with an unboxing video | Their rule for their own orders. A local distributor may have another rule, or none |
| Another gives 7 days for missing or wrong goods, and 30 days for damaged food, with a signed delivery receipt | The same |
| KPMG lists scheme benefits not being passed on to the shop, or only in part, as a known risk in distribution | A list of risks from 2019. It gives no share |
| In a drive in Hyderabad, 25 kg rice bags carried labels of 26 kg | One city and three days. It says nothing about suppliers in general |
| Online food sellers must deliver with 30% of shelf life, or 45 days, left | We found no such rule for goods sold to a kirana |

> The owner’s position | In both claim rules above, a shop that checks late loses its right to ask. That is why the check has to happen at the door, and why it has to leave some proof behind.

# How it is handled today | Memory, notebooks, bill apps and a few new projects. Each covers a part of the check.

## Memory, a notebook and trust

Most of the check happens in the owner’s head. A good owner remembers the last rate of the ten things that sell most, and knows which supplier to watch. This works until the shop is full, the owner is ill, or a son or a helper is standing at the counter. A notebook helps with credit and dues, but nobody can count 84 packets and write them down while serving. When something does go wrong, there is a signature on the bill and nothing on the other side.

!fig matrix | What is checked before paying, by the ways we found. We may have missed something in each.

## Apps that read a bill

Accounts apps such as myBillBook, Vyapar and BUSY turn a photo of a supplier’s bill into a purchase entry. This saves typing, and it is useful. But it records what the paper says, not what came. A wrong bill becomes a neat wrong entry. Larger systems such as Zoho Books and GoFrugal can match an order, the goods received and the bill. Somebody has to enter all three, which a person working alone at a counter does not do.

## Tools that compare goods with a bill

Match Scanner compares a photo of the goods with a photo of the bill, before paying. In November 2026 two hackathon projects appeared that are close to ours. **MaalCheck** lets a shopkeeper speak each line in Hindi, Hinglish or English and matches it to the delivery note. It handles damaged pieces and drafts an objection. **Supplier Delivery Truth Checker** is made for distributors, in English and Tamil. It reads a bill, keeps photo proof, reads dates on returned goods, and takes open credit notes off a payment.

> !We do not claim to be first | Checking a delivery before paying is not our invention, and neither is counting it by voice. We found these projects late, wrote them into our own reports, and removed every line that said otherwise. We used no code from either.

## The gap that is left

Reading their own descriptions on 25 December, we did not find four things in either voice project: a comparison with the rate paid last time, a check of what the salesman promised, whether the goods will sell before their date by this shop’s own sales, and Hindi heard on the phone with no internet. Those four became the centre of our work, together with a design that never asks a busy person to type.

| 25 37 38
| Need at the door | What is usually offered | What we built instead |
| Hands are full | A screen with boxes to fill | One tap, then only talking |
| Paper in English, speech in Hindi | The owner translates in the head | “Cheeni” is matched to “SUGAR M-30 LOOSE” |
| Proof for later | A photo in the gallery | The count, the bill and the result, kept together |
| A weak connection | An error | Hindi counting, sums and the book work without internet |
| A hard conversation | The owner alone | One polite sentence, spoken in the supplier’s language |

# Our answer | Count, photograph, compare, hear, and agree. Five questions are settled before the money goes.

## The five steps

!fig steps | The whole check. The owner taps once, and after that everything can be done by voice.

The words are the ones an owner already uses. **Gino** means count. The owner says “Surf 18, Maggi 40, Parle-G 24”, and each item is written down and read back. **Dikhao** means show: one photo of the bill, taken by voice with “photo lo”. The bill’s numbers stay hidden until the count is finished, so the paper cannot talk anyone into a number. **Milao** means match, and here our own code compares everything. **Suno** means listen: the app says what is wrong in one or two sentences. **Haan** means yes. Until it is said, nothing about the delivery is saved.

!img docs/images/delivery-check.jpg | The same three steps in the app: the count, the red warning, and the amount for what really came. | 68%

## Five questions before paying

| 27 40 33
| Question | How it is answered | Example from the app |
| Did everything come? | The spoken count against the photo of the bill | The bill says 20 Surf, 18 were counted |
| Did the rate go up? | Every rate against the last bill from that supplier | Surf was ₹120 and is now ₹125 |
| Did the salesman keep his word? | “Gupta ne Surf 118 bola” is noted when he says it, and compared when the goods come | Billed ₹7 above the promise, ₹126 on 18 packets |
| Will it sell before its date? | One packet is shown to the camera, and its date is set against this shop’s own sales | Good until 30 December. About 93 will sell by then |
| Is anything torn, or still owed? | “Do phate hue” and old claims both come off the bill | 2 torn Surf and ₹240 from last time |

## A worked example

The sample bill from Gupta Agency has three lines: 20 Surf at ₹125, 40 Maggi at ₹12 and 24 Parle-G at ₹9, which add up to ₹3,196. The owner counts 18 Surf. Two are missing at ₹125 each, so ₹250 comes off and **₹2,946** is due for what really came. If two of the 18 are torn, another ₹250 comes off. If this supplier still owes ₹240 from the last visit, that comes off too, and the owner pays ₹2,456. Every step is shown with its reason, and each number can be opened and corrected.

!fig falls | How the sample bill comes down, one reason at a time. These are the figures our tests check.

> What the supplier hears | “Brother, 2 Surf are short. Please give 2 packets, or make the bill ₹2,946.” The sentence states a number and offers two ways out. It never says that anybody cheated, and the app never names a person.

## What makes it ours

1. **It checks before payment, not after.** The best time to find a mistake is while the driver is still at the door.
2. **The whole check works by voice.** Count, finish, photo, result and save, with no typing.
3. **We trained our own Hindi hearing model.** It is a 27 MB download, runs in the phone’s browser, and needs no internet afterwards.
4. **AI never does the sums.** It hears and reads. An answer with a figure that no lookup gave is thrown away.
5. **The owner decides.** A delivery waits for “haan”. A plain cash sale is written at once, and “wapas lo” removes it.
6. **It answers in your language,** by following the one you speak or type.

# The delivery check in depth | What each check does, what it says, and where it stops.

## Counting the way people talk

Nobody at a counter says “item: Surf, quantity: eighteen”. They say “Surf athara, Maggi chalis, aur Parle-G chaubis”. They say the number first, or the name first. They say “sava do kilo”, “dedh sau” and “ek darjan”, and they change their mind: “18 nahi, 20”. The app reads all of these. A name without a number stays blank and is asked about, because a guess here would become an unfair talk with the supplier. Every count is said back, since a misheard number is the most likely fault in a noisy lane.

| 34 33 33
| The owner says | The app writes | Why |
| “Surf 18, Maggi 40” | Surf 18, Maggi 40 | The name may come before or after its number |
| “cheeni 50 nahi, 48 kilo” | Cheeni 48 kilo | The later number replaces the earlier one |
| “dal 5 kilo 500 gram” | Dal 5.5 kilo | Two parts of one weight |
| “Surf 1 kilo 18” | Surf 1 kg, 18 packets | The first weight is the packet’s size |
| “Surf 18, do phate hue” | 18 came, 2 to hand back | Torn pieces did come, so the count stays 18 |
| “Maggi” | Maggi, with a blank | It asks “kitne?” and does not guess |

## Loose goods, by weight

Sugar, rice, dal and oil do not come in packets of the same size. “Cheeni 48 kilo” is compared with the bill in kilos, and oil in litres. A sack weighs what its name says, so two bags of “SUGAR 50 KG” are 100 kilos. Scales differ a little, so a gap under 100 grams is not called short. On our sample grain bill 50 kilos of sugar are printed and 48 came. At ₹42 a kilo that is ₹84, and a bill of ₹10,316 becomes ₹10,232. The app does not weigh anything. The owner reads the scale and says the number.

!img docs/images/more-checks.jpg | Torn goods and an old due taken off the bill, one packet’s date, and the polite line in Tamil. | 70%

## What the salesman promised

Rates and schemes are agreed on the phone or across the counter, days before the goods arrive. The owner can now say it once: “Gupta ne Surf 118 bola, 10 par 1 free.” When his next bill comes, the app looks for that rate and those free pieces. If either is missing, it says so and shows the amount at the promised rate. A number that could be a rate or a quantity is asked about.

This note belongs to the owner alone, and it is **not proof**. It becomes stronger when the app’s ready message is sent to the supplier and he writes “haan” under it. A rise that the owner had agreed to raises no alarm.

## One packet, shown to the camera

Near-date stock is a quiet loss, because it is paid for today and thrown away next month. The owner shows one packet. AI copies what is printed: name, weight, price and dates. Our code then works out the last day, even when the packet says only “best before six months from packaging”. Older stock is taken to sell first. If the new pieces will not all sell in time, the app says how many might be left and offers to hand them back.

!fig packet | The sample packet, worked through. The sales on the sample shop are made up, so “about 93” shows the method and is not a finding.

The same photo catches two more things: a printed MRP that is lower than the shop’s price, and a packet that has become smaller at the same price since the last one.

## Torn goods, claims and old dues

A torn packet is usually put aside with a plan to tell the supplier next time, and then forgotten. Here it becomes a claim with a small photo, the day the goods came, and a last date worked out from the days that supplier allows. When he comes again, the amount is shown **before** he is paid, and “pehle ka ghata do” takes it off. A bill never goes below zero, and what does not fit stays owed.

## What stays behind as proof

After “haan”, the count, the bill’s lines, the difference and a small copy of the bill photo stay together in the book, under that supplier’s name and date. Weeks later the owner can ask “Gupta ka pichhla maal dikhao” and see what came, what was billed and what was agreed. This is a record made by the owner, so it is stronger than memory and weaker than a signed paper.

!img docs/images/sample-bill.jpg | Our sample bill, drawn for testing. The shop and the supplier are invented, and no real bill is in this project. | 62%

## Saying it in the supplier’s own language

Many deliveries cross languages. “Supplier ko Tamil mein bolo” makes the app speak the polite line in Tamil, while the owner’s own screen stays in Hindi. The supplier can also open a slip on his phone. It shows one difference in his language and has one button to answer.

| 23 40 37
| Check | What it uses | What it cannot do |
| Loose goods | The owner’s reading of the scale | It does not weigh anything itself |
| The promise | The owner’s own spoken note | The note alone is not proof |
| One packet | One photo and the shop’s own sales | One packet does not speak for the whole box |
| Torn goods | What the owner says | No photo is judged by AI |
| Old dues | Claims already in the book | It knows only what was written down |
| His language | Lines translated ahead of time | No native speaker has read them yet |
| Half-done delivery | The phone’s own storage | It comes back only on the same phone |

# Munshi, all day | One microphone keeps the book: sales, credit, stock, dues and the closing report.

## One tap, then talk

A delivery takes five minutes. The rest of the day also has a hundred small things to write down, and most of them never are. Munshi’s microphone is opened once and stays open while the screens change. The owner can speak over her, and she stops. After an answer she keeps listening for twenty seconds. After that she needs her name, so talk between customers is left alone.

!img docs/images/aaj.jpg | Munshi’s home screen. Today’s sales, dues and what will run out first, around one microphone. | 88%

## What the owner can say

| 34 33 33
| To do this | Say | What happens |
| Write a sale | “1 Maggi”, “do Surf becha” | Written at once. The shelf goes down |
| Take it back | “wapas lo” | The last entry is removed |
| Give credit | “Ramesh ko paanch Maggi udhaar di” | Repeated back, and waits for “haan” |
| Ask about dues | “Shree Traders ko kitna dena hai?” | The amount, the date and the bill it came from |
| Know today’s profit | “Aaj kitna munafa hua?” | Selling price less the rate on the last bill |
| See what is ending | “Kaunsa maal expire hone wala hai?” | Dated lots, soonest first |
| Plan an order | “5000 mein kya mangaun?” | The best whole boxes for that money |
| Close the shop | “Dukaan band karo” | Sales, cash count, credit and tomorrow’s work |
| Get help | “Kya bol sakta hoon?” | What works on this screen |

!fig day | How the same voice fits into one ordinary day at the shop.

## A whole job from one sentence

Some requests are really a list of steps. “Dukaan band karo” means add up the sales, count the cash drawer, look at the credit, and see what tomorrow needs. Munshi has **nine such jobs**: the morning start, making the order, credit reminders, saving old stock, preparing for a delivery, preparing for a festival, a money plan, stopping losses, and closing the shop. Each step is shown and read out. A step that only reads runs by itself. A step that writes asks first. “Nahi” skips one step, “ruko” stops the job, and the end shows what was really done.

## Sales that write themselves

We asked ourselves whether every sale should wait for a “haan”. An owner who sells a packet every minute would stop using that by lunch. So a clear cash or UPI sale is written as soon as it is said, and only then. Every word must be a known item, a number or a polite filler. It must not be more than the shelf holds. Credit, anything unclear and anything read by the larger AI still waits. The feature has a switch, and “wapas lo” always works.

## Where an answer comes from

Under each answer is its source: the bill, the shelf count or the credit entry it used. If the book has no record, Munshi says so. This matters more than a clever answer, because an owner will make a payment on the strength of that sentence. An item with no purchase bill shows “?” in place of a profit, and is named.

> She also knows her limits | She never gives a customer a credit score, never says that food is safe, never suggests a price above MRP, and never pays or sends anything by herself. Messages are prepared, and the owner sends them.

# Looking ahead | What will sell, what to order, and what to do first today.

## One ranked list

The Aage page (“ahead”) has 19 small tools in six sections. Most owners will need only the first: a single list of what is worth doing now, with rupees beside each line. Each line says whether it is an estimate or comes from the book. “Munshi kare” starts the whole job behind a line, and asks before writing.

!img docs/images/aage.jpg | The first section of the Aage page: one list, with the rupees at stake beside each line. | 86%

| 17 41 42
| Section | What may happen | What to do about it |
| Today | Sales lost if nothing is ordered | One ranked list, with a reason for each line |
| Festivals | 30 days of sales, with 183 dated events across seven faiths, states, seasons and cricket | What to order, and the last date to order it |
| Money | Cash for the next 14 days, with restocking | Whom to pay first, and the best order for a budget |
| Goods | Days of stock lying on the shelf | Whether a scheme is worth it, what to count today, what to sell first in a power cut |
| Customers | Regulars who stopped coming | Whether to give new credit, by a rule the owner can read |
| Papers | Licence and scale dates coming up | A record of sales to show a bank |

## Forecasts that compete

Four small methods learn from the shop’s own sales, on the phone, in about 0.2 seconds. They are: the same as last week, the average of that weekday, ridge regression, and a small neural network. They compete on three earlier fortnights, and the best one is used. The result is then checked on 21 later days that were never used for choosing.

!fig models | A plain weekday average did as well as our automatic choice. We report this, since a simpler method is often enough.

The sales behind this test were made by our own code, so they show that the method works on that data, and nothing yet about a real shop. A new shop gets no forecast for its first seven days. After that it gets an average of its own sales.

## Festivals, honestly

A kirana lives by its calendar. We could not find any public measurement of how much kirana sales rise at each festival, only claims by sellers. So the app begins with a rise of 25%, says that it is an assumption, and gives the owner a slider. Once a festival has passed, the figure moves towards what this shop really sold. Dates that depend on the moon, or are not announced yet, are marked, and each date has a source link in the code.

## The dashboard

!img docs/images/dash.jpg | Sales, margin, mistakes caught, supplier record and credit age, for 7, 30 or 90 days. | 80%

Every figure on it is added up from written records on the phone. Each chart also has a table, it can read itself aloud, and it can be downloaded for Excel. We did not add a score for suppliers. The page shows how many of their deliveries had a difference, and lets the owner judge.

# Everyone around the counter | A delivery touches four people. Each gets a small screen of their own.

!fig hub | One delivery and the four people around it. No one needs an account.

## The helper

When the owner is busy, a helper can count on their own phone from a link. That screen shows only the goods and the count. Rates, the bill and the totals never appear on it. The finished count goes to the owner and waits for approval, so a helper cannot change the book.

## The supplier

A link opens a slip with one difference, such as “Surf: bill 20, received 18”, and one button to answer. It opens in his language, on a phone that has never seen the app. This keeps the talk short and written down, and it is fairer to him too, since he hears about a mistake on the same day.

## The customer

A QR code on the counter opens a page where a customer can order by voice, for example “do Maggi, aadha kilo cheeni, ek box rusk”, and give a name to be called by. It becomes a sale only when the goods are handed over. The same page takes a complaint about a torn or old packet, with no name. The page never asks for a phone number, an address or a payment, and long numbers are removed from comments.

!img docs/images/people-and-jobs.jpg | Screens for the helper and the customer, beside Munshi’s supplier talk (a rehearsal) and the expiry list. | 92%

## How the pieces help each other

Each screen feeds the next. A customer’s complaint about torn Maggi is shown when that supplier delivers again. A helper’s count becomes the owner’s delivery check. A checked delivery updates the stock and the last rate. Stock and sales become a forecast, the forecast becomes an order, and the order is what the next delivery is checked against.

| 26 37 37
| Screen | Who opens it | What it never shows or asks |
| Delivery check and Munshi | The owner | Aadhaar, bank details or an OTP |
| Gino, the helper’s count | A helper, by a private link | Prices, the bill or the shop’s totals |
| Parchi, the slip | The supplier, by a private link | Anything except his own delivery |
| Bolo, the counter page | Any customer, by the QR code | Phone number, address or payment |

## Making it their own shop

The live app opens with a sample shop, so anybody can try it with no sign-up. An owner sets up a real one by talking: the shop’s name, then “Surf 1 kilo, khareed 120, bikri 140, 20 packet”. It asks only for what was left out, and “pata nahi” leaves a blank. A photo of an old bill works too. New items on a later bill join the list by themselves. The sample shop always stays separate.

# Design | One shop on one lane. The screen should feel like the counter it is standing on.

## A place, and not a dashboard

The app opens on a kirana lane in evening light, drawn in 3D. This is the picture on the cover and at the head of each chapter of this report. Every page is a different place to stand in the same shop. For the delivery check the camera moves to a brass scale on the counter. Each spoken packet drops into one pan. When the bill is read, the other pan fills. If the two do not match, the scale tilts and a red board hangs from the awning. An owner can see that something is wrong before reading a word.

!img docs/images/land.jpg | The first page. The shop, its signboard and every surface are drawn by our own code. | 84%

## Rules we followed

- **Three colours carry meaning.** Green means matched, marigold is the voice, and red is used only for a mismatch.
- **Big type and few words.** An owner looks at the phone from an arm’s length, often in sunlight.
- **The spoken line comes first.** The screen repeats what was said, and nothing important is only on the screen.
- **Nothing moves without a reason.** People who ask their device for less motion get none of it.
- **Weak phones are welcome.** With 2 GB of memory or less, data saver on, or no 3D support, a still picture is shown.
- **One app, three layouts.** A laptop shows the whole shop on one screen, a tablet pairs the voice with every tool, and a phone keeps its five screens under the thumb. It installs from the browser, with no app store.

## Story mode

There are many features, and a new visitor should not have to find their own way. Story mode tells one shop’s day in six short chapters, in English or Hindi, in about three minutes. It is not a recording. It types and presses on the real pages, on a copy of the sample shop, and nothing is saved. The bill reading in it is a saved one, and the page says so.

!img docs/images/kahani.jpg | Story mode. Each chapter can be opened alone, paused, or gone through by keyboard. | 78%

## Languages

The owner does not have to choose a language first. The app notices the language of a sentence from its letters and small words, and answers in the same one. One tap goes back. There is also a picker with Hinglish, English and the 22 scheduled languages. Up to 17 of them can be spoken aloud while the free limit lasts, and we have tried about ten. Sentences are translated ahead of time as patterns with blanks, so that translation never touches an amount or a name. Our first try had reversed who owed whom, so it was thrown away.

# How well it works | What we measured, on what, and how far to trust it.

## The scores in one table

| 32 24 44
| Part | Score | Tested on |
| Sums, matching rules, dues and stock | 663 tests, all pass | Cases we thought of. These parts are code and not a model |
| Our hearing model, known goods | 92.4% right | 200 lines, two computer voices it had never met |
| The same, with people talking behind | 86.3% right | The same lines with real talk mixed in |
| The same, goods it was never taught | 53% right | 80 lines with 10 new names |
| Choosing the right lookup | 38 of 44 | Questions we wrote. Three misses came from the free AI limit |
| Finding the right guide entry | 29 of 30 | Unseen questions we wrote |
| Reading a bill | 3 of 3 lines and the total | One clean printed sample, and the same picture blurred, tilted, creased and darkened |
| Reading a packet | Name, weight, MRP and dates right | One packet, drawn by us, read once |
| Language of the speaker | 8 of 9, twice | One line each. Spoken Odia is taken for Hindi |

!fig accuracy | Our own hearing model. “Right” means that the app would write the right item with the right number.

## Why we trained our own

A shop at the end of a weak connection should still be able to count. We began with an open Hindi model and trained it further on shop talk made with computer voices. The first round knew our goods very well, but it turned new goods into ones it knew: only 16 of 100 came out right. We trained again with many more goods and everyday talk, and mixed the versions. New goods rose to 53 of 100. Known goods fell from 96.0% to 92.4%. We accepted that trade, because a real shop sells things we never listed.

When the model is not sure, the app asks the online AI, or asks the owner. One mistake to know about: तेईस (23) is sometimes heard as तीस (30), and the model is sure of it. This is why every number is read back.

## What our own testing changed

We went through every screen as a shopkeeper would and wrote down what went wrong. These are some of the faults that we found in our own work, and then fixed.

| 47 53
| What we saw | What we changed |
| “Maggi” with no number was treated as one packet | It is now left blank and asked about |
| The bill was visible before the count was over | Its numbers stay hidden until the count is finished |
| “2 phate hue” made the count two less, and then took two off again | Torn pieces came, so they are counted once and handed back once |
| Asking for Tamil for the supplier also turned the owner’s screen to Tamil | Only the supplier’s line changes |
| A translated sentence said that the shop was owed money it had to pay | Whole-sentence translation was removed, and fixed patterns took its place |
| The larger AI answered with a figure that we could not trace | Every figure must come from a lookup, or the answer is dropped |

## Without internet

| 50 50
| Works | Needs internet |
| The main screens, the book, sums and forecast, after one visit | Reading a new bill or a packet photo |
| Hindi speech, if “Phone par hi suno” was turned on earlier | Harder questions that need the larger AI |
| The full voice check, with the saved sample bill | Messages from customers, helpers and suppliers |

We switched the server off and did a whole delivery check by voice, from the count to “haan”, with two computer voices.

!fig honest | The line between what is shown and what is not. We would rather say this ourselves.

> !Not proved yet | No real shop has used it. No real person’s voice, no real phone, no real or handwritten bill and no real packet has been tested. A salesman’s promise is only the owner’s own note until he agrees in writing. Free AI limits can run out in a busy hour, and the app then uses its backups, which know less.

# Safe by design | The book stays on the phone, the owner stays in charge, and AI stays away from the sums.

A shop’s book is private in a way that people feel. It holds who bought on credit and who has not paid. We decided early that this should not need an account with us, and that no answer about money should rest on a model’s word.

## Where the data goes

| 27 45 28
| Data | Where it goes | Kept by us |
| The shop’s book, with customer names and credit | The phone’s own browser | No. It is on the phone only |
| Speech | Sarvam or Google, to become words. Clear Hindi stays on the phone if our model is on | No |
| Bill and packet photos | Google Gemini, to be read | No. A small bill copy stays on the phone |
| Photo of torn goods | Nowhere, until the owner shares it. No AI sees it | No |
| Customer comments, orders, helper counts and supplier answers | A database in Mumbai | Yes, for 90 days |

No login is needed, and the app has no analytics. The owner can save a copy of the whole shop to a file, bring it back on a new phone, or erase everything. A plain page at `/niji` explains all this in Hindi and English. The free tier of an AI service may use what is sent to it, so a real shop should be on a paid plan that forbids this.

## Where AI is used, and where it is not

| 50 50
| AI does this | AI never does this |
| Turns speech into words | Adds, subtracts or works out a total |
| Copies the lines of a bill or a packet | Decides what does not match |
| Understands an unusual question | Writes to the book on its own reading |
| Searches complaints and the guide by meaning | Reads “haan” and “nahi” |

## What can go wrong, and what stops it

| 27 27 46
| Problem | Harm | Guard |
| A number is misheard | An unfair talk with the supplier | It is read back, can be corrected, and saving needs “haan” |
| A bill line is misread | A false mismatch | The lines are shown. An unreadable value is left blank, and the total waits |
| Shop talk is taken as a sale | A wrong entry | Read back, “wapas lo”, and a switch to turn it off |
| A forecast is wrong | Too much stock | It is marked as an estimate, and the owner orders |
| A translation is wrong | Confusion about who owes whom | Fixed patterns made ahead of time. Names and amounts are filled in later |
| Someone else opens the phone | They can read the book | This is still a weak point: the book has no lock of its own |

## Set beside India’s own rules

We compared the app with the Digital Personal Data Protection Rules, notified in November 2025, whose main duties begin about 18 months later. We also followed the seven principles of the India AI Governance Guidelines, and the 2026 OWASP list of risks for AI apps. The gaps we found are written in our privacy and security reports. The notice page is only in two languages. A customer cannot erase their own comment. A private contact for complaints is needed before real use. This is our own reading, and it is not legal advice.

# Cost, use and next steps | Cheap to run, easy to try, and not yet tested as a business.

## What one check costs

!fig cost | Worked out from the words and pictures our own code sent on 25 December 2026, at Google’s listed price.

One delivery check uses **about ₹0.13** of AI. A shop with ten deliveries a day would use about ₹40 in a month for the checks. That is an example and not a measurement. Questions to Munshi that the phone cannot answer cost extra. With our own model switched on, hearing the count is free. Sums, matching, forecasts, common questions, plain sales and “haan” use no paid AI at all. So far everything ran on free tiers and sign-up credit.

For scale, the two missing Surf packets in our sample are worth ₹250. In the example above, that is about six months of AI for the checks.

## Is it workable?

| 20 43 37
| Side | What is in its favour | What is still open |
| Technical | A working app, live in a browser, with a backup for each AI service | A cheap phone, shop noise and real bills |
| For the owner | One tap, own words, no sign-up, no new device | Whether it is used on the tenth busy day |
| For suppliers | They hear about a difference at once, and politely | Whether they welcome it. None has seen it |
| Money | Very low running cost, and an install without an app store | What anyone would pay. We have not asked |
| Growth | The same check fits a chemist, a hardware shop or a canteen | Accounts and a safe copy online are needed first |

## How it could earn

We have not asked any shopkeeper what they would pay, so there is no revenue forecast here. These are three ideas that we would test, in this order.

1. **Free check, paid book.** The delivery check stays free. A small monthly fee covers a safe online copy, more than one phone and longer history.
2. **Through a distributor.** An honest distributor gains when disputes end at the door. One distributor could offer it to every shop on a route.
3. **Through a lender or a buying group.** Only with the owner’s clear consent, a record of real purchases could support a loan or a group order.

> A sum, not a plan | If a shop paid ₹99 a month and made ten checks a day, the checks would use about ₹40 of it. Hosting, support and other AI use would have to come from the remaining ₹59. This shows that the price of AI does not kill the idea. It does not show that anybody will pay.

!fig road | The next steps. The first one matters more than any new feature.

## What we will measure in three shops

| 40 60
| Question | How we will know |
| Do deliveries really come short, or cost more? | Ten real deliveries, each counted twice, with the difference in rupees |
| Can it hear a real owner in a real shop? | Every spoken item and number, right or wrong, by speaker |
| Can it read real bills? | Every line and total, with creased and handwritten bills kept apart |
| Is it faster than the old way? | Minutes from the tempo’s arrival to the signature |
| Is it used again? | Whether the owner opens it for the next delivery without being asked |

If the answers are poor, the plan changes. A missed product name can be taught. An owner who does not want to speak aloud in front of a driver is a different problem, and we would rather learn that in week one.

## Try it in one minute

1. Open [maal-milao.vercel.app/dukaan](https://maal-milao.vercel.app/dukaan) and tap **Sample ginti**.
2. Tap **Ginti poori**, and then **Sample bill lagaiye**.
3. Two Surf packets are missing. The scale tilts, and the app speaks.
4. Tap **Haan, likh do** to save it.
5. Open [Munshi](https://maal-milao.vercel.app/aaj), press the microphone, and say “1 Maggi”. Then say “wapas lo”.

# Straight answers | The questions we would ask if this were somebody else’s project.

### How do you know that deliveries come short?

We do not know how often they do. We found no published figure for India, and we have not measured it ourselves. What we know is that sellers to kirana shops write claim rules for short goods, that the shop has a short time to claim, and that one missing packet can cost as much as a box earns. The first thing to do after this event is to count ten real deliveries twice.

### Why would an owner talk to a phone in front of the driver?

Because counting aloud is already normal at the door, and it lets the driver hear the count too. If an owner does not like it, they can type “surf 18” in the same box, or give the count to a helper. Whether owners are comfortable with it is one of our five questions for the first three shops.

### What if it hears the wrong number?

It repeats every item with its number, on the screen and aloud. “18 nahi, 20” corrects it by voice, and a tap corrects it by hand. A delivery is saved only after “haan”. Our own model also knows when it is unsure and passes those sentences on.

### Is this only a layer over somebody’s AI?

No. With every AI service switched off, the matching, sums, book, forecasts, common questions and Hindi hearing still work on the phone. A large model is used for reading a photo and for unusual questions. It never sees the whole book and never decides what is owed.

### Why not simply use a billing app?

A billing app answers “what does the paper say?”. The owner at the door is asking “is the paper right?”. The two can live side by side, since a checked delivery can be copied or downloaded for the accounts.

### What stops a supplier from feeling accused?

The line is polite, names a number and offers two ways to settle. It says “short” and never “cheated”, because a gap is often a packing mistake. The supplier can reply from his own phone with one button, in his own language.

### What happens to a shop’s private data?

The book never leaves the phone unless the owner shares or copies it. Photos and speech that need an online AI go to that service and are not kept by us. The paid plan of the AI service, which forbids other use, is needed before a real shop depends on it.

### Why is this an “AI for Bharat” project?

| 30 70
| What Bharat needs | What we did about it |
| Speech before typing | Every screen works by voice, in the owner’s own mix of Hindi and English |
| Many languages | 22 scheduled languages on the screen, and a reply in the language of the question |
| Weak internet | A Hindi hearing model on the phone, and a book that needs no server |
| Ordinary phones | A browser app with a still picture for weak devices. It is untested on a real one |
| Very small margins | About ₹0.13 of AI for each check |
| Trust | The amount, its reason and its source are always shown, and the owner says yes |

# Sources and team | Where each outside figure comes from, and who built this.

## Sources

| 34 66
| Used for | Source |
| Over 1.4 crore kirana stores | [The Tribune, with ANI](https://www.tribuneindia.com/news/business/india-prepares-for-digidukaan-expansion-to-digitise-1-4-crore-kirana-stores/), quoting the Commerce Ministry |
| About 91% of the grocery market in 2025 | [Redseer, Why India’s mass grocery still leans on kirana stores](https://redseer.com/reports/why-indias-mass-grocery-still-leans-on-kirana-stores/) |
| Average margin of 8 to 12% | [Business Standard, January 2025](https://www.business-standard.com/industry/news/fmcg-distributors-rally-to-defend-turf-against-online-competitors-125011200488_1.html) |
| Claim within 24 hours, with a video | [Kirana Club refund policy](https://kirana.club/refund-policy) |
| Claim within 7 or 30 days | [Udaan return policy](https://udaan.com/pages/udaan-return-faq-oct-2020/md) |
| Schemes not passed on | [KPMG, Sales and distribution spends, 2019](https://kpmg.com/content/dam/kpmg/in/pdf/2019/07/Sales-and-Distribution-spends-vulnerability-assessment.pdf) |
| Rice bags with a wrong weight | [The Hans India, November 2026](https://www.thehansindia.com/news/cities/hyderabad/civil-supplies-department-cracks-down-on-illegal-rice-trade-registers-11-firs-1138639) |
| Shelf life left at delivery | [FSSAI notice, December 2024](https://fssai.gov.in/upload/advisories/2024/12/674efa161d756Adobe%20Scan%203%20Dec%202024.pdf) |
| Similar projects | [MaalCheck](https://github.com/tannirutarunkumar27/voice_hack), [Supplier Delivery Truth Checker](https://github.com/ibrahim01-ibu/supplier-delivery-truth-checker), [Match Scanner](https://matchscanner.app/) |
| Price of the AI used | [Google, Gemini API prices](https://aistudio.google.com/docs/pricing), read on 25 December 2026 |
| Data and AI rules | [DPDP Rules note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf), [AI Governance Guidelines note](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc2026215790801.pdf), [OWASP for LLM apps 2026](https://genai.owasp.org/top-10-for-llm-applications-2026/) |

## Who built it

Maal Milao was designed and built by **Team Outliers**: Swayam Panchal, Jeevesh Bodhani, Rishit Lahoti and Shreyas Kale, for Hack4Hack Code Clash 2026, Round 2, AI for Bharat. Coding began after 10 AM on 24 December 2026. An AI coding assistant wrote much of the code, tests and documents with us, as the event allows. The team chose the problem, the features and the limits. No code came from another team or our earlier work.
