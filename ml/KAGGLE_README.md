# Run the fine-tune on Kaggle (driven by the API)

What the user must do once, by hand (cannot be automated):
1. Create a Kaggle account (kaggle.com).
2. Verify the phone number: Settings > Phone verification. Kaggle gives no GPU and no internet in notebooks until this is done.
3. Settings > API > Create New Token. Put the username and the token (key) into the secure vault form. Never paste it in chat.

What the agent does:
- Writes ~/.kaggle/kaggle.json ({"username": ..., "key": ...}, mode 0600) from the vault, or uses the KAGGLE_API_TOKEN environment variable for new-style tokens.
- `pip install kaggle`, then `sh ml/kaggle/run.sh` (push, poll status every 2 minutes, download output).
- The notebook is a private script with GPU on and internet on. It downloads about 5 GB of public datasets itself, trains
  (about 20 to 40 minutes on a P100/T4; Kaggle gives 30 GPU hours per week), and writes out/backbone.int8.onnx and out/head.json.
- The agent compares the printed held-out numbers with the current model (PlantDoc test: 51% top-1, 13% confident-wrong) and only ships if better.
