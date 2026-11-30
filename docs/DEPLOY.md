# Deploying to spindostofficial.com with aaPanel

The repository holds the source. The server pulls it from GitHub and builds the site; the web root is the
built `dist/` folder, never the repository root.

## Server needs
- Node.js 22.12 or later (or 20.19 or later). In aaPanel: App Store → Node.js version manager.
- Git.

## First time
1. Point the domain's DNS at the server: an `A` record for `spindostofficial.com` and for `www` (or a `CNAME` for `www`).
2. aaPanel → Website → Add site → domain `spindostofficial.com` (add `www.spindostofficial.com` too). PHP: pure static.
3. In the terminal:
   ```
   cd /www/wwwroot
   git clone https://github.com/SpiderMonkeyxOxO-pixie/QweSpinDost-New-Static.git spindostofficial.com-src
   cd spindostofficial.com-src
   npm ci
   npm run build
   ```
4. aaPanel → the site → Site directory: set it to `/www/wwwroot/spindostofficial.com-src/dist`.
5. Nginx: paste `deploy/nginx-rewrite.conf` into the site's "URL rewrite" box. Apache: nothing to do, `dist/.htaccess` is already there.
6. SSL → Let's Encrypt for both names, then switch on "Force HTTPS". With Nginx, also add a redirect from `www` to `spindostofficial.com` (aaPanel → Redirect).

## Each update
```
cd /www/wwwroot/spindostofficial.com-src
git pull
npm ci
npm run build
```
The build replaces `dist/` in place. Use `npm run build`, never `npm run build:demo` (the demo build is noindex and carries the simulated agent dashboard).

## Check after deploying
- `https://spindostofficial.com/` loads, and `/Aviator-by-Spribe`, `/blog/`, `/learn/` open without `.html`.
- A made-up address such as `/no-such-page` shows the SpinDost 404 page.
- `https://spindostofficial.com/robots.txt` reads `Allow: /` and names the sitemap.
- `https://www.spindostofficial.com/` and `http://` both redirect to `https://spindostofficial.com/`.
- Submit `https://spindostofficial.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
