# HONNE Lift

On-device Android lift, body-composition and goal tracker for an Upper/Lower/Upper program. Web app (vanilla JS, no build step) wrapped with Capacitor; GitHub Actions builds a signed APK and publishes it to Releases on every push to `main`.

- `www/` app source. `www/program.js` is the default program (Block 1). Other programs import from Settings as `honne-program/1` JSON (see `programs/`).
- Data lives on the phone (WebView localStorage). Export/restore a JSON backup from Settings.
- Signing secrets: `KEYSTORE_B64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`. Keep the keystore: losing it means updates cannot install over the existing app.

Local preview: open `www/index.html` in a browser.
