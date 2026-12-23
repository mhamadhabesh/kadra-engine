# Notice of changes

## `v1/` image to video

These files are a Derivative of LTX-Video 2B 0.9.8 distilled by Lightricks Ltd. **The files have been changed**: the weights were converted to ONNX, split into parts, and quantized (4-bit transformer, 8-bit video autoencoder). The text encoder is not included.

Licence: LTXV Open Weights License 0.X, copy in `LICENSE.txt`. Anyone who uses or redistributes these files must comply with it, including paragraph 4 and the use restrictions in Attachment A. Entities with annual revenue of at least $10,000,000 need a commercial licence from Lightricks.

## `v2/` text and photo to image

These files are derived from FLUX.2 [klein] 4B by Black Forest Labs and its text encoder Qwen3-4B by Alibaba Cloud, both under the Apache License 2.0 (copy in `LICENSE-APACHE.txt`). **The files have been changed**: the weights were converted to ONNX, split into parts, and the transformer and text encoder were quantized to 4 bits.

## `v3/` text to speech

These files are Supertonic 3 by Supertone Inc. **The files have been changed** only by splitting them into parts and renaming them; the weights are the originals.

Licence: BigScience Open RAIL-M, copy in `LICENSE-OPENRAIL.txt`. Anyone who uses or redistributes these files must comply with it, including the use-based restrictions in paragraph 5 and Attachment A: for example, no impersonation of others without their consent, no harm to minors, no false information meant to harm others, and generated speech must be disclosed as machine generated.

This project is not affiliated with or endorsed by Lightricks, Black Forest Labs, Alibaba Cloud or Supertone.
