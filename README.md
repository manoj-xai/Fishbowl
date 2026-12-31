# 🐠 Fishbowl

Your copied text swims. Your secrets get *eaten*.

Fishbowl is a desktop fish tank for Windows, built with Electron. Text you copy appears as a sea animal made of words. Secrets can be fed to a pelican eel, which takes them down to the deep.

## Features

- **Living clipboard:** copied text swims in a small pond on your desktop.
- **Large ocean:** see your animals across five ocean depth zones.
- **Pelican eel vault:** lock a fish, name it, and an eel swallows it.
- **Search:** find a secret by its name.
- **Copy back:** click an eel to copy its secret. The clipboard clears itself shortly after.
- **Encrypted storage:** secrets are saved using Electron's `safeStorage` (Windows encryption).

## Install

Download the installer from the **Releases** page. The app is not code-signed, so Windows may warn you: click **More info → Run anyway**.

## Run from source

Requires [Node.js](https://nodejs.org).

```bash
git clone https://github.com/manoj-xai/Fishbowl.git
cd Fishbowl
npm install
npm start
```

## How to use

1. Copy some text. It swims in as a fish.
2. Click the fish, then click **Lock**.
3. Type a name for the secret.
4. To get it back, click the eel, or use **Search**.

| Shortcut | Action |
|---|---|
| `Ctrl+Alt+B` | Feed the next copied text to the vault |
| `Ctrl+Alt+Q` | Quit |

## Known limits

- There is **no PIN** yet. Anyone using your unlocked computer can copy a secret.
- Windows clipboard history (`Win+V`) may keep copied text.
- Secrets are tied to your Windows account and are not backed up.

## Roadmap

- PIN before copying
- Release and rename secrets
- Cancel while naming

## Author

**Manojkumar R** · [GitHub](https://github.com/manoj-xai) · [LinkedIn](https://www.linkedin.com/in/manojkumar-r-tech/)