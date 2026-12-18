# Nool (நூல்) — Design Spec

The six HTML files in this folder are the visual reference (open `index.html`, or each file alone at 390 x 844). The app must match them. This file lists the exact values and the copy.

## Product
Nool is a free, offline Tamil learning app. It teaches reading Tamil through its classics. Tamil first, English second. No ads, no accounts in v1, no hearts, no leaderboards.

## Tokens
| Token | Value | Use |
|---|---|---|
| bg | #FFFBF2 | page background |
| surface | #FFFFFF | cards, bars |
| ink | #2B2118 | body text |
| ink-2 | #5A4B3C | secondary text |
| teal | #0B7A7A | primary buttons, progress, links (white text on it passes 4.5:1) |
| teal-dark | #0A5E5E | text on light teal |
| teal-tint | #E6F5F5 | selected card background |
| teal-line | #BFE3E3 | secondary button border, path dots |
| ruby | #8E1B2E | headings, unit banner |
| gold | #D4A017 | completed node, button underline |
| gold-light | #F6D675 | text on ruby |
| saffron | #F28C1E | lamp flame, current-node ring |
| leaf | #2E9E5B | correct, leaf icon |
| coral | #E4572E | "not yet" (never a harsh red, never a buzzer) |
| sand | #E9E0CC | locked nodes, empty progress, borders |
| line | #F0E4C8 | dividers |

Radius: cards 20px, buttons 16px, chips 16px, nodes 50%. Primary button: teal fill, white text 20px/600, `box-shadow: 0 3px 0 #D4A017`. Secondary: white fill, 2px teal-line border, teal-dark text.

## Type
- Tamil UI and lessons: Noto Sans Tamil 400/500/600.
- Large letters, wordmark, unit titles: Tiro Tamil 400 (never bold).
- English: Atkinson Hyperlegible 400/700.
- Tamil never italic, never letter-spaced, never split into per-letter elements. Line-height 1.4 or more for Tamil.
- Sizes: wordmark 76, lesson letters 66, page title 27, body 18-20, English secondary 15-18, tab labels 14. Nothing below 14px.
- Self-host all fonts. No Google Fonts link in the app.

## Layout
- Phone: 390 x 844 design size, fluid width. Bottom tab bar 80px (Learn, Practice, Explore, Me).
- Desktop (1024+): left rail with the same four items, content column max 560px centred.
- Touch targets 48px or more. Visible focus rings. Respect prefers-reduced-motion.

## Screens and copy (Tamil / English)
1. **Welcome:** wordmark நூல். "நூல்களின் வழியே தமிழ் கற்போம்" / "Learn Tamil through its classics". Language chips: தமிழ் (selected) | English. Buttons: "தொடங்கு" (Start) and "எனக்குத் தமிழ் தெரியும்" (I already know Tamil).
2. **Level and goal:** "உங்களுக்குத் தமிழ் எவ்வளவு தெரியும்?" / "How much Tamil do you know?" Options: Starter "எனக்குத் தமிழ் எழுத்துகள் தெரியாது" / "I can't read Tamil yet"; Reader "எனக்குத் தமிழ் படிக்கத் தெரியும்" / "I can read Tamil"; Scholar "நான் பழந்தமிழ் நூல்களைப் படிப்பேன்" / "I read classical Tamil". Goal: "தினமும் எவ்வளவு நேரம்?" / "Daily goal": "5 நிமிடம்", "10 நிமிடம்", "15 நிமிடம்". Button "தொடர்க" (Continue).
3. **Learn path:** header: streak lamp + days, leaves, "இலக்கு 2/10" (daily goal progress). Unit banner (ruby): "அலகு 1" / "உயிர் எழுத்துகள்" / "Unit 1 · Vowels" with "தொடர்க". River path of 5 lesson nodes: done (gold, check), current (teal, shows the first letter, saffron ring, bubble "தொடங்கு"), locked (sand, unlit lamp). Parrot Kili beside the current node. Next unit banner locked: "அலகு 2" / "மெய் எழுத்துகள்".
4. **Lesson:** close button, progress bar, prompt "கேட்டு, சரியான எழுத்தைத் தேர்ந்தெடுங்கள்" / "Listen and choose the correct letter", big audio button, "மீண்டும் கேட்க" (listen again), 2x2 letter tiles with the Roman reading below (Starter level), button "சரிபார்க்க" (Check).
5. **Lesson complete:** "பாடம் முடிந்தது!" / "Lesson complete · மிகச் சிறப்பு!"; stats: streak "நாள் 4 / தொடர்ச்சி", "1 / ஓலை" (leaf), "+40 / புள்ளிகள்" (XP); buttons "தவறியவற்றை மீண்டும் பயில்க" and "தொடர்க".
6. **Profile:** "கற்பவர்" / "Learner · Starter"; stats; "என் ஓலைச்சுவடி" / "My Book" (scroll slots, first one sealed); "அமைப்புகள்": மொழி / தமிழ், நிலை / தொடக்கம், எழுத்து அளவு / நடுத்தரம், ஒலி / இயக்கம்.

Not in the design yet (proposed, mark `needs_review` for a native speaker): correct feedback "மிகச் சிறப்பு!", wrong feedback "சரியான விடை:" (The correct answer:), continue "தொடர்க".

## Behaviour
- Levels: Starter shows the Roman reading and English under every Tamil item; Reader shows them on tap; Scholar hides them.
- Wrong answer: show the correct answer and a short reason; the item returns later in the same lesson. No hearts, no lockouts.
- XP: 10 per correct answer, +10 bonus for a perfect lesson. A lesson earns one leaf (ஓலை). A day with one finished lesson lights the streak lamp. One free rest day per week.
- Progress is saved on the device. No sign-in in v1.

## Content for Unit 1 (உயிர் எழுத்துகள்)
12 vowels with Roman reading (ISO 15919 style): அ a, ஆ ā, இ i, ஈ ī, உ u, ஊ ū, எ e, ஏ ē, ஐ ai, ஒ o, ஓ ō, ஔ au. Short (குறில்): அ இ உ எ ஒ. Long (நெடில்): ஆ ஈ ஊ ஏ ஓ, and ஐ ஔ. Lessons: 1) அ ஆ இ ஈ, 2) உ ஊ எ ஏ, 3) ஐ ஒ ஓ ஔ, 4) short vs long, 5) review. All content comes from this table, never from AI-written text.

## Honest limits
- All Tamil interface copy must be reviewed by a native speaker before release.
- Browser voices for Tamil vary by device. The app must say so, and prefer recorded audio files (`/audio/vowel-<roman>.mp3`) when present.
- The Kili parrot and all illustrations are original drawings, in the same style as the reference.
