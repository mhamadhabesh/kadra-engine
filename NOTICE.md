# Notice of changes

## `v1/` image to video

These files are a Derivative of LTX-Video 2B 0.9.8 distilled by Lightricks Ltd. **The files have been changed**: the weights were converted to ONNX, split into parts, and quantized (4-bit transformer, 8-bit video autoencoder). The text encoder is not included.

Licence: LTXV Open Weights License 0.X, copy in `LICENSE.txt`. Anyone who uses or redistributes these files must comply with it, including paragraph 4 and the use restrictions in Attachment A. Entities with annual revenue of at least $10,000,000 need a commercial licence from Lightricks.

## `v2/` text and photo to image

These files are derived from FLUX.2 [klein] 4B by Black Forest Labs and its text encoder Qwen3-4B by Alibaba Cloud, both under the Apache License 2.0 (copy in `LICENSE-APACHE.txt`). **The files have been changed**: the weights were converted to ONNX, split into parts, and the transformer and text encoder were quantized to 4 bits.

## `v3/` text to speech

These files are Supertonic 3 by Supertone Inc. **The files have been changed** only by splitting them into parts and renaming them; the weights are the originals.

Licence: BigScience Open RAIL-M, copy in `LICENSE-OPENRAIL.txt`. Anyone who uses or redistributes these files must comply with it, including the use-based restrictions in paragraph 5 and Attachment A: for example, no impersonation of others without their consent, no harm to minors, no false information meant to harm others, and generated speech must be disclosed as machine generated.

## `v4/` in-between frames and Arabic to English

- `rife.onnx` is RIFE 4.25 lite (Practical-RIFE by hzwer, model code and weights from vs-rife by HolyWu), MIT License, copy in `LICENSE-MIT.txt`. **Changed**: converted to ONNX.
- `t_enc.onnx` and `t_dec.onnx` are OPUS-MT `opus-mt-ar-en` by the Language Technology Research Group at the University of Helsinki (Jörg Tiedemann and Santhosh Thottingal, "OPUS-MT: Building open translation services for the World"). The model page states Apache License 2.0 (copy in `LICENSE-APACHE.txt`) and the project repository https://github.com/Helsinki-NLP/Opus-MT states CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/). **Changed**: converted to ONNX and quantized to 8 bits.

## `v5/` compact text to image and image to video

**Built with Llama.** Llama 3.2 is licensed under the Llama 3.2 Community License, Copyright © Meta Platforms, Inc. All Rights Reserved.

- `n_t0.onnx`, `n_t1.onnx`, `n_emb.bin`: Llama-3.2-1B-Instruct text part (used only to read the prompt). Llama 3.2 Community License, copy in `LICENSE-LLAMA.txt`, with Meta's Acceptable Use Policy (https://www.llama.com/llama3_2/use-policy). **Changed**: converted to ONNX, split in two, quantized to 4 bits, the output layer removed.
- `n_net.onnx`: Nitro-E, Copyright (c) 2025 Advanced Micro Devices, Inc., MIT License. **Changed**: converted to ONNX and quantized to 4 bits.
- `n_dec.onnx`, `n_enc.onnx`: TAESANA (taesd) by Ollin Boer Bohan, Copyright (c) 2023, MIT License. **Changed**: converted to ONNX.
- `n_face.onnx`: YuNet face detector from OpenCV Zoo, Copyright (c) 2020 Shiqi Yu, MIT License. Unchanged apart from the file name.
- `m_net.onnx`: MobileI2V by hustvl, code Apache License 2.0 (`LICENSE-APACHE.txt`), weights MIT License. **Changed**: converted to ONNX and quantized to 4 bits.
- `m_dec.onnx`: Turbo-VAED-LTX decoder by hustvl, MIT License. **Changed**: converted to ONNX and quantized to 8 bits.
- `m_enc.onnx`: video encoder of LTX-Video by Lightricks Ltd., LTXV Open Weights License 0.X, copy in `LICENSE.txt`, with the use restrictions in its Attachment A. **Changed**: converted to ONNX and quantized to 8 bits.

## `v6/` other languages to English

