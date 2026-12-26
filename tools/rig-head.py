"""Turns a sculpted head (bald, with its own two eyeballs) into one the game can colour, reshape and give hair.
python3 tools/rig-head.py raw.json out.json [half the width of the mouth]   (raw.json comes from tools/read-glb.mjs)
Head space: crown at y 1.06, chin at -1.03, the face looks along +z, the same space the hairstyles are drawn in.
Writes the skin (pos, idx), how shaded each point is (ao), the eyeballs, where the features sit (marks) and the skull:
how far the surface is from the middle in every direction with the ears taken off, for hair and beards to grow on."""
import json, sys
import numpy as np
d = json.load(open(sys.argv[1])); p = np.array(d['pos']).reshape(-1, 3); f = np.array(d['idx']).reshape(-1, 3); p = np.stack([-p[:, 2], p[:, 1], p[:, 0]], 1)
par = list(range(len(p)))
def g(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for a, b, c in f: par[g(a)] = g(b); par[g(b)] = g(c)
lab = np.array([g(i) for i in range(len(p))]); u, c = np.unique(lab, return_counts=True); order = u[np.argsort(-c)]; main = order[0]
def ball(q):
    s = np.linalg.lstsq(np.c_[2 * q, np.ones(len(q))], (q ** 2).sum(1), rcond=None)[0]; return s[:3], float(np.sqrt(s[3] + (s[:3] ** 2).sum()))
eyes = sorted([ball(p[lab == k]) for k in order[1:3]], key=lambda e: e[0][0])
keep = lab == main; idx = np.cumsum(keep) - 1; f = idx[f[keep[f[:, 0]]]]; p = p[keep]; T = p[f]
def ray(o, v, T):  # nearest hit, one ray
    e1 = T[:, 1] - T[:, 0]; e2 = T[:, 2] - T[:, 0]; h = np.cross(v, e2); a = (e1 * h).sum(1); ok = np.abs(a) > 1e-12; inv = np.where(ok, 1 / np.where(ok, a, 1), 0); s = o - T[:, 0]
    U = inv * (s * h).sum(1); q = np.cross(s, e1); V = inv * (q @ v); t = inv * (e2 * q).sum(1); m = ok & (U >= -1e-6) & (V >= -1e-6) & (U + V <= 1 + 1e-6) & (t > 1e-6); return t[m].min() if m.any() else np.nan
# --- the profile down the middle of the face gives nose, lips and chin ---
ys = np.arange(p[:, 1].max() - 0.02, -0.46, -0.004); near = T[(np.abs(T[:, :, 0]).min(1) < 0.03) & (T[:, :, 2].max(1) > 0)]
z = np.array([2 - ray(np.array([0.0006, y, 2.]), np.array([0, 0, -1.]), near) for y in ys]); eye = (eyes[0][0][1] + eyes[1][0][1]) / 2
tip = np.nanargmax(np.where(ys < eye, z, -9)); chin = next(i for i in range(tip, len(ys)) if z[i + 2] < z[i] - 0.03 and ys[i] < ys[tip] - 0.2)
low = [i for i in range(tip + 3, chin) if z[i] <= z[i - 1] and z[i] < z[i + 1]]; top = [i for i in range(tip + 3, chin) if z[i] >= z[i - 1] and z[i] > z[i + 1]]
print('dips', [round(float(ys[i]), 3) for i in low], 'bumps', [round(float(ys[i]), 3) for i in top], 'tip', round(float(ys[tip]), 3), 'chin', round(float(ys[chin]), 3))
nose, mouth, under = low[0], low[1], low[2]; hi = p[:, 1].max(); lo = ys[chin]; k = 2.09 / (hi - lo); F = lambda q: np.stack([q[..., 0] * k, (q[..., 1] - hi) * k + 1.06, q[..., 2] * k], -1); Y = lambda i: float((ys[i] - hi) * k + 1.06)
p = F(p); T = p[f]; eyes = [(F(c), r * k) for c, r in eyes]
marks = {'nose': Y(nose), 'tip': Y(tip), 'mouth': Y(mouth), 'under': Y(under), 'chin': Y(chin), 'lips': float(sys.argv[3]) if len(sys.argv) > 3 else 0.286}
# --- ears: whatever sticks out past the temples ---
wide = np.abs(p[(p[:, 1] > 0.35)][:, 0]).max(); ear = (np.abs(p[:, 0]) > wide * 1.01) & (p[:, 1] > marks['nose'] - 0.35) & (p[:, 1] < 0.5); e = p[ear]; print('ear', e.min(0).round(2), e.max(0).round(2), 'temple', wide.round(3))
marks['ear'] = [float(np.median(np.abs(e[:, 0]))), float((e[:, 1].min() + e[:, 1].max()) / 2), float((e[:, 2].min() + e[:, 2].max()) / 2), float((e[:, 1].max() - e[:, 1].min()) / 2), float((e[:, 2].max() - e[:, 2].min()) / 2)]
# --- the skull, seen from the middle ---
C = np.array([0, 0.1, -0.05]); NA, NE = 72, 60; R = np.full((NE, NA), np.nan); mid = T.mean(1) - C; md = mid / np.linalg.norm(mid, axis=1)[:, None]
for i in range(NE):
    el = np.pi / 2 - np.pi * 0.93 * (i + 0.5) / NE
    for j in range(NA):
        az = 2 * np.pi * j / NA; v = np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)]); R[i, j] = ray(C, v, T[md @ v > 0.9])
