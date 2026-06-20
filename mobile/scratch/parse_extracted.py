import json
import os

extracted_dir = "mobile/scratch/extracted"
for filename in sorted(os.listdir(extracted_dir)):
    if not filename.endswith(".json"):
        continue
    filepath = os.path.join(extracted_dir, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        try:
            data = json.load(f)
            step = data.get("step_index")
            tool_calls = data.get("tool_calls", [])
            print(f"File: {filename}, Step: {step}, Tool Calls Count: {len(tool_calls)}")
            for idx, tc in enumerate(tool_calls):
                name = tc.get("name")
                args = tc.get("args", {})
                if isinstance(args, str):
                    try:
                        args = json.loads(args, strict=False)
                    except:
                        pass
                target = args.get("TargetFile", "") if isinstance(args, dict) else ""
                print(f"  Tool {idx}: {name}, Target: {target}")
                if isinstance(args, dict):
                    if "CodeContent" in args:
                        content_len = len(args["CodeContent"])
                        print(f"    CodeContent length: {content_len} chars")
                        # Write the code content to a file for review
                        out_name = f"mobile/scratch/content_step_{step}_{idx}.vue"
                        with open(out_name, "w", encoding="utf-8") as out_f:
                            out_f.write(args["CodeContent"])
                        print(f"    Saved CodeContent to {out_name}")
                    if "ReplacementChunks" in args:
                        chunks = args["ReplacementChunks"]
                        print(f"    ReplacementChunks: type {type(chunks)}, count {len(chunks) if isinstance(chunks, list) else 'N/A'}")
        except Exception as e:
            print(f"Error parsing {filename}: {e}")
