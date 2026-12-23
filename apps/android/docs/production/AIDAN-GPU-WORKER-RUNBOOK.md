# Pak Guru Aidan GPU Worker Runbook

Status: READY_FOR_LOCAL_GPU_TRIAL  
Experiment: `AIDAN-SEGMENTATION-EXPERIMENT-001`  
Target repository branch: `feature/android-stage-2-core-app`

## Purpose

Run the first real semantic layer-decomposition trial against the exact canonical Aidan source recorded in the experiment manifest. This is an offline/local-worker trial. Do not upload the character artwork to a hosted demo or third-party service unless the owner explicitly approves that transfer.

This runbook does not claim that segmentation, hidden-anatomy reconstruction, 24-layer export, rigging, or Android playback has passed.

## Current gate

The previously inspected worker had CPU-only PyTorch, no CUDA, and about 6 GB RAM. It cannot run the primary See-through model within the project's recorded resource envelope.

The official See-through project documents:
- Python 3.12 environment.
- PyTorch CUDA 12.8 installation path.
- Full pipeline: LayerDiff 3D + Marigold depth + semantic layer extraction.
- Up to 23 semantic layers, not a guaranteed match for the canonical 24-layer Aidan rig.
- An 8 GB peak-VRAM block-swap path at 1280 resolution; standard inference is more demanding.
- Layer decomposition exports a layered PSD and intermediate depth/mask evidence. It is not a complete deformation rig.

## Local worker setup

Use a machine with a compatible NVIDIA GPU and current driver. Confirm available VRAM before installing; do not assume the 8 GB block-swap path will be fast or succeed on every 8 GB card.

```bash
conda create -n see_through python=3.12 -y
conda activate see_through

pip install torch==2.8.0+cu128 torchvision==0.23.0+cu128 torchaudio==2.8.0+cu128 \
  --index-url https://download.pytorch.org/whl/cu128

git clone https://github.com/shitagaki-lab/see-through.git
cd see-through
pip install -r requirements.txt
ln -sf common/assets assets
```

Optional annotator dependencies are not required for the first main-pipeline trial. Install them only if the selected inference path requires them and their licenses/dependencies have been reviewed.

## Prepare the input

1. Obtain the canonical source image through the project's approved asset channel.
2. Verify its SHA-256 against `AIDAN-SEGMENTATION-EXPERIMENT-001.json` before inference.
3. Copy it to a local, untracked path such as `assets/aidan_source.png`.
4. Do not overwrite, resize, recolor, retouch, or otherwise modify the canonical source.
5. Keep generated output outside the repository until it passes review.

## First trial

For an 8 GB-class GPU, try the project's block-swap inference path first:

```bash
python inference/scripts/inference_psd_blockswap.py \
  --srcp assets/aidan_source.png \
  --save_to_psd
```

If the GPU has sufficient headroom for the quantized route, the upstream project also documents:

```bash
pip install -r requirements-inference-bnb.txt
python inference/scripts/inference_psd_quantized.py \
  --srcp assets/aidan_source.png \
  --save_to_psd \
  --resolution 1024
```

Use only one route for the first trial. Record the exact upstream commit, model repository revisions, downloaded weight SHA-256 values, package versions, GPU model/VRAM, peak VRAM, runtime, and all applicable model/code licenses. Stop if the environment or license terms are unclear.

## Required evidence

Collect, do not fabricate:
- Original input SHA-256 and dimensions.
- Output PSD and every exported layer.
- Actual layer count and semantic labels.
- Per-layer dimensions, alpha-channel presence, and non-empty alpha-pixel count.
- Layer order and a composite reconstruction.
- Screenshots/contact sheet for visual QC.
- Hidden-anatomy coverage report for occluded regions.
- Model/code revisions, weight hashes, license identifiers, GPU/runtime measurements.

## Acceptance gates

1. The composite must preserve Aidan's approved face, hair, glasses, facial hair, suit, shirt, proportions, and expression language.
2. Every output layer must be transparent RGBA and aligned to the same 900x1200 canvas. Resizing/cropping to fit is not accepted as a substitute for correct alignment.
3. Map actual semantic outputs to the canonical 24-layer contract. Do not invent a missing 24th layer or split layers by hand to make the count match.
4. Occluded anatomy must be reconstructed and reviewed for continuity before rigging.
5. Compare the composite against both canonical visual references.
6. Measure pivots from accepted anatomy; never guess pivot coordinates.
7. Only after all gates pass may the output be converted into the Android asset-pack manifest and fed into the existing rig/renderer.

## Stop conditions

Stop and report BLOCKED if:
- GPU memory is insufficient or inference repeatedly fails.
- The model output changes Aidan's identity materially.
- A layer is missing, opaque, misaligned, or semantically ambiguous.
- Hidden anatomy is implausible or absent.
- Model/weight licensing or provenance cannot be established.

## Upstream references

- See-through repository and installation/inference instructions: https://github.com/shitagaki-lab/see-through
- Main inference script: https://github.com/shitagaki-lab/see-through/blob/main/inference/scripts/inference_psd.py
- Block-swap inference script: https://github.com/shitagaki-lab/see-through/blob/main/inference/scripts/inference_psd_blockswap.py
