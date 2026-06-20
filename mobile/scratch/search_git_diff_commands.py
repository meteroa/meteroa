import json

transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line in f:
        try:
            data = json.loads(line)
            content = str(data)
            if "diff" in content.lower() and "home" in content.lower():
                print(f"Step {data.get('step_index')}: {data.get('type')}")
        except Exception as e:
            pass
