# Multi-Page Routing Guide

Since TechSeed is a **Multi-Page Website**, you'll want your URLs to look clean (e.g., `techseed.lk/about` instead of `techseed.lk/about.html`) as you add more pages.

Below are the configurations to enable "Extensionless HTML" on your production server.

---

## 1. Apache (.htaccess)
Create a file named `.htaccess` in your root directory and add this. This rule tells Apache: *"If a user asks for /about, look for about.html"*.

```apache
RewriteEngine On

# 1. Remove .html from the URL bar (Redirect)
RewriteCond %{THE_REQUEST} /([^.]+)\.html [NC]
RewriteRule ^ /%1 [NC,L,R=301]

# 2. Serve the .html file internally when the extension is missing
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteCond %{REQUEST_FILENAME}.html -f
RewriteRule ^([^\.]+)$ $1.html [NC,L]
```

---

## 2. Vercel (vercel.json)
Vercel handles this automatically if you enable `cleanUrls`:

```json
{
  "cleanUrls": true
}
```

---

## 3. Netlify (netlify.toml)
Netlify also has a "Pretty URLs" setting in their dashboard, or you can use:

```toml
[[redirects]]
  from = "/*"
  to = "/:splat"
  status = 200
  force = false
```

---

### Important: How to link between pages
Now that you have clean URLs, you should write your links without the `.html` extension in your code:

* **Old way**: `<a href="about.html">About</a>`
* **New way**: `<a href="/about">About</a>`

This ensures that your site feels like a modern web application even as it grows into multiple physical pages.
