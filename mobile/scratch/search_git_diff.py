import json

transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line in f:
        try:
            data = json.loads(line)
            step = data.get('step_index')
            if step > 234:
                # Check if home/index.vue is in the step content or tool outputs
                content = str(data)
                if "home/index.vue" in content:
                    print(f"Step {step} contains home/index.vue reference (type: {data.get('type')})")
                    # If it's a diff or view_file output, print it or save it
                    if data.get('type') in ['RUN_COMMAND', 'VIEW_FILE']:
                        print("Saving content of Step", step)
                        with open(f"mobile/scratch/step_{step}_output.txt", 'w', encoding='utf-8') as sf:
                            sf.write(data.get('content', ''))
        except Exception as e:
            pass
