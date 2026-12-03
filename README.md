# Club Register — Vue.js front end

Front end for the Club Register coursework (CST3144). Vue 3, no router, no state library, data loaded with `fetch`.

- GitHub repository: `REPO_URL`
- GitHub Pages: `PAGES_URL`
- Back end repository: `SERVER_REPO_URL`
- Lessons endpoint: `API_URL`

## Run locally

```powershell
npm ci
npm run dev
```

The site opens on <http://localhost:5175> and calls `http://127.0.0.1:3315` unless `VITE_REGISTER_API` is set.

## Build for GitHub Pages

```powershell
npm run build
```

`.env.production` points the build at the Render back end. The build output is committed in `docs/`, which is the branch folder GitHub Pages serves.
