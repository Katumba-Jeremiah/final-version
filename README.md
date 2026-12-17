# Pinnacle Agribusiness Co. Ltd, Website

Static HTML/CSS/JS site. No build step. Deploys as-is to GitHub Pages, Netlify or any static host.

## Pages
- `index.html` Home (coffee first, kept brief)
- `services.html` Services and Our work (Pinnacle Coffee, Nutrition, Consultation, gallery)
- `about.html`, `team.html`, `contact.html`
- `admin.html` Staff control panel (not linked from the menu, set to noindex)
- `404.html`, `robots.txt`, `sitemap.xml`

## Before publishing
1. In `robots.txt` and `sitemap.xml` replace `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/` with your live address.
2. Send one test enquiry from the contact page (or Admin > Enquiries). The form service emails pinnacleagribusiness@gmail.com once to activate; confirm it, and all later messages arrive normally.
3. Sign in to `admin.html` and change the password (Admin > Security), then paste the generated block into `js/admin-config.js`.
4. In `data/site.json` (or Admin > Site content) set the exact Facebook page URL.

## Admin panel
Edits contact details, social links, the announcement leaf (a leaf that floats across the screen with your message) and the form endpoint. Preview shows on your browser; click Download site.json and replace `data/site.json` to publish. The sign-in is client side (PBKDF2 hash), so it keeps casual visitors out but is not server-grade security.

## Theme
Light and dark themes switch the logo too (`assets/logo-light.png`, `assets/logo-dark.png`).

## Admin: statistics, editing and publishing
- **Statistics** reads visitor numbers from GoatCounter (free). Create an account, then in Admin > Settings enter the site code and an API token. The tracker (`js/track.js`) starts once the site code is published in `data/site.json`. It records visits, WhatsApp/phone/email/social clicks, messages sent and active time on site. No cookies; Do Not Track is respected. "View demo data" previews the layout with sample numbers.
- **Edit pages** changes any text; saved to `data/content.json`.
- **Pictures and videos** replaces any existing picture or video in place (images are resized for you; videos must be MP4 under 25 MB).
- **Gallery** adds pictures and videos to the Our work gallery (`data/gallery.json`).
- **Publish** saves changes to your own server (PHP host), or to GitHub if you connected it, or gives you an update package (.zip) to upload on any host.
- The repository root must be the website root (index.html at the top).

## Hosting
See HOSTING.md for moving to your own host and domain (admin sign-in, publishing and inbox work on any PHP host; everything also works as plain static files).
