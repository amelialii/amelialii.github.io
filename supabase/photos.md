# Share photos to ameliali.com

Select one or more edited images in VSCO Studio, then use **Share → Share to… → Add to ameliali.com**. Each selected image becomes a **public copy** in Supabase as soon as the upload succeeds. Posting on VSCO alone doesn’t trigger an upload.

## 1. Set up Supabase on your Mac

1. In the [Supabase dashboard](https://supabase.com/dashboard), open your project. Under **Storage**, create a new **public** bucket named `portfolio-photos`. Limit it to `image/jpeg` and 5 MB per file. Keep client writes disabled. If you have existing Storage policies, make sure none allow other users to write to this bucket.
2. Generate a new random upload key. On a Mac, this command copies it to your clipboard without printing it. Save it privately in your password manager.

   ```sh
   openssl rand -hex 32 | tr -d '\n' | pbcopy
   ```

3. In **Edge Functions → Secrets**, add `PHOTO_UPLOAD_KEY` with the value you just copied. Use this dedicated key only in Supabase secrets and your private Shortcut. Anyone with the key can upload. Keep Supabase admin keys off the phone and out of GitHub.
4. In **Edge Functions**, create a function via the editor, name it `photos`, replace the starter code with [index.ts](functions/photos/index.ts), and deploy. Open its **Details** and turn off **Verify JWT** for this function only. This allows public reads. The function checks the upload key on every POST.
5. Copy the deployed function URL. The function named `photos` uses the slug `swift-processor`. Open [the public feed](https://cbulirouagjvmnsejmtb.supabase.co/functions/v1/swift-processor) in a browser. An empty bucket should return `[]`. If you see a 401, check the JWT setting. If you see a 503, check the bucket name and the function’s server credentials.

See Supabase’s [dashboard editor](https://supabase.com/docs/guides/functions/quickstart-dashboard), [function secrets](https://supabase.com/docs/guides/functions/secrets), and [JWT setting](https://supabase.com/kb/troubleshooting/edge-function-401-error-response).

## 2. Build the iPhone Shortcut

1. In **Shortcuts**, tap **+** and name it **Add to ameliali.com**.
2. Open **Details** with the ⓘ button. Turn on **Show in Share Sheet** and tap **Done**. Tap the input types at the top of the shortcut and select only **Images**. If available, choose **Stop and Respond** for no input.
3. Add **Repeat with Each** and choose **Shortcut Input** as the list. Put the following actions inside the loop, above **End Repeat**. Tap a field and choose **Select Variable** to reference the output of an earlier action.

   | Action | Settings |
   | --- | --- |
   | **Resize Image** | Set **Repeat Item** to 1600 pixels wide with Auto Height. |
   | **Convert Image** | Convert **Resized Image** to JPEG at about 80% quality. Expand the action and turn **Preserve Metadata** off to omit embedded information such as GPS coordinates. |
   | **URL** | Paste the public function URL from step 1. |
   | **Get Contents of URL** | Choose the **URL** above. Expand the action and set **Method** to **POST**. Under **Headers**, add `X-Photo-Key` with your private upload key. Set **Request Body** to **File** and select the **Converted Image** variable as the file. |

4. After **End Repeat**, add **Show Result** and select **Repeat Results**. Save the shortcut. Keep it private because it contains the upload key.
5. In [VSCO Studio](https://support.vsco.co/en/articles/12698401-how-to-publish-and-share-your-images-on-vsco), select one image you’re comfortable making public, tap **Share → Share to…**, then **Add to ameliali.com**. Allow the connection to your Supabase domain. If VSCO offers only a post link, share the exported image from Apple Photos instead.
6. Look for **Photo uploaded**, then refresh the function URL in a browser. You should see an image URL. Open it to check the photo. A rejected key means the header and secret need to match exactly. For a JPEG error, check that the body is **File → Converted Image**.

Apple explains [sharing images with a shortcut](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-another-app-apd163eb9f95/ios) and [sending a file with POST](https://support.apple.com/guide/shortcuts/apd58d46713f/ios).

## 3. Preview the website

[Photos.jsx](../src/desktop/apps/Photos.jsx) already uses the public feed URL. Run `npm run dev` from the repository root to preview it locally. The live site needs one deployment of the updated app from `main`.

Open or restore Photos to fetch the latest 20 uploads. No further builds are needed for new photos. The display order follows upload time. Uploading twice makes two copies. Older files remain public even after they drop out of the latest 20. To remove a photo, delete its copy from the Supabase bucket. Changes on VSCO won’t affect it.
