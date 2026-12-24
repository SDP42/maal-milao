# Languages

Speak any language and Munshi answers in the same one. Nothing has to be chosen first.

## How it works

1. The hearing service says which language it heard.
2. Our code checks the letters it wrote. Tamil must be in Tamil letters. If they disagree, the letters win.
3. The answer, the labels and the voice change together. One tap goes back.

It stays put for short words, for goods and numbers such as "Surf 18", and for talk not meant for Munshi. Nepali, Assamese, Maithili and similar neighbours need two sentences. Spoken Urdu is never guessed, because it sounds the same as spoken Hindi. The owner can choose it by hand. The whole feature can be switched off.

## What each language gets

| Part | Languages |
|---|---|
| Heard | Hindi, Hinglish, English and the other 21 scheduled languages, as the services state |
| Spoken by Sarvam (needs credit) | Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu |
| Spoken by the phone's own voice | Whatever the phone has. Otherwise the answer is text |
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

**Not tried:** a real speaker of any language, and every language not in this table.

## How the lines were translated

- Each sentence is a pattern, such as "{supplier} को {amount} रुपये देने हैं". Names and amounts are filled in afterwards, so translation never touches a figure.
- A line is dropped if it loses a blank, adds a figure or uses the wrong letters. Tests check this in every language.
- Our first try was thrown away because it reversed who owed whom.
- A second look found 22 wrong lines: "2 Surf are short" had become "2 Surf are small". They were corrected.

**All of it is machine work. No native speaker has read it yet.**
