# Viva Terminal Experience

Deploy-ready static site package for external sharing.

## Contents

- `index.html`: the full interactive demo
- `.nojekyll`: prevents Jekyll processing on GitHub Pages

## Deploy Options

### GitHub Pages

1. Create a new repository.
2. Upload the contents of this folder.
3. Enable `GitHub Pages` for the repository root or the `main` branch.

### Netlify / Vercel

1. Create a new static site.
2. Upload this folder or connect a repo containing this folder.
3. Set the publish directory to the folder root.

### S3 / Any Static Host

1. Upload the folder contents.
2. Set `index.html` as the default document.

## Notes

- No build step is required.
- No backend is required.
- The demo is fully static and browser-based.
