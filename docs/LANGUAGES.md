# Languages

Speak any language and Munshi answers in the same one. Nothing has to be chosen first.

## How it works

1. The hearing service decides which language was spoken, from its small words and verb endings.
2. Our code checks the letters it wrote. Tamil must be in Tamil letters. If they disagree, the letters win. Hindi written down in another alphabet by mistake is caught.
3. Typed questions count too. Two words are enough in letters that belong to one language. Gujarati, Marathi, Tamil and six others are also recognised when typed in English letters, such as "aaje ketlu vechan thayu".
4. Hindi is answered in the letters it was asked in: हिन्दी or Hinglish.
5. The answer, the labels and the voice change together. One tap goes back.

A language chosen by hand from the menu is the surest way, and the app then keeps the owner's choice between Hindi and Hinglish. The app stays put for goods and numbers such as "Surf 18", and for talk not meant for Munshi. By voice, Nepali, Assamese, Maithili and similar neighbours need two sentences, and Urdu is never guessed, because it sounds the same as Hindi. The whole feature can be switched off.

## What each language gets

| Part | Languages |
|---|---|
| Heard | Hindi, Hinglish, English and the other 21 scheduled languages, as the services state |
| Spoken by Sarvam (needs credit) | Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu |
| Spoken by the phone's own voice | Whatever the phone has |
| Read by a Hindi voice when nothing else can | Gujarati, Marathi, Punjabi, Bengali, Assamese, Odia, Nepali, Maithili, Konkani, Dogri, Sanskrit, Bodo |
| Spoken by Gemini, when the phone has no voice for it | The 11 above, and Assamese, Maithili, Nepali, Kashmiri, Manipuri, Santali. Google lists these; we have tried Gujarati, Marathi, Punjabi, Malayalam, Odia, Assamese, Nepali, Bengali and Tamil. Our free limit is about 3 lines a minute for each of two models. After that the answer is text |
| Only text, unless the phone has a voice | Urdu, Konkani, Sindhi, Dogri, Sanskrit, Bodo |
| Screens | All of them. The newest lines are missing in Konkani, Dogri, Sanskrit, Sindhi, Bodo, Kashmiri, Manipuri and Santali, and show in Hinglish |
| Heard without internet | Hindi and Hinglish |
| First page | English only |

## What we tried

One sentence each, spoken by this Mac's voices, on 24 December:

| Language | Recognised | Words right |
|---|---|---|
| Tamil, Telugu, Bengali, Kannada | 4 of 4 | Meaning right. The Tamil word for "total" once came out as "wholesale", so the assistant now also gets the owner's own words |
| Hindi, English | 2 of 2 | Yes |

In the browser, a spoken Tamil question got a spoken Tamil answer, and a Hindi question then brought Hinglish back.

**A fault we found and fixed (24 December, evening).** We typed 15 questions in 11 languages into the real app. Hindi, Marathi and Urdu, short questions, and regional languages in English letters were all answered in Hinglish. By voice it was worse: of 7 short clips in newer languages, only 2 were recognised. After the fixes:

| Test | Before | After |
|---|---|---|
| The typed questions that had failed, 5 asked again | 0 | 5 in the right language. Urdu had text only |
| Spoken clips: Gujarati, Marathi, Punjabi, Bengali, Malayalam, Tamil, two Hindi, Odia | Not run as a set | 8 of 9, twice. **Odia was taken for Hindi** |

The clips are computer voices, and we used the same ones while improving it, so expect less from real people.

**A second fault, found and fixed on 26 December.** A Gujarati question often got no spoken reply. There were four causes, and each has its own fix:

| Cause | Fix |
|---|---|
| Sarvam has no credit, most devices have no Gujarati voice, and Gemini's free voice runs out | A Hindi voice reads Gujarati, Marathi and their neighbours from the same sounds in Hindi letters. The accent is Hindi. If there is no voice at all, the screen says so |
| Marathi was sometimes written down as Hindi | A second service writes the exact words and corrects the language |
| With Gemini's limit used up, the question was not understood | About 300 everyday Gujarati and Marathi words are turned into Hindi on the device, so common questions still work |
| About 60 short prompts had no translation | Written in Gujarati, Marathi and English by us, also not read by a native speaker |

After the fix, the live site heard both test clips in the right language, and in the browser one conversation went Hindi, English, Gujarati, Marathi with no setting changed. These are computer voices again. Marathi was still taken for Hindi on some tries when the free limit per minute was reached. Choosing the language from the menu is surer. A count alone ("Surf 18") does not show the language.

**Not tried:** a real speaker of any language, and every language not in this table.

## How the lines were translated

- Each sentence is a pattern, such as "{supplier} को {amount} रुपये देने हैं". Names and amounts are filled in afterwards, so translation never touches a figure.
- A line is dropped if it loses a blank, adds a figure or uses the wrong letters. Tests check this in every language.
- Our first try was thrown away because it reversed who owed whom.
- A second look found 22 wrong lines: "2 Surf are short" had become "2 Surf are small". They were corrected.

**All of it is machine work. No native speaker has read it yet.**
