# VISHAL K.R. — Graphic Designer & Video Editor Portfolio

This portfolio includes your existing 44 graphic-design projects, profile photo, video gallery and a private admin page for adding new work.

## IMPORTANT: How to open the website on Windows

Do **not** double-click `index.html`. The gallery loads project details from the local server, so opening the HTML file directly will make the uploaded projects appear missing.

1. Extract the entire ZIP file to a normal folder (for example, `Documents\vishal-portfolio`).
2. Install **Node.js 18 or newer** from https://nodejs.org/ if it is not already installed.
3. Open the extracted `vishal-portfolio` folder.
4. Double-click **START_PORTFOLIO.bat**.
5. Enter a password when asked. This password protects the Admin page.
6. Keep the black command window open while using the website.

Open these addresses in your browser:
- Website: http://localhost:3000
- Admin/upload page: http://localhost:3000/admin.html

## Upload your own designs and videos

1. Open `http://localhost:3000/admin.html`.
2. Log in using the password you entered in `START_PORTFOLIO.bat`.
3. Choose **Graphic design** to upload JPG, PNG, WebP or GIF images. You can select multiple images.
4. Choose **Video editing** to upload MP4, MOV or WebM videos.
5. Choose **Profile photo** to replace the homepage portrait.
6. Add titles, categories and descriptions, then upload.

The public portfolio reads these uploads automatically. Refresh the website to see the changes.

## Where your files are stored

- `assets/works/` — the original 44 sample portfolio images included in this ZIP.
- `assets/profile.jpg` — the current profile photo.
- `uploads/` — new files uploaded through Admin.
- `data/projects.json` — project information.
- `data/settings.json` — selected profile photo.

Back up the complete folder. Do not move or rename individual files inside it unless you also update their references.

## Troubleshooting

- **Gallery is empty or images are missing:** make sure you started `START_PORTFOLIO.bat` and opened `http://localhost:3000`, not the `index.html` file directly.
- **Admin login fails:** use the password entered when the server window started. Restart the server and enter a new password if needed.
- **Website stops working after closing the black window:** this is expected. Start it again using `START_PORTFOLIO.bat`.

## Publishing online

This is a Node.js website with file uploads. It needs a hosting provider that supports Node.js and persistent disk storage. A static-only host such as GitHub Pages cannot save Admin uploads. Set a strong `ADMIN_PASSWORD`, enable HTTPS and persistent storage before publishing publicly.


## Video upload tips
- Recommended format: MP4 (H.264 video + AAC audio).
- Also supported: WebM and MOV. Maximum file size: 1 GB per video.
- Upload videos from Admin > Video editing. Wait for the upload message to say `1 of 1 uploaded` (or the matching number) before leaving the page.
- The video thumbnail is optional; if the browser cannot generate one, the video itself should still upload.
