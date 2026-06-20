import json

transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line_num, line in enumerate(f, 1):
        if "recovered_home.vue" in line.lower():
            try:
                data = json.loads(line)
                step = data.get("step_index")
                print(f"Match on line {line_num}: Step {step}, Type {data.get('type')}")
            except Exception as e:
                print(f"Match on line {line_num} but parse error: {e}")
