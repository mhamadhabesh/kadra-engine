# kadra-engine

Compact image-to-video, text-to-image and text-to-speech engine files that run on a device with ONNX Runtime.

- `v1/` (image to video), `v2/` (text and photo to image) `v3/` (text to speech) and `v4/` (in-between frames, Arabic to English) hold the engines in parts of at most 90 MB. Join the parts of a file in order.
- `v5/` is the current engine: compact text to image and image to video (about 1.5 GB). **Built with Llama.** Newer app versions use `v3/`, `v4/` and `v5/` only.
- `manifest.json` lists every file and part with its size and SHA-256.
- `NOTICE.md` says what was changed. `LICENSE.txt` is the licence of `v1/`, with use restrictions that apply to every user. `LICENSE-APACHE.txt` is the licence of `v2/`. `LICENSE-OPENRAIL.txt` is the licence of `v3/`, also with use restrictions. `LICENSE-MIT.txt` and `NOTICE.md` cover `v4/`. `NOTICE.md` lists the licence of each file in `v5/`; `LICENSE-LLAMA.txt` covers its text part.

- `v9/` writes down speech (Whisper Small, about 250 MB). The app downloads it only when speech must be written and the device cannot do it.
- `v10/` is the runner for the optional strong engines in the desktop app (stable-diffusion.cpp, built here from a pinned commit; Vulkan for NVIDIA, AMD and Intel cards, Metal for Apple silicon).

## Development (branch `develop`)

- `engine/`: the code that runs the files above (pictures, motion, speech, translation, voice identities).
- `registry/`: every model we studied with its official source, licence, size and status, automatic fallback, and a tool that finds new ones.
- `PROJECT_MEMORY/`: what is done, what is left, decisions and known issues.
- `tests/`: `node tests/scenes.test.mjs`, `node tests/voices.test.mjs`, `python3 tests/engines_test.py` and `python3 tests/team_test.py`.
- `.github/workflows/check.yml`: every change runs those tests on Linux, Windows and macOS, and makes real speech on each.
- `library/`: open components for film making, with field, link, declared licence and state. `candidate` means found and licence declared as commercial; `approved` means we ran it ourselves. Licences are as declared by each author: read them before use.
- `studio/`: the strong engines working as one team on a computer with a graphics card: one description in, one checked film out. Start with `studio/README.md`.