EL = np.pi / 2 - np.pi * 0.93 * (np.arange(NE) + 0.5) / NE; AZ = 2 * np.pi * np.arange(NA) / NA; q = C + np.where(np.isnan(R), 0, R)[..., None] * np.stack([np.sin(AZ)[None] * np.cos(EL)[:, None], np.repeat(np.sin(EL)[:, None], NA, 1), np.cos(AZ)[None] * np.cos(EL)[:, None]], -1)
ex, ey, ez, eh, ew = marks['ear']; hole = np.isnan(R) | ((np.abs(q[..., 0]) > wide * 0.72) & (np.abs(q[..., 1] - ey) < eh + 0.1) & (np.abs(q[..., 2] - ez) < ew + 0.13)); R[hole] = np.nanmean(R)
for _ in range(3000): n = (np.roll(R, 1, 1) + np.roll(R, -1, 1) + np.vstack([R[:1], R[:-1]]) + np.vstack([R[1:], R[-1:]])) / 4; R[hole] = n[hole]
# --- soft shade in the folds: how much of the sky each point sees ---
N = np.zeros_like(p); fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); [np.add.at(N, f[:, i], fn) for i in range(3)]; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
rs = np.random.RandomState(1); D = rs.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; e1 = T[:, 1] - T[:, 0]; e2 = T[:, 2] - T[:, 0]; see = np.zeros(len(p)); tot = np.zeros(len(p))
for v in D:
    h = np.cross(v, e2); a = (e1 * h).sum(1); inv = np.where(np.abs(a) > 1e-9, 1 / np.where(np.abs(a) > 1e-9, a, 1), 0); w = np.maximum(N @ v, 0); on = np.where(w > 0.05)[0]
    for s0 in range(0, len(on), 400):
        o = on[s0:s0 + 400]; s = (p[o] + N[o] * 0.012)[:, None] - T[None, :, 0]; U = (s * h).sum(2) * inv; q_ = np.cross(s, e1[None]); V = (q_ @ v) * inv; t = (q_ * e2[None]).sum(2) * inv
        hit = ((U >= 0) & (V >= 0) & (U + V <= 1) & (t > 0) & (t < 0.8)).any(1); see[o] += w[o] * ~hit; tot[o] += w[o]
ao = see / np.maximum(tot, 1e-6)
r = lambda a, n: [round(float(v), n) for v in np.asarray(a).ravel()]
json.dump({'pos': r(p, 4), 'idx': [int(v) for v in f.ravel()], 'ao': r(ao, 2), 'eyes': [r([*c, rr], 4) for c, rr in eyes], 'marks': {k_: (r(v, 4) if isinstance(v, list) else round(v, 4)) for k_, v in marks.items()}, 'skull': {'na': NA, 'ne': NE, 'r': r(R, 3)}}, open(sys.argv[2], 'w'), separators=(',', ':')); print('written', len(p), marks, [r([*c, rr], 3) for c, rr in eyes])
