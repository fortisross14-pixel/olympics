"""Turns a sculpted body (points and triangles, arms held away) into one the game can move and dress.
python3 tools/rig-body.py raw.json out.json [chin [tilt [head]]]   (raw.json comes from tools/read-glb.mjs)
chin, for a body that came with a big head: how high the chin is; tilt: how much lower the neck is cut at the front; head: the size of the head
Body space: height 1, feet on y = 0, facing +z, the athlete's left is +x. For every point it writes how much each joint moves it
(k, w), and how far along the arm and the leg it is: arm 0 shoulder, 1 elbow, 2 wrist; leg 0 hip, 1 knee, 2 ankle. Below 0 is the trunk."""
import json, sys
import numpy as np
from collections import deque
BONES = ['hips','chest','head','armL','armR','foreL','foreR','handL','handR','legL','legR','shinL','shinR','footL','footR']; B = {n: i for i, n in enumerate(BONES)}
d = json.load(open(sys.argv[1])); p = np.array(d['pos']).reshape(-1, 3); f = np.array(d['idx']).reshape(-1, 3)
p = np.stack([-p[:, 2], p[:, 1], p[:, 0]], 1); lo, hi = p.min(0), p.max(0); h = hi[1] - lo[1]
n = len(p); p = (p - [0, lo[1], 0]) / h; p[:, 0] -= (p[:, 0].max() + p[:, 0].min()) / 2
nb = [set() for _ in range(n)]
for a, b, c in f: nb[a] |= {b, c}; nb[b] |= {a, c}; nb[c] |= {a, b}
def flood(seed, ok):
    seen = np.zeros(n, bool); seen[seed] = True; q = deque([seed])
    while q:
        for j in nb[q.popleft()]:
            if ok[j] and not seen[j]: seen[j] = True; q.append(j)
    return seen
x, y, z = p.T
# --- landmarks, read from the shape itself ---
def cut(axis, lv):
    """Where a level plane slices the surface: one short segment for each triangle it crosses."""
    t = p[f]; s_ = t[:, :, axis] - lv; hit = (s_ > 0).any(1) & (s_ <= 0).any(1); out = []
    for q, e in zip(t[hit], s_[hit]):
        g = [q[i] + (q[j] - q[i]) * e[i] / (e[i] - e[j]) for i, j in ((0, 1), (1, 2), (2, 0)) if (e[i] > 0) != (e[j] > 0)]
        if len(g) == 2: out.append(g)
    return np.array(out).reshape(-1, 2, 3)
def spans(g, axis=0):
    """The slice as separate lumps along one axis: [from, to] of each."""
    out = []
    for a_, b_ in sorted((min(q[0][axis], q[1][axis]), max(q[0][axis], q[1][axis])) for q in g):
        if out and a_ <= out[-1][1] + 1e-4: out[-1][1] = max(out[-1][1], b_)
        else: out.append([a_, b_])
    return out
def lump(lv, s):
    """Middle and size of the lump nearest to the middle on one side, at a height: the leg, never the hand."""
    g = cut(1, lv); a_, b_ = min((q for q in spans(g) if s * (q[0] + q[1]) > 0.02), key=lambda q: abs(q[0] + q[1])); q = g.reshape(-1, 3); q = q[(q[:, 0] >= a_ - 1e-4) & (q[:, 0] <= b_ + 1e-4)]; return (q.min(0) + q.max(0)) / 2, q.max(0) - q.min(0)
mid = cut(0, 0.0005).reshape(-1, 3); crotch = mid[mid[:, 1] > 0.2][:, 1].min()
def armpit(s):
    for lv in np.arange(0.78, 0.45, -0.003):
        l = spans(cut(1, lv))
        if len(l) == 3: return (l[1][1] + l[2][0]) / 2 if s > 0 else -(l[0][1] + l[1][0]) / 2, lv
    raise SystemExit('no gap between arm and trunk')
