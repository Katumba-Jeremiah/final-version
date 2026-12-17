# Moving the Pinnacle site to your own hosting and domain

The website is plain files, so any host works. The admin panel adapts to what your host offers.

## 1. Choose hosting
- **Any host** (static files only): the site, statistics (GoatCounter) and the contact form (FormSubmit) work. Edits made in the admin panel are downloaded as an "update package" (.zip) that you upload with the file manager or FTP.
- **Host with PHP 7.3 or newer** (almost every shared or cPanel host): also gives you secure admin sign-in, one-click publishing, picture and video uploads straight from the admin panel, and a contact-form inbox. No GitHub needed.

## 2. Upload
1. Open `api/config.php` and check the two settings: `NOTIFY_EMAIL` (where messages are emailed) and the `SETUP_TOKEN` (a one-time code, keep it private).
2. Upload everything in this folder to your hosting's web root (the folder that holds `index.html`).
3. Visit `https://your-domain/admin.html`. If your host runs PHP you will see "First-time setup": enter the setup code, then choose your own username and a long password.
4. Open Admin > Settings > Run server check. Every line should say yes. If "Can save page edits" or "Can upload pictures" says NO, ask the host (or use the file manager) to make the `data` and `assets` folders writable.

## 3. Domain details
- In `robots.txt` and `sitemap.xml` replace `YOUR-DOMAIN` (and the GitHub placeholder in the sitemap) with your real domain.
- In GoatCounter (Settings > Sites) add your new domain so visits keep counting. Your site code stays the same.
- Use https. Admin sign-in should never be used over plain http.

## 4. Security notes
- Passwords are stored hashed on your server. Sign-in is limited after repeated failures, and every change carries a per-session token.
- Admin uploads are limited to pictures and MP4 videos inside `assets/`, and settings files inside `data/`.
- `api/data/` holds your admin account and messages. It is blocked by `.htaccess` on Apache and LiteSpeed. On an Nginx host ask your provider to deny web access to `api/data/` and `api/config.php`.
- Keep a backup copy of the site folder. The panel also keeps a copy of each settings file it overwrites in `api/data/backups/`.
- These server tools were checked against a simulation, not on a live PHP host. Run the server check and send yourself a test message right after upload.

## 5. Moving off GitHub
GitHub publishing in Settings is optional. Once your own host is live you can ignore it.
