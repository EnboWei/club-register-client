# Club Register — Vue.js front end

Front end for the CST3144 coursework (student M01136719). Vue 3 with `fetch`; no router, no state library.

## Submitted links

| Item | URL |
| --- | --- |
| [Vue.js App] GitHub repository | https://github.com/EnboWei/club-register-client |
| [Vue.js App] GitHub Pages (live) | https://enbowei.github.io/club-register-client/ |
| [Express.js App] GitHub repository | https://github.com/EnboWei/club-register-server |
| [Express.js App] Render route for all lessons | https://m01136719-club-register.onrender.com/lessons |

## Run locally

```powershell
npm ci
npm run dev
```

The site opens on <http://localhost:5175> and calls `http://127.0.0.1:3315` unless `VITE_REGISTER_API` is set.

## Build for GitHub Pages

`npm run build` writes `dist/`, which is copied into `docs/`. GitHub Pages serves `main` / `docs`.
`.env.production` points the build at the Render back end.