pits = [armpit(1), armpit(-1)]; px, py = np.mean(pits, 0); print('crotch %.3f armpit x %.3f y %.3f' % (crotch, px, py))
J = {}; arm = {}; leg = {}
def centre(m): q = p[m]; return (q.min(0) + q.max(0)) / 2
for s, k in ((1, 'L'), (-1, 'R')):
    sx = s * x; hand = int(np.argmax(sx)); arm[k] = flood(hand, (sx > px - 0.1 * (y - py)) & (y > 0.2)) | ((sx > px + 0.1) & (y < py))  # and fingers that came as loose pieces
    q = p[arm[k]]; tip = q[q[:, 1].argmin()]; top = q[:, 1].max(); sh = np.array([s * (px + 0.012), top - 0.045, 0]); sh[2] = centre(arm[k] & (np.abs(y - (top - 0.05)) < 0.02))[2]
    L = np.linalg.norm(tip - sh); r = np.linalg.norm(p - sh, axis=1)
    slab = lambda a, w=0.02: arm[k] & (np.abs(r - a * L) < w)
    J['arm' + k] = sh; J['fore' + k] = centre(slab(0.405)); 
    # the wrist is the thinnest place past the elbow
    best = min(np.arange(0.7, 0.78, 0.01), key=lambda a: np.ptp(p[slab(a, 0.012)] @ np.array([s * 0.8, 0.6, 0])) if slab(a, 0.012).sum() > 6 else 9); J['hand' + k] = centre(slab(best, 0.014)); J['tip' + k] = tip
    leg[k] = (sx > 0) & (y < crotch + 0.005 + np.abs(x) * 1.0) & ~arm[k]
    side = lambda lv: lump(lv, s)
    kn = min(np.arange(crotch * 0.55, crotch * 0.68, 0.005), key=lambda lv: side(lv)[1][0]); an = min(np.arange(0.05, 0.072, 0.004), key=lambda lv: side(lv)[1][0] + side(lv)[1][2])
    J['shin' + k] = side(kn)[0]; J['foot' + k] = side(an)[0]; t = side(crotch - 0.03)[0]; J['leg' + k] = np.array([t[0] * 0.88, crotch + 0.055, t[2] - 0.004])
# both sides the same
for a in ('arm', 'fore', 'hand', 'leg', 'shin', 'foot'):
    l, r_ = J[a + 'L'], J[a + 'R']; m = np.array([(l[0] - r_[0]) / 2, (l[1] + r_[1]) / 2, (l[2] + r_[2]) / 2]); J[a + 'L'] = m; J[a + 'R'] = m * [-1, 1, 1]
hipY = J['legL'][1]; J['hips'] = np.array([0, hipY + 0.007, J['legL'][2]]); J['chest'] = np.array([0, hipY + 0.062, J['legL'][2] - 0.004])
nk = (np.abs(x) < 0.05) & (np.abs(y - (J['armL'][1] + 0.075)) < 0.012); J['head'] = np.array([0, J['armL'][1] + 0.066, centre(nk)[2]])
if len(sys.argv) > 3: c_ = float(sys.argv[3]); q = cut(1, c_ - 0.025).reshape(-1, 3); q = q[np.abs(q[:, 0]) < 0.12]; J['head'] = np.array([0, c_ - 0.022, (q[:, 2].min() + q[:, 2].max()) / 2])
tilt = float(sys.argv[4]) if len(sys.argv) > 4 else 0.35; size = float(sys.argv[5]) if len(sys.argv) > 5 else None
for k in ('hips', 'chest', 'head', 'armL', 'foreL', 'handL', 'legL', 'shinL', 'footL'): print(k, J[k].round(3))
# --- which joint moves which point: hard borders first, then let them flow into each other ---
lab = np.where(y < J['chest'][1] + 0.012, B['hips'], B['chest']); lab[(y - 0.35 * (z - J['head'][2]) * -1 > J['head'][1]) & (np.abs(x) < 0.08)] = B['head']
A = np.full(n, -1.0); G = np.full(n, -1.0)
def along(q, a, b): v = b - a; return (q - a) @ v / (v @ v)
for k in 'LR':
    s, e, w = J['arm' + k], J['fore' + k], J['hand' + k]; u, v = (e - s) / np.linalg.norm(e - s), (w - e) / np.linalg.norm(w - e); m = arm[k]; low = (p - e) @ (u + v) > 0
    A[m] = np.where(low, 1 + along(p, e, w).clip(0), along(p, s, e).clip(-0.6, 1))[m]; lab[m] = np.where(low, np.where(along(p, e, w) > 1, B['hand' + k], B['fore' + k]), B['arm' + k])[m]
    s, e, w = J['leg' + k], J['shin' + k], J['foot' + k]; m = leg[k]; low = y < e[1]
    G[m] = np.where(low, 1 + along(p, e, w).clip(0), along(p, s, e).clip(-0.8, 1))[m]; lab[m] = np.where(low, np.where(y < w[1] + 0.004, B['foot' + k], B['shin' + k]), B['leg' + k])[m]
