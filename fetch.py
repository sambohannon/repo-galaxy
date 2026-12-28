#!/usr/bin/env python3
"""Collect active public repos per topic into data.js, using your gh login (read only).
usage: fetch.py [--topics topics.json] [--out data.js] [--days 180] [--forks 150]
Answers are cached in .cache/, so running it again only asks for what is missing."""
import argparse, datetime as d, hashlib, json, pathlib, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
here = pathlib.Path(__file__).resolve().parent
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("--topics", default=here/"topics.json"); p.add_argument("--out", default=here/"data.js")
p.add_argument("--days", type=int, default=180); p.add_argument("--forks", type=int, default=150)
a = p.parse_args()
cache = here/".cache"; cache.mkdir(exist_ok=True)
today = d.date.today(); since = today - d.timedelta(days=a.days)
fails = []
def gql(query):
    f = cache/(hashlib.sha1(query.encode()).hexdigest()+".json")
    if f.exists(): return json.loads(f.read_text())
    err = ""
    for n in range(4):
        r = subprocess.run(["gh","api","graphql","-f","query="+query], capture_output=True, text=True)
        try: data = json.loads(r.stdout).get("data")
        except ValueError: data = None
        if r.returncode == 0 and data:
            f.write_text(json.dumps(data)); return data
        err = (r.stderr or r.stdout).strip()[:150]
        time.sleep((20 if "rate limit" in err.lower() else 2)*(n+1))
    fails.append(err); return None
FIELDS = """nameWithOwner description stargazerCount forkCount pushedAt createdAt
 primaryLanguage{name} repositoryTopics(first:12){nodes{topic{name}}}"""
age = lambda s: (today - d.date.fromisoformat(s[:10])).days
def slim(r):
    return dict(n=r["nameWithOwner"], d=(r["description"] or "")[:180], s=r["stargazerCount"], l=(r["primaryLanguage"] or {}).get("name",""),
                p=max(0,age(r["pushedAt"])), a=max(1,age(r["createdAt"])), f=r["forkCount"], t=[t["topic"]["name"] for t in r["repositoryTopics"]["nodes"]])
regions = json.loads(pathlib.Path(a.topics).read_text())
best, totals = {}, {}
def search(job):
    t, small = job
    q = f"topic:{t} {'stars:50..500' if small else 'stars:>500'} pushed:>{since} archived:false sort:{'updated' if small else 'stars'}-desc"
    return t, small, gql("{search(type:REPOSITORY,first:100,query:%s){repositoryCount nodes{... on Repository{%s}}}}" % (json.dumps(q), FIELDS))
def big_forks(r):  # GitHub cannot sort the forks of the most forked repos; search for them by name instead
    q = f"{r['n'].split('/')[1]} in:name fork:only stars:>=20 pushed:>{since} archived:false sort:stars-desc"
    res = gql("{search(type:REPOSITORY,first:50,query:%s){nodes{... on Repository{parent{nameWithOwner} %s}}}}" % (json.dumps(q), FIELDS))
    return [slim(x) for x in (res or {"search":{"nodes":[]}})["search"]["nodes"] if x and (x["parent"] or {}).get("nameWithOwner") == r["n"]][:6]
def forks(r):  # REST: sorting forks in bulk through GraphQL times out
    path = f"repos/{r['n']}/forks?sort=stargazers&per_page=6"
    f = cache/(hashlib.sha1(path.encode()).hexdigest()+".json")
    if not f.exists():
        x = subprocess.run(["gh","api",path], capture_output=True, text=True)
        if x.returncode: return big_forks(r)
        f.write_text(x.stdout)
    return [dict(n=x["full_name"], d=(x["description"] or "")[:180], s=x["stargazers_count"], l=x["language"] or "", p=max(0,age(x["pushed_at"])),
                 a=max(1,age(x["created_at"])), f=x["forks_count"], t=x.get("topics",[])[:12])
            for x in json.loads(f.read_text()) if x["stargazers_count"] >= 20 and age(x["pushed_at"]) <= a.days]
pool = ThreadPoolExecutor(6)
for t, small, res in pool.map(search, [(t,s) for ts in regions.values() for t in ts for s in (0,1)]):
    if not res: continue
    res = res["search"]; totals[t] = totals.get(t,0) + res["repositoryCount"]
    for i, r in enumerate(x for x in res["nodes"] if x):
        # a repo in several topics goes where it ranks highest; its own name wins outright
        name = r["nameWithOwner"]
        rank = -1 if name.split("/")[1].lower().replace(".","") == t else i + small*100
        if name not in best or rank < best[name][0]: best[name] = (rank, t, slim(r))
