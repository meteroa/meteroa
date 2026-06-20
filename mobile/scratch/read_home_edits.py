import json
transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"
with open(transcript_path, 'r', encoding='utf-8') as f:
    for line in f:
        try:
            data = json.loads(line)
            if data.get('step_index') == 234:
                tc = data['tool_calls'][0]
                rep = tc['args']['ReplacementChunks']
                print("Length:", len(rep))
                print("Slice 2020 to end:", repr(rep[2020:]))
                print("Chars 2020 to end:", [ord(c) for c in rep[2020:]])
                try:
                    json.loads(rep, strict=False)
                except Exception as ex:
                    print("strict=False error:", ex)
        except Exception as e:
            print("Outer error:", e)