One file per language: the translation models of Firefox Translations by Mozilla (https://github.com/mozilla/translations), Mozilla Public License 2.0, copy in `LICENSE-MPL.txt`. **Changed** only by joining the three published files of each language (model, shortlist, vocabulary) into one file with a 12-byte header; the contents are the originals. Source form: https://github.com/mozilla/firefox-translations-models and the registry linked there.

## `v7/` clear faces and details

- `sharp.onnx`: Real-ESRGAN `realesr-general-x4v3` by Xintao Wang and contributors (https://github.com/xinntao/Real-ESRGAN), BSD 3-Clause License, copy in `LICENSE-BSD.txt`. **Changed**: the two published weight files (`x4v3` and `wdn-x4v3`) mixed 0.3 / 0.7, converted to ONNX.
- `rife2.onnx`: the RIFE network of `v4/` (MIT License, same authors and changes as listed there). **Changed**: a second output added that moves a picture of twice the size with the same motion.

## `v8/` picture check

- `n_see.onnx`: D-FINE small, `obj2coco` weights, by Yansong Peng and contributors (https://github.com/Peterande/D-FINE), Apache License 2.0, copy in `LICENSE-APACHE.txt`; ONNX conversion by onnx-community. Unchanged apart from the file name.
- `n_look.onnx`: eDifFIQA (T), face image quality model by Žiga Babnik, Peter Peer and Vitomir Štruc (https://github.com/LSIbabnikz/eDifFIQA), from OpenCV Zoo, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Unchanged apart from the file name.
- `n_palm.onnx`: palm detector from MediaPipe Hands by Google (https://github.com/google/mediapipe), ONNX conversion from OpenCV Zoo, Apache License 2.0, copy in `LICENSE-APACHE.txt`. Unchanged apart from the file name.

## `v9/` speech to text

- `h_enc.onnx`, `h_dec.onnx`: Whisper Small by OpenAI (https://github.com/openai/whisper), Copyright (c) 2022 OpenAI, MIT License (published on Hugging Face under Apache License 2.0); ONNX conversion and 8-bit quantization by onnx-community. Unchanged apart from the file names.
- `h_words.bin`: the word table of the same model. **Changed**: rewritten as a compact list (length byte, then text).

The MIT License text is in `LICENSE-MIT.txt`; the copyright holders of the parts above are the ones named here.

This project is not affiliated with or endorsed by Lightricks, Black Forest Labs, Alibaba Cloud, Supertone, Meta, AMD, hustvl, Ollin Boer Bohan, OpenCV, Xintao Wang, Mozilla, hzwer, HolyWu, the D-FINE authors, OpenAI or the University of Helsinki.

## `v10/` runner for the optional strong engines on computers

- `run_win.0`, `run_linux.0`, `run_mac.0`: one compressed folder per system with stable-diffusion.cpp by leejet and contributors and ggml by Georgi Gerganov and contributors, MIT License; with libwebm (BSD 3-Clause) and libwebp (BSD 3-Clause). Built from the unchanged source at commit 39427e52206705306145d612ba1cdbe0596aa8c3 by `.github/workflows/runner.yml` and `runner-mac.yml`. The licence texts are inside each folder. The Windows folder also has the Microsoft Visual C++ runtime files that Microsoft allows to be redistributed.

## `studio/`

- `studio/sounds/`: recordings released under CC0 1.0 by the authors named in `studio/sounds/sounds.json`, trimmed and levelled; and original Kadra music.
- `studio/kadra_eye.onnx`: D-FINE detector (Apache-2.0). `kadra_face.onnx`: YuNet (MIT). `kadra_look.onnx`: eDifFIQA (CC-BY-4.0, https://github.com/opencv/opencv_zoo). `kadra_palm.onnx`: palm detector from OpenCV Zoo (Apache-2.0). `kadra_same.onnx`: SFace (Apache-2.0).
- `studio/data/`: text guides for the motion engine and the built-in Kadra voices, covered by the licences of `v1/` and `v3/`.
- The large engines are not in this repository. `studio/get.py` downloads them from their official pages: Krea 2 Turbo (Krea 2 Community Licence, with a yearly revenue limit and a content filter requirement), Z-Image Turbo, Qwen Image Edit 2511 and Wan 2.2 (Apache-2.0).

## v12: lips that follow the speech (desktop)

Stored compressed without any loss (Brotli). Used only on characters that Kadra itself draws, never on photographs of real people.

- `l_net.onnx`: MuseTalk 1.5 by Lyra Lab, Tencent Music Entertainment (https://github.com/TMElyralab/MuseTalk), MIT License. **Changed**: converted to ONNX, weights stored in 8 bits.
- `l_out.onnx`: picture decoder `sd-vae-ft-mse` by Stability AI, MIT License. **Changed**: converted to ONNX, weights stored in 16 bits.
- `l_in.onnx`: TAESD encoder by Ollin Boer Bohan, Copyright (c) 2023, MIT License. **Changed**: converted to ONNX.
- `l_ear.onnx`: encoder of Whisper Tiny by OpenAI, Copyright (c) 2022 OpenAI, MIT License. **Changed**: converted to ONNX.
