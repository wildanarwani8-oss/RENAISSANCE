# Kaggle GPU Worker: First Smoke Test

This is the first manual worker hand-off test for the Android GPU worker protocol.

## What it does

- Checks whether the Kaggle runtime exposes a CUDA GPU.
- Generates its own synthetic transparent PNG fixture.
- Creates a small job manifest with input and model SHA-256 values.
- Packages two synthetic layer PNGs and a result receipt.
- Verifies artifact hashes and ZIP integrity.

## What it does not do

- It does not run See-through, SAM, or any other AI segmentation model.
- It does not connect to a Kaggle API or use account tokens.
- It does not upload, download, or read any user artwork.
- It does not prove that the Pak Guru Aidan 24-layer production pack can be generated.
- It does not require a GPU; the GPU check is informational only.

## Run

1. Import `renaissance_gpu_worker_smoke_test.ipynb` into a Kaggle Notebook.
2. Select a free GPU accelerator only if one is offered by the account. Availability and quotas vary.
3. Keep Internet disabled. The notebook needs no external downloads.
4. Run all cells.
5. Inspect `/kaggle/working/renaissance_gpu_worker_demo/synthetic-worker-result.zip` and the printed SHA-256 values.

The approval marker in the fixture manifest applies only to generated synthetic data. It is not CEO approval to transfer Pak Guru Aidan source artwork to a cloud provider.

## Next gate

After this smoke test is independently run and its evidence is reviewed, add a real open-source segmentation model in a separate experiment. Before any private Aidan asset is transferred, obtain explicit approval for the exact provider, asset, and purpose.
