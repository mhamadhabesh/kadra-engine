# kadra-engine

Compact image-to-video and text-to-image engine files that run on a device with ONNX Runtime.

- `v1/` (image to video) and `v2/` (text and photo to image) hold the engines in parts of at most 90 MB. Join the parts of a file in order.
- `manifest.json` lists every file and part with its size and SHA-256.
- `NOTICE.md` says what was changed. `LICENSE.txt` is the licence of `v1/`, with use restrictions that apply to every user. `LICENSE-APACHE.txt` is the licence of `v2/`.
