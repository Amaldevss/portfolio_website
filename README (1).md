# Amaldev S S — Portfolio

A static portfolio built with plain HTML, CSS and JavaScript, with a Three.js background scene (loaded from a CDN — no build step).

## Run locally

Browsers block ES modules on `file://`, so serve the folder:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Deploy on GitHub Pages

1. Create a repository (e.g. `Amaldevss.github.io` for a root URL, or any name for a project page).
2. Put `index.html`, `style.css`, `main.js`, the `assets/` folder and `README.md` at the repo root and push to `main`.
3. In the repo: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`**.
4. Your site goes live at `https://<username>.github.io/` (or `/<repo>/`).

## Customise

- Colours: CSS variables at the top of `style.css`; 3D palette in `main.js` (`palette` array).
- Content: all text lives in `index.html`.
- Object position per section: `keyframes` array in `main.js`.

## New in this version

- **Hero code editor** – typed, syntax-highlighted code with 3 tabs (`amaldev.py`, `stack.ts`, `terminal`). Edit the `FILES` array in `main.js`.
- **Dark / light theme** – toggle in the nav (circular reveal, remembered in `localStorage`). Colours live in `:root` and `:root[data-theme="light"]` in `style.css`; the 3D scene follows the theme.
- **Holographic ID card** – uses `assets/amaldev.webp`. Hover/tilt, auto-sway on touch devices, tap/click to flip. Edit text in the `#identity` section of `index.html`.
- **Extra motion** – letter-drop headline, rotating role line, tech marquee, scroll progress bar, card spotlight, magnetic buttons, button ripples, animated mobile menu.
- **Mobile** – burger menu, stacked layouts, fluid type, `100svh` sections.
- **Mail** – contact form sends via [FormSubmit](https://formsubmit.co) (no backend). **First submission:** FormSubmit emails `amaldevss05@gmail.com` an activation link – click it once, after that messages arrive normally. If sending fails, the form offers a `mailto:` fallback. Change the address via `EMAIL` in `main.js`.
