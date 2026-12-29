# Code Galaxy

See every project you have ever made as one galaxy you can fly through.

![Flying through a galaxy of projects](docs/cover.webp)

Each sun is a project. Each star around it is a file, colored by its language. Your oldest projects are near the center, and the newest are at the end of the arm.

**[Try the demo](https://Hudhaifa-1.github.io/code-galaxy/)** or **[watch the wallpaper version](https://Hudhaifa-1.github.io/code-galaxy/#wallpaper)** (the projects in them are invented)

## Make your own

You need [Node.js](https://nodejs.org) 18 or newer and [git](https://git-scm.com). There is nothing else to install.

### 1. Point it at your projects

Open a terminal and give it the folder that holds all your projects:

```
npx github:Hudhaifa-1/code-galaxy "path/to/your/projects" --name "Your name"
```

![The result in the terminal](docs/step-1.jpg)

### 2. Your galaxy opens in the browser

Press **Start the journey** to fly through your projects in the order you made them.

![The whole galaxy](docs/step-2.jpg)

### 3. Look around

Drag to turn, scroll to zoom and click a sun to see what is in it. Click a language to light up only that one.

![One project up close](docs/step-3.jpg)

### Where your files are

Everything is saved on your computer, in a folder called `my-galaxy` inside your user folder. The terminal shows the full path when it is done.

- **Windows:** `C:\Users\you\my-galaxy`. To open it, paste `%USERPROFILE%\my-galaxy` into the address bar of File Explorer.
- **Mac and Linux:** `~/my-galaxy`

| File | What it is for |
|---|---|
| `galaxy.html` | Your galaxy. One file that works offline, so you can move it or send it to someone |
| `lively-wallpaper.zip` | The live wallpaper for Windows |
| `wallpaper.html` | The same wallpaper as a web page, for a Mac and other apps |

<details>
<summary>Without npx</summary>

Download this project, open a terminal in its folder and run:

```
node scan.js "path/to/your/projects" --name "Your name"
```
</details>

## Ways to show it

| | |
|---|---|
| ![](docs/wallpaper.jpg) | **Live wallpaper.** The galaxy turns slowly and visits a project now and then. |
| ![](docs/site.jpg) | **Behind your website.** A moving background for your portfolio. |
| ![](docs/card.jpg) | **A card to share.** For your GitHub profile or social media. |
| <img src="docs/phone.jpg" width="200"> | **Phone or desktop picture.** A normal image, so nothing extra is needed. |

### Live wallpaper on Windows

1. Install the free app [Lively Wallpaper](https://github.com/rocksdanister/lively).
2. Make your galaxy with the command above, then open your [`my-galaxy` folder](#where-your-files-are).
3. Drag `lively-wallpaper.zip` into the Lively window. Do not unzip it.
4. Click the galaxy in Lively to use it as your wallpaper.

Want to try it first? [Download the demo wallpaper](https://github.com/Hudhaifa-1/code-galaxy/releases/latest/download/demo-wallpaper.zip) and start at step 3 with that file. The projects in it are invented.

It runs at 30 frames per second and stops when Lively pauses it, for example during a full-screen game.

### Other ways

**Live wallpaper on a Mac:** [Plash](https://sindresorhus.com/plash) shows web pages as a wallpaper. Give it your `wallpaper.html`.

**Pictures:** open your galaxy and press **Save a picture**. It saves what you are looking at, so turn the galaxy or fly to a project first.

**Behind your website:** upload `galaxy.html` and put this in your page:

```html
<iframe src="galaxy.html#wallpaper" style="position:fixed; inset:0; width:100%; height:100%; border:0; z-index:-1"></iframe>
```

## Keep it up to date

Run it again without a folder. It remembers your choices:

```
npx github:Hudhaifa-1/code-galaxy
```

Add `--daily` and it updates by itself once a day. On Windows it creates a scheduled task. On Mac and Linux it prints a line for you to add to `crontab`. Use `--no-daily` to stop.

## Privacy

- Everything happens on your computer. Nothing is uploaded, and there is no tracking.
- Your projects are only read, never changed.
- Hidden files such as `.env` are never opened, and email addresses are never saved in the galaxy.
- **Your project names, file names and folder path are inside `galaxy.html`.** Before you put it online, use `--no-names` to leave out file names and the folder path, and `--hide` to leave out whole projects, such as work for a client. Project names always stay visible.
- Upload only `galaxy.html`. The other files in `my-galaxy` are for you.

## Options

| Option | What it does |
|---|---|
| `--name "Sara"` | Calls it "Sara's Code Galaxy" |
| `--hide a,b` | Leaves these projects out |
| `--no-names` | Leaves out file names and the folder path |
| `--me a@b.c` | Another email address you commit with |
| `--out folder` | Puts the result somewhere else |
| `--daily`, `--no-daily` | Starts or stops the daily update |
| `--no-open` | Does not open the browser |
| `--list` | Prints a line for every project |

Your choices are remembered. Give the folder again to start fresh.

## What is counted

Lines are lines of code that are not empty. In a git project, only files that git would track are counted, so build output is left out. Libraries, lock files, generated files, database migrations and minified files are skipped too. Files that a framework creates for you are still counted.

Your commits are found by the email address in your git settings, and by other addresses that sign with the same name. A ring around a sun means other people worked on it too. Projects without git use the dates of their files, which can be wrong if a folder was copied.

A folder that only groups other projects is opened, so `clients/acme` and `clients/zeta` become two suns. Parts of one project, like `shop/frontend` and `shop/backend`, stay together.

## Good to know

- The scanner's tests pass on Windows, Mac and Linux. The galaxy itself has only been viewed on Windows so far. If you try it on a Mac or Linux, please [tell me how it went](https://github.com/Hudhaifa-1/code-galaxy/issues).
- It needs a browser with WebGL 2, which every recent browser has.
- Missing a language? Add one line to `LANG` in `scan.js` and a color to `HEX` in `src/app.js`. Pull requests are welcome.

## How it is built

Plain JavaScript and WebGL 2, with no libraries.

| File | What it does |
|---|---|
| `scan.js` | Reads your projects and writes the galaxy |
| `src/space.js`, `src/gl.js` | Draw the stars, gas, dust and suns |
| `src/app.js` | The journey, the project cards, the wallpaper mode and the pictures |
| `demo/make.js` | Invents the demo projects |
| `test/scan.test.js` | The tests. Run them with `npm test` |

## License

[MIT](LICENSE)