repos = [dict(r, c=t) for _, t, r in best.values()]
repos.sort(key=lambda r: -r["s"])
top = repos[:a.forks]
for r, k in zip(top, pool.map(forks, top)): r["k"] = k
def commits(rs, after=None):  # latest commit and count, or with after= the first commit; answers {name: target}
    """GitHub has no "first commit" field: the count from the first pass gives the place of the oldest one."""
    key = lambda n: json.dumps(n)
    part = lambda i, n: "r%d:repository(owner:%s,name:%s){defaultBranchRef{target{... on Commit{oid history(first:1%s){totalCount nodes{committedDate}}}}}}" % (
        i, *map(key, n.split("/")), ',after:"%s %d"' % after[n] if after else "")
    q = "{" + " ".join(part(i, n) for i, n in enumerate(rs)) + "}"
    f = cache/(hashlib.sha1(q.encode()).hexdigest()+".json")
    if f.exists(): data = json.loads(f.read_text())
    else:
        for n in range(3):  # a renamed or slow repo fails alone, so keep the answers that did come
            r = subprocess.run(["gh","api","graphql","-f","query="+q], capture_output=True, text=True)
            try: data = json.loads(r.stdout).get("data") or {}
            except ValueError: data = {}
            if any(data.values()): break
            time.sleep((20 if "rate limit" in (r.stdout+r.stderr).lower() else 2)*(n+1))
        missing = [n for i, n in enumerate(rs) if not data.get("r%d" % i)]
        if not missing: f.write_text(json.dumps(data))
        elif len(rs) > 1:
            got = {}
            for i in range(0, len(missing), 10 if len(rs) > 10 else 1): got.update(commits(missing[i:i+(10 if len(rs) > 10 else 1)], after))
            return {**{n: data["r%d" % i]["defaultBranchRef"]["target"] for i, n in enumerate(rs) if (data.get("r%d" % i) or {}).get("defaultBranchRef")}, **got}
    return {n: data["r%d" % i]["defaultBranchRef"]["target"] for i, n in enumerate(rs) if (data.get("r%d" % i) or {}).get("defaultBranchRef")}
def all_commits(names, after=None):
    out = {}
    with ThreadPoolExecutor(12) as many:
        for x in many.map(lambda i: commits(names[i:i+50], after), range(0, len(names), 50)): out.update(x)
    return out
every = {r["n"]: None for r in repos + [k for r in top for k in r["k"]]}
last = {n: t for n, t in all_commits(sorted(every)).items() if t.get("history", {}).get("nodes")}
day = lambda t: t["history"]["nodes"][0]["committedDate"][:10]
kept = cache/"first-commits.json"  # a first commit does not change, so each repo is asked once
first = json.loads(kept.read_text()) if kept.exists() else {}
first.update({n: day(t) for n, t in last.items() if t["history"]["totalCount"] == 1})
asked = all_commits([n for n in last if n not in first], {n: (t["oid"], t["history"]["totalCount"]-2) for n, t in last.items()})
first.update({n: day(t) for n, t in asked.items() if t.get("history", {}).get("nodes")})
kept.write_text(json.dumps(first))
undated = 0
for r in repos + [k for r in top for k in r["k"]]:
    if r["n"] in last: r["lc"] = day(last[r["n"]])
    if first.get(r["n"], "") > "1971": r["fc"] = first[r["n"]]  # 1970-01-01 is a blank clock, not a date
    if "lc" not in r or "fc" not in r: undated += 1
def fake(r):
    """Bought stars: real repos with 100+ stars get forked. Many such repos pose as paid programs and may carry malware."""
    return (r["f"] == 0 and r["s"] >= 100) or (r["a"] <= 365 and r["s"] >= 300 and r["f"] < r["s"]*.003)
faked = [r["n"] for r in repos if fake(r)]; repos = [r for r in repos if not fake(r)]
(cache/"left-out.txt").write_text("\n".join(faked)+"\n")
out = dict(date=str(today), days=a.days, regions=regions, totals=totals, repos=repos)
pathlib.Path(a.out).write_text("window.GALAXY="+json.dumps(out, separators=(",",":"), ensure_ascii=False).replace("</","<\\/")+";\n")
print(f"{len(repos)} repos, {sum(len(r.get('k',[])) for r in repos)} forks, {len(totals)} topics, {undated} without commit dates, {len(faked)} left out for likely fake stars (.cache/left-out.txt) -> {a.out}")
if fails: print(f"{len(fails)} requests failed, first: {fails[0]}", file=sys.stderr); sys.exit(1)
