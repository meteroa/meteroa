import os

dist_dir = "mobile/dist"
keywords = ["本月结余", "加油充电", "记一笔", "待办", "资产"]

if os.path.exists(dist_dir):
    print(f"Scanning {dist_dir} for compiled Home page...")
    for root, dirs, files in os.walk(dist_dir):
        for filename in files:
            if filename.endswith(".js") or filename.endswith(".html"):
                filepath = os.path.join(root, filename)
                try:
                    with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                        content = f.read()
                    matches = [kw for kw in keywords if kw in content]
                    if len(matches) > 0:
                        print(f"Match found in: {filepath} (Size: {len(content)} chars)")
                        print(f"  Matched keywords: {matches}")
                        # Let's save a copy of this compiled file in scratch for inspection
                        dest_name = os.path.join("mobile/scratch", f"compiled_{filename}")
                        with open(dest_name, "w", encoding="utf-8") as out:
                            out.write(content)
                        print(f"  Copied to {dest_name}")
                except Exception as e:
                    print(f"  Error reading {filepath}: {e}")
else:
    print(f"{dist_dir} does not exist!")
