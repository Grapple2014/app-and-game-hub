# App And Game Hub

A local-first static web app for saving arcade game projects, web links, and local app or folder references in one place.

## Run locally

If you want to run the included local server:

```bash
node server.mjs
```

Then open `http://localhost:4173`.

You can also open `index.html` directly, but the local server gives a more realistic browser environment.

## Deploy to GitHub Pages

This repo is set up to deploy automatically with GitHub Pages through GitHub Actions.

1. Create a new GitHub repository.
2. Push this project to the `main` branch.
3. In GitHub, go to `Settings` -> `Pages`.
4. Under `Build and deployment`, set `Source` to `GitHub Actions`.
5. Push future changes to `main` and GitHub will publish the site automatically.

## Notes

- The app stores data in browser `localStorage`, so each browser/device keeps its own saved items.
- `Local Path` entries are saved as references only. Browsers on hosted sites cannot directly launch local apps or files.