W = np.zeros((n, len(BONES))); W[np.arange(n), lab] = 1
E = np.array([(i, j) for i in range(n) for j in nb[i]]); ln = np.linalg.norm(p[E[:, 0]] - p[E[:, 1]], axis=1); c = 1 / (ln + 0.004)
# the big joints bend over a wide band, elbows and knees over a narrow one
soft = np.zeros(n, bool)
wide = np.zeros(n, bool)
for k in 'LR': wide |= np.linalg.norm(p - J['arm' + k], axis=1) < 0.15
soft |= wide
soft |= (y > crotch - 0.05) & (np.maximum(A, -1) < -0.9)
for it in range(42):  # shoulders keep spreading longest: with the arms overhead they turn almost half way round
    N = np.zeros_like(W); D = np.zeros(n); np.add.at(N, E[:, 0], W[E[:, 1]] * c[:, None]); np.add.at(D, E[:, 0], c); go = np.ones(n, bool) if it < 5 else soft if it < 16 else wide; W[go] = 0.4 * W[go] + 0.6 * (N / D[:, None])[go]
# nothing leaks from one leg to the other
for k, o in ('LR', 'RL'): s = 1 if k == 'L' else -1; W[(s * x > 0.004)[:, None] & np.isin(np.arange(len(BONES)), [B['leg' + o], B['shin' + o], B['foot' + o]])[None]] = 0
# where two joints share a point, a helper that turns half as far takes over: shoulders, elbows, hips and knees keep their volume
HALF = [(a + k, b + k if b != 'chest' and b != 'hips' else b, c + k) for k in 'LR' for a, b, c in (('cap', 'chest', 'arm'), ('elbow', 'arm', 'fore'), ('rump', 'hips', 'leg'), ('knee', 'leg', 'shin'))]
for name, a, b in HALF: m = np.minimum(W[:, B[a]], W[:, B[b]]); W[:, B[a]] -= m; W[:, B[b]] -= m; W = np.concatenate([W, 2 * m[:, None]], 1)
top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w[w < 0.02] = 0; w /= w.sum(1, keepdims=True)
r = lambda a, q: [round(float(v), q) for v in np.asarray(a).ravel()]
# arm and leg positions also for the trunk near them, so hems can cross the border: distance back from the joint
for F, pre in ((A, 'arm'), (G, 'leg')):
    m = F <= -1
    if pre == 'arm':
        F[m] = -np.linalg.norm(np.stack([np.abs(x[m]) - J['armL'][0], (y[m] - J['armL'][1]) * 0.6], 1), axis=1) / np.linalg.norm(J['foreL'] - J['armL'])
    else: F[m] = np.minimum(-(y[m] - J['legL'][1]) / np.linalg.norm(J['shinL'] - J['legL']), -0.02)
json.dump({**({'head': size, 'tilt': tilt} if size else {}), 'half': HALF, 'pos': r(p, 4), 'idx': [int(v) for v in f.ravel()], 'k': [int(v) for v in top.ravel()], 'w': r(w, 3), 'arm': r(A, 3), 'leg': r(G, 3), 'joints': {k: r(v, 4) for k, v in J.items() if k in BONES}, 'crotch': round(float(crotch), 4), 'pit': r([px, py], 4)}, open(sys.argv[2], 'w'), separators=(',', ':')); print('written', n, 'points')
