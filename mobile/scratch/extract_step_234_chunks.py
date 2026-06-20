import json

with open("mobile/scratch/extracted/step_234.json", "r", encoding="utf-8") as f:
    data = json.load(f)

tool_calls = data.get("tool_calls", [])
print(f"Tool calls count: {len(tool_calls)}")
for i, tc in enumerate(tool_calls):
    name = tc.get("name")
    args = tc.get("args", {})
    if isinstance(args, str):
        try:
            args = json.loads(args, strict=False)
        except Exception as e:
            print("Failed to parse args string:", e)
    
    print(f"Tool {i}: {name}")
    if isinstance(args, dict):
        print(f"  Keys: {list(args.keys())}")
        if "ReplacementChunks" in args:
            chunks_str = args["ReplacementChunks"]
            print(f"  ReplacementChunks type: {type(chunks_str)}")
            print(f"  ReplacementChunks length: {len(chunks_str)}")
            try:
                chunks = json.loads(chunks_str, strict=False) if isinstance(chunks_str, str) else chunks_str
                print(f"  Successfully parsed chunks. Count: {len(chunks)}")
                for j, ch in enumerate(chunks):
                    print(f"    Chunk {j}: StartLine={ch.get('StartLine')}, EndLine={ch.get('EndLine')}")
                    # Write each chunk to a separate file
                    with open(f"mobile/scratch/chunk_{j}_rep.vue", "w", encoding="utf-8") as chunk_f:
                        chunk_f.write(ch.get("ReplacementContent", ""))
                    with open(f"mobile/scratch/chunk_{j}_tgt.vue", "w", encoding="utf-8") as chunk_f:
                        chunk_f.write(ch.get("TargetContent", ""))
                    print(f"      Wrote chunk {j} target and replacement content.")
            except Exception as e:
                print("  Failed to parse ReplacementChunks:", e)
