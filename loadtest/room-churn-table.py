"""Prints the result of one room-churn.sh run: OUT_DIR LEVELS STEP_SECONDS SETTLE_SECONDS."""

import json
import pathlib
import re
import statistics
import sys

out = pathlib.Path(sys.argv[1])
window = int(sys.argv[3]) - int(sys.argv[4])
summary = json.loads((out / "summary.json").read_text())["metrics"]


def total(when, name):
    text = (out / f"metrics-{when}.txt").read_text()
    return sum(float(v) for v in re.findall(rf"^{name}(?:{{[^}}]*}})? (\S+)$", text, re.M))


def grown(name):
    return total("after", name) - total("before", name)


print("pairs  rooms/s  create p50/p95/p99 ms   join p50/p95/p99 ms  failed")
for level in sys.argv[2].split(","):
    create, join = (summary[f"tb_room_{what}{{step:{level}}}"] for what in ("create", "join"))
    times = ["/".join(f"{m[p]:.0f}" for p in ("p(50)", "p(95)", "p(99)")) for m in (create, join)]
    failed = summary[f"tb_op_failed{{step:{level}}}"]["value"]
    print(f"{level:>5} {create['count'] / window:8.0f} {times[0]:>22} {times[1]:>21} {failed:7.2%}")

rooms = summary["iterations"]["count"]
held, uses = grown("hikaricp_connections_usage_seconds_sum"), grown("hikaricp_connections_usage_seconds_count")
waited = grown("hikaricp_connections_acquire_seconds_sum")
print(f"per room: {uses / rooms:.1f} connections borrowed, held {1000 * held / rooms:.1f} ms, waited for {1000 * waited / rooms:.1f} ms")
calls = sum(int(line.split("\t")[0]) for line in (out / "statements.tsv").read_text().splitlines())
print(f"per room: {calls / rooms:.1f} statements")
cpu = {}
for name, percent in re.findall(r"turnbase-churn-(\w+)-1 ([\d.]+)%", (out / "cpu.txt").read_text()):
    cpu.setdefault(name, []).append(float(percent) / 100)
print("CPUs used, mean of the busier half: " + ", ".join(
    f"{n} {statistics.mean(sorted(v)[len(v) // 2:]):.1f}" for n, v in sorted(cpu.items())))
