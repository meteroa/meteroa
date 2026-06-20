import json
import os

steps = [198, 202, 234, 409, 454, 458]
transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"
output_dir = "mobile/scratch/extracted"
os.makedirs(output_dir, exist_ok=True)

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line in f:
        try:
            data = json.loads(line)
            step = data.get("step_index")
            if step in steps:
                print(f"Extracting step {step}...")
                with open(os.path.join(output_dir, f"step_{step}.json"), "w", encoding="utf-8") as out:
                    json.dump(data, out, indent=2, ensure_ascii=False)
        except Exception as e:
            print("Error parsing line:", e)
