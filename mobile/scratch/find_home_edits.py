import json

transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line_num, line in enumerate(f, 1):
        if "home/index.vue" in line.lower() or "home\\index.vue" in line.lower():
            try:
                data = json.loads(line)
                step = data.get("step_index")
                step_type = data.get("type")
                tool_calls = data.get("tool_calls", [])
                tc_names = [tc.get("name") for tc in tool_calls] if isinstance(tool_calls, list) else []
                print(f"Match on line {line_num}: Step {step}, Type {step_type}, Tools: {tc_names}")
            except Exception as e:
                print(f"Match on line {line_num} but parse error: {e}")
