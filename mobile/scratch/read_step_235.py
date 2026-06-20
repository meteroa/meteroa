import json

transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line in f:
        try:
            data = json.loads(line)
            if data.get('step_index') == 235:
                print("Step 235 Type:", data.get('type'))
                print("Step 235 Content:")
                # Save it to a file
                with open("mobile/scratch/step_235_content.txt", "w", encoding="utf-8") as out:
                    out.write(data.get('content', ''))
                print("Wrote content to mobile/scratch/step_235_content.txt")
        except Exception as e:
            pass
