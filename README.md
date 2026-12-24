# kadra-engine

Compact image-to-video, text-to-image and text-to-speech engine files that run on a device with ONNX Runtime.

- `v1/` (image to video), `v2/` (text and photo to image) `v3/` (text to speech) and `v4/` (in-between frames, Arabic to English) hold the engines in parts of at most 90 MB. Join the parts of a file in order.
- `manifest.json` lists every file and part with its size and SHA-256.
- `NOTICE.md` says what was changed. `LICENSE.txt` is the licence of `v1/`, with use restrictions that apply to every user. `LICENSE-APACHE.txt` is the licence of `v2/`. `LICENSE-OPENRAIL.txt` is the licence of `v3/`, also with use restrictions. `LICENSE-MIT.txt` and `NOTICE.md` cover `v4/`.
