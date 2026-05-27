# Bingo Night Kit

Bingo Night Kit is a clean, single-page host tool for real-life 75-ball bingo games. It helps one host generate printable bingo cards, run a caller board, manually mark cards, and check winners by card number.

It is intentionally simple: vanilla HTML, CSS, and JavaScript only. There is no backend, framework, or database.

## How To Use

Open `index.html` in a browser, or host the folder on GitHub Pages.

The app has five main sections:

- Setup: generate a new set of cards.
- Caller: draw or manually toggle called numbers.
- Win Pattern: choose the active winning pattern.
- Winners: see cards that currently match the selected pattern.
- Cards: view, mark, select, and print generated cards.

## Generate Cards

In Setup, enter a number from 1 to 50 and choose **Generate Cards**.

Cards are numbered from 1 to the amount generated. Each card uses standard 75-ball bingo ranges:

- B: 1-15
- I: 16-30
- N: 31-45
- G: 46-60
- O: 61-75

The center square is FREE and is always marked. Generating a new card set replaces the current cards, clears marks and winners, and keeps called numbers unless you choose **New Game / Clear All**.

## Run The Caller

Use **Draw Next Number** to randomly draw from balls that have not been called.

You can also click any number on the caller board:

- Clicking an uncalled number marks it called and adds it to history.
- Clicking a called number removes it from history.
- **Undo Last Draw** removes the most recent item in call history.
- **Reset Called Numbers** clears only caller state.

Important: the caller does not mark cards automatically.

## Manually Mark Cards

Turn on **Marking Mode** before clicking card spaces. When Marking Mode is off, card spaces cannot be changed, which helps prevent accidental marks while scrolling, reviewing, or printing.

In Marking Mode:

- Click a non-FREE square to mark it.
- Click it again to unmark it.
- The FREE square is always marked and cannot be toggled.
- You may mark any square, even if that number has not been called.

## Win Patterns

Choose a pattern in the Win Pattern section:

- Standard Bingo: any full row, full column, or full diagonal
- Four Corners
- Blackout
- Postage Stamp: any 2x2 block in one of the four corners
- X Pattern: both diagonals
- Outside Frame: all outer-edge spaces

Changing the pattern immediately recalculates winners. The preview shows the selected pattern.

## Winner Detection

Winner detection uses only manually marked card spaces plus the FREE space. It does not use the caller history.

The app checks winners automatically whenever you mark or unmark a square. You can also choose **Check Winners** at any time.

Winning cards are highlighted, and the exact winning cells are emphasized. If a card wins in more than one way, all currently winning cells for that card are highlighted.

## Print All Cards

Choose **Print All** in the Cards section. The print layout is optimized for US Letter portrait, with two cards per page by default.

Printed cards show only the card number, B-I-N-G-O headers, numbers, and FREE space. App controls and manual marked states are hidden while printing.

## Print Selected Cards

Use each card's print checkbox, or choose **Select All** and **Clear Selection**. Then choose **Print Selected**.

Print selections are temporary and are not saved.

## Persistence

Bingo Night Kit saves game state in `localStorage` on the same browser and device.

Saved data includes:

- Generated cards
- Marked squares
- Called numbers
- Selected win pattern
- Compact mode preference
- Section collapse preferences

If saved data is missing or invalid, the app starts fresh.

## Clear The Game

Choose **New Game / Clear All** to remove all cards, marks, called numbers, winners, saved settings, and localStorage data for the app.

## Deploy On GitHub Pages

1. Create a GitHub repository.
2. Add `index.html`, `style.css`, `script.js`, and `README.md`.
3. Commit and push the files.
4. In the repository settings, open **Pages**.
5. Set the source to your main branch and root folder.
6. Save, then open the GitHub Pages URL when it finishes publishing.

Because the app is static and uses only browser storage, it works well on GitHub Pages without any server setup.
