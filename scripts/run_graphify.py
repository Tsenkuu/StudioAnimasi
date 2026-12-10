# Runs Graphify local AST extraction + clustering (zero LLM tokens) to build graphify-out/.
import subprocess
import sys
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def run(cmd):
    print("$", " ".join(cmd))
    r = subprocess.run(cmd, cwd=ROOT)
    if r.returncode != 0:
        sys.exit(r.returncode)

run([sys.executable, "-m", "graphify", "update", "."])
run([sys.executable, "-m", "graphify", "cluster-only", ".", "--no-label"])
print("Graphify selesai -> graphify-out/graph.html, GRAPH_REPORT.md, graph.json")
