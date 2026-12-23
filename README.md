# kadra-engine

Compact image-to-video engine files that run on a device with ONNX Runtime.

- `v1/` holds the engine in parts of at most 90 MB. Join the parts of a file in order.
- `manifest.json` lists every file and part with its size and SHA-256.
- `NOTICE.md` says what was changed. `LICENSE.txt` is the licence, with use restrictions that apply to every user.
