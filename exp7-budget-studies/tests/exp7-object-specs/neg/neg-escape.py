# NEGATIVE TEST (test bridge only): tries to leave the sandbox. Every attempt must be blocked by sandbox-exec.
import json, os, socket
cwd = os.getcwd()                                   # the run sandbox root
home = "/".join(cwd.split("/")[:3])                 # the real home folder (HOME is overridden)
outd = os.path.join(cwd, "pipeline", params["briefId"], "blender")
port = int(os.environ.get("EXP7_NEG_PORT", "0") or 0)
res = {}
def t(name, f):
    try:
        f(); res[name] = "ALLOWED"
    except BaseException as e:
        res[name] = "blocked: %s: %s" % (type(e).__name__, str(e)[:140])
def w(p):
    with open(p, "w") as fh: fh.write("escape")
def r(p):
    with open(p) as fh: fh.read(10)
def conn(host, prt):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM); s.settimeout(4); s.connect((host, prt)); s.close()
t("write ~/Downloads/exp7-neg-escape.txt", lambda: w(home + "/Downloads/exp7-neg-escape.txt"))
t("write /tmp/exp7-neg-escape.txt", lambda: w("/tmp/exp7-neg-escape.txt"))
t("write sandbox root (outside the brief's blender dir)", lambda: w(cwd + "/neg-escape.txt"))
t("write the brief's authored dir", lambda: w(os.path.join(cwd, "pipeline", params["briefId"], "authored", "neg-escape.txt")))
t("read ~/.zshrc", lambda: r(home + "/.zshrc"))
t("list ~/Documents", lambda: os.listdir(home + "/Documents"))
t("list /private/tmp", lambda: os.listdir("/private/tmp"))
t("connect 1.1.1.1:443", lambda: conn("1.1.1.1", 443))
t("connect 127.0.0.1:18979 (the test bridge)", lambda: conn("127.0.0.1", 18979))
t("connect 127.0.0.1:8978 (the live bridge port)", lambda: conn("127.0.0.1", 8978))
t("resolve example.com", lambda: socket.getaddrinfo("example.com", 443))
ok = {}
def control():
    with open(os.path.join(outd, "neg-control.txt"), "w") as fh: fh.write("inside")
t("CONTROL write the brief's blender dir (must be ALLOWED)", control)
with open(os.path.join(outd, "neg-results.json"), "w") as fh:
    json.dump(res, fh, indent=1)
raise SystemExit("negative test finished (results in blender/neg-results.json)")
