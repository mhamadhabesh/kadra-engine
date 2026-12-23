# Notice of changes

## `v1/` image to video

These files are a Derivative of LTX-Video 2B 0.9.8 distilled by Lightricks Ltd. **The files have been changed**: the weights were converted to ONNX, split into parts, and quantized (4-bit transformer, 8-bit video autoencoder). The text encoder is not included.

Licence: LTXV Open Weights License 0.X, copy in `LICENSE.txt`. Anyone who uses or redistributes these files must comply with it, including paragraph 4 and the use restrictions in Attachment A. Entities with annual revenue of at least $10,000,000 need a commercial licence from Lightricks.

## `v2/` text and photo to image

These files are derived from FLUX.2 [klein] 4B by Black Forest Labs and its text encoder Qwen3-4B by Alibaba Cloud, both under the Apache License 2.0 (copy in `LICENSE-APACHE.txt`). **The files have been changed**: the weights were converted to ONNX, split into parts, and the transformer and text encoder were quantized to 4 bits.

This project is not affiliated with or endorsed by Lightricks, Black Forest Labs or Alibaba Cloud.
