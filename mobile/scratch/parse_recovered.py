import json
import os

recovered_dir = "mobile/scratch/home_recovered"
for filename in sorted(os.listdir(recovered_dir)):
    if not filename.endswith(".json"):
        continue
    filepath = os.path.join(recovered_dir, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        try:
            data = json.load(f)
            step = data.get("step_index")
            step_type = data.get("type")
            content = data.get("content", "")
            print(f"File: {filename}, Step: {step}, Type: {step_type}, Content Length: {len(content)}")
            # print first 100 characters of content
            print(f"  First 100 chars: {repr(content[:100])}")
            # print keys of data
            print(f"  Keys: {list(data.keys())}")
            # check if there's any other field like tool_result or result
            for key in data:
                if key not in ["content", "step_index", "type", "source", "status", "created_at", "tool_calls"]:
                    val = data[key]
                    print(f"  Other key: {key} (type: {type(val)}, length/value: {len(str(val)) if hasattr(val, '__len__') else val})")
        except Exception as e:
            print(f"Error parsing {filename}: {e}")
