import json

target_steps = [234, 258, 280, 307, 331]
transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line in f:
        data = json.loads(line)
        step = data.get('step_index')
        if step in target_steps:
            print(f"--- Step: {step}")
            tc = data.get('tool_calls', [])
            for call in tc:
                name = call.get('name')
                args = call.get('args', {})
                if isinstance(args, str):
                    try:
                        args = json.loads(args, strict=False)
                    except Exception as e:
                        pass
                print(f"  Tool: {name}")
                if isinstance(args, dict):
                    if 'TargetFile' in args:
                        print(f"  TargetFile: {args['TargetFile']}")
                    if 'ReplacementChunks' in args:
                        chunks = args['ReplacementChunks']
                        if isinstance(chunks, str):
                            try:
                                chunks = json.loads(chunks, strict=False)
                            except Exception as e:
                                print(f"    Failed to parse chunks string: {e}")
                                print(f"    Chunks string (first 200 chars): {chunks[:200]}")
                        if isinstance(chunks, list):
                            print(f"  ReplacementChunks count: {len(chunks)}")
                            for i, ch in enumerate(chunks):
                                if isinstance(ch, dict):
                                    print(f"    Chunk {i}: Start={ch.get('StartLine')}, End={ch.get('EndLine')}, TargetContentLen={len(ch.get('TargetContent', ''))}, ContentLen={len(ch.get('ReplacementContent', ''))}")
                                    # Print first 200 chars of replacement content
                                    print(f"      ReplacementContent (first 200): {repr(ch.get('ReplacementContent', ''))[:200]}")
                                else:
                                    print(f"    Chunk {i}: {type(ch)}")
                    if 'ReplacementContent' in args:
                        print(f"  ReplacementContent length: {len(args['ReplacementContent'])}")
                        print(f"  ReplacementContent (first 200): {repr(args['ReplacementContent'])[:200]}")
