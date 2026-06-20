import os

brain_dir = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee"

for root, dirs, files in os.walk(brain_dir):
    for filename in files:
        filepath = os.path.join(root, filename)
        try:
            with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                if "home" in content.lower() and "index.vue" in content.lower():
                    print(f"Match found in file: {os.path.relpath(filepath, brain_dir)} (size: {len(content)} chars)")
        except Exception as e:
            print("Error reading:", filepath, e)
