# ameliali.com — Photos Upload Workflow

## Overview

Upload photos directly from my iPhone to the Photos app on
ameliali.com using Apple Shortcuts and Supabase Storage.

No website rebuild or GitHub commit is needed for new photos.

## Daily usage

1. Select one or multiple pictures in Apple Photos or VSCO Studio.
2. Tap Share → add to web.
3. Wait for "Photo uploaded".
4. Reopen the website's Photos app to see the latest uploads.

## Infrastructure

- Supabase project: millybot
- Storage bucket: portfolio-photos (public)
- Edge Function: photos
- Function slug: swift-processor
- Verify JWT: OFF
- Upload secret name: PHOTO_UPLOAD_KEY
- Maximum displayed photos: 50, newest uploads first

### Endpoint

https://cbulirouagjvmnsejmtb.supabase.co/functions/v1/swift-processor

GET returns the latest photo URLs.
POST uploads a JPEG using the private upload key.

## Setting up a new iPhone

First check whether the existing shortcut transferred through
iCloud. If it did, test it before recreating anything.

Otherwise, create a new shortcut in Apple Shortcuts.

### Shortcut settings

- Name: add to web
- Show in Share Sheet: ON
- Accepted input: Images only
- If there's no input: Continue

### Shortcut actions

```text
Receive Images from Share Sheet

Repeat with each item in Shortcut Input
    Resize Image
        Input: Repeat Item
        Width: 1600
        Height: Auto Height

    Convert Image
        Input: Resized Image
        Format: JPEG
        Quality: 80%
        Preserve Metadata: OFF

    URL
        https://cbulirouagjvmnsejmtb.supabase.co/functions/v1/swift-processor

    Get Contents of URL
        URL: URL from previous action
        Method: POST
        Headers:
            Key: X-Photo-Key
            Value: my private upload password
        Request Body: File
        File: Converted Image

End Repeat

Show Content
    Input: Repeat Results
```

## Upload key recovery

The upload password must match the PHOTO_UPLOAD_KEY
secret stored in Supabase.

The SHA256 digest displayed in Supabase cannot be used
as the password.

If I lose the original password, generate a new one
using Mac Terminal:

```sh
openssl rand -hex 32 | tr -d '\n' | pbcopy
```

This copies a random 64-character password to the clipboard.

1. Open Supabase → millybot → Edge Functions → Secrets.
2. Update PHOTO_UPLOAD_KEY with the new password.
3. Update the X-Photo-Key header value in Apple Shortcuts
   with the exact same password.
4. Save the password in a password manager.
5. Test an upload.

Never commit the password to GitHub or include it in
this Markdown document.

## Managing photos

To remove a photo:

Supabase → Storage → portfolio-photos → Select photo → Delete

- Uploaded photos are publicly accessible.
- Uploading the same picture twice creates two copies.
- Older photos remain in storage after leaving the latest 50.
- Deleting a photo from VSCO or Apple Photos does not
  remove its Supabase copy.
- Posting on VSCO alone does not trigger an upload.

## Troubleshooting

### Upload key rejected

Check that X-Photo-Key is the header name and the actual
private password is the header value.

### Send a JPEG

Check Request Body → File → Converted Image.

### Photo storage unavailable

Check the Supabase bucket and Edge Function configuration.

### Check whether uploads worked

Open the endpoint URL in a browser.
It should return a JSON array of photo URLs.

## Relevant repository files

- [src/desktop/apps/Photos.jsx](../src/desktop/apps/Photos.jsx):
  fetches and displays the latest photos.
- [supabase/functions/photos/index.ts](../supabase/functions/photos/index.ts):
  handles public gallery reads and authenticated uploads.
- [supabase/photos.md](../supabase/photos.md):
  original setup documentation.

## Changing phones

The Supabase infrastructure and website code stay unchanged.
Only the Apple Shortcut and its upload password need to
be restored.
