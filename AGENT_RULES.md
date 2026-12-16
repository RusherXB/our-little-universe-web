# Project Rules — Our Little Universe

## Mandatory Git Commit & Push Rule

After **every** completed feature, bugfix, visual tweak, shader update, or asset change in `D:\Our Little Universe`:

1. Verify `npm run build` passes with zero errors (and run `npm test` to confirm all gameplay/physics/look tests pass).
2. Immediately stage all changes (`git add -A`), commit with a clear conventional commit message (`feat:`, `fix:`, `style:`, `perf:`, `refactor:`, `docs:`, `chore:`), and push to `origin main` (`https://github.com/RusherXB/our-little-universe-web`) so the GitHub repository is always 100% up to date.
3. Never commit personal access tokens, credentials, or `.env` secrets into tracked files.

## Engineering & Preservation Guidelines

- Preserve the visual quality, shaders, camera-reflected water, twilight/daylight lighting, gliding/swimming mechanics, procedural wildlife, and Web Audio synthesis.
