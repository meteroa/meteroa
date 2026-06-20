import json
import os

transcript_path = r"C:\Users\ltluo\.gemini\antigravity-ide\brain\eda5e640-ea62-447f-92bb-9854d87bacee\.system_generated\logs\transcript.jsonl"
output_dir = "mobile/scratch/home_recovered"
os.makedirs(output_dir, exist_ok=True)

with open(transcript_path, 'r', encoding='utf-8') as f:
    for line_num, line in enumerate(f, 1):
        try:
            data = json.loads(line)
            step = data.get("step_index")
            step_type = data.get("type")
            
            # Check if it is a VIEW_FILE or PLANNER_RESPONSE containing the view_file tool output
            content = data.get("content", "")
            
            # If the word "home/index.vue" and some code markers are in the content
            # or if it's step 25, 155, 157, 221, 225, 227, 231, 257, 300, 308, 398, 431
            if step in [25, 155, 157, 221, 225, 227, 231, 257, 300, 308, 398, 431]:
                print(f"Checking step {step} (type: {step_type})...")
                # Save the whole JSON object for inspection
                out_path = os.path.join(output_dir, f"step_{step}_{step_type}.json")
                with open(out_path, "w", encoding="utf-8") as out_f:
                    json.dump(data, out_f, indent=2, ensure_ascii=False)
                
                # Check if there is an output field or if it is inside another field
                if "output" in data:
                    print(f"  Found 'output' key (length: {len(data['output'])})")
                    # Let's save the output directly as a vue file
                    with open(os.path.join(output_dir, f"step_{step}_output.vue"), "w", encoding="utf-8") as out_vue:
                        out_vue.write(data["output"])
                elif "content" in data:
                    print(f"  Found 'content' key (length: {len(data['content'])})")
                    with open(os.path.join(output_dir, f"step_{step}_content.txt"), "w", encoding="utf-8") as out_txt:
                        out_txt.write(data["content"])
        except Exception as e:
            print(f"Error on line {line_num}: {e}")
