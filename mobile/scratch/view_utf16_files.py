import os

files = ["mobile/scratch/home_write.txt", "mobile/scratch/home_replace.txt", "mobile/scratch/previous_home_edit.json"]
for filepath in files:
    if os.path.exists(filepath):
        print(f"--- File: {filepath} ---")
        # Try UTF-16LE, UTF-16, UTF-8
        for enc in ["utf-16-le", "utf-16", "utf-8", "gbk"]:
            try:
                with open(filepath, "r", encoding=enc) as f:
                    content = f.read()
                print(f"  Successfully read using {enc} ({len(content)} chars)")
                print(f"  First 200 chars: {repr(content[:200])}")
                print(f"  Last 200 chars: {repr(content[-200:])}")
                
                # If it's home_write.txt or home_replace.txt, let's write it to a .vue or .txt file in UTF-8
                out_path = filepath + ".utf8.txt"
                with open(out_path, "w", encoding="utf-8") as out:
                    out.write(content)
                print(f"  Saved UTF-8 version to {out_path}")
                break
            except Exception as e:
                # print(f"  Failed with {enc}: {e}")
                pass
    else:
        print(f"File not found: {filepath}")
