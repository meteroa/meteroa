import os
import json

messages_dir = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\messages"

for filename in os.listdir(messages_dir):
    if filename.endswith('.json') and filename != 'read.json' and filename != 'cursor.json':
        filepath = os.path.join(messages_dir, filename)
        print("Checking message file:", filename)
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                content = f.read()
                # Normalize slashes and lower case for checking
                normalized = content.lower().replace('\\\\', '/').replace('\\', '/')
                if "home/index.vue" in normalized:
                    print("Found match in:", filename)
                    data = json.loads(content)
                    with open(f"mobile/scratch/matched_msg_{filename}", 'w', encoding='utf-8') as mf:
                        mf.write(json.dumps(data, indent=2, ensure_ascii=False))
                    print("Saved matched message to matched_msg_" + filename)
        except Exception as e:
            print("Error reading file:", filename, e)
