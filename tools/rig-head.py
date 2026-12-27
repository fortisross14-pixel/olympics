"""Turns a sculpted head (bald, with its own two eyeballs) into one the game can colour, reshape and give hair.
python3 tools/rig-head.py raw.json out.json [half the width of the mouth] [eyes] [older] [marks] [ears]   (raw.json comes from tools/read-glb.mjs)
eyes, only for a sculpt whose eyes are part of its skin: middle x, y, half width, height above and below of each opening, "x,y,w,up,down;x,y,w,up,down" (or "")
older, only for a sculpt that came out looking like a child: how much longer the lower face gets, 0.1 is a tenth
marks, only when the profile does not show them: height of the base of the nose, the mouth, the fold under the lip and the chin, as sculpted, "-0.04,-0.09,-0.14,-0.22"
ears, only when the cheeks stick out as far as they do: front, back, top and bottom of the ear as sculpted, "-0.08,-0.2,0.21,0.02"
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
lash = np.zeros(len(p), bool); keep = lab == main
if len(sys.argv) > 4 and sys.argv[4]:  # cut the openings out of the skin and fit a ball behind each
    eyes = []; mid = p[f].mean(1); gone = np.zeros(len(f), bool)
    for q in sys.argv[4].split(';'):
        x, y, w, up, dn = map(float, q.split(',')); t = (mid[:, 0] - x) / w; b = np.maximum(1 - t * t, 0); hit = (np.abs(t) < 1) & (mid[:, 1] < y + up * b) & (mid[:, 1] > y - dn * b) & (mid[:, 2] > 0.05); gone |= hit
        v = p[np.unique(f[hit])] if hit.sum() > 8 else p[(np.abs(p[:, 0] - x) < w) & (p[:, 1] < y + up) & (p[:, 1] > y - dn) & (p[:, 2] > 0.05)]; R0 = 0.062; c0 = np.array([x, y + (up - dn) / 2, 0]); c0[2] = np.median(v[:, 2] - np.sqrt(np.maximum(R0 ** 2 - ((v[:, :2] - c0[:2]) ** 2).sum(1), 0))); eyes.append((c0, R0)); print('eye', hit.sum(), 'triangles', c0.round(3))
    f = f[~gone]
else:
    eyes = sorted([ball(p[lab == k]) for k in order[1:3]], key=lambda e: e[0][0])
    for k_ in order[3:]:  # sculpted upper lashes stay, marked with a shade below zero
        q = lab == k_
        if (c[u == k_][0] > 25): lash |= q; keep |= q
off = (eyes[0][0][0] + eyes[1][0][0]) / 2; p[:, 0] -= off; eyes = [(e - np.array([off, 0, 0]), r_) for e, r_ in eyes]; lash = lash[keep]; print('off centre by', round(float(off), 4))
idx = np.cumsum(keep) - 1; f = idx[f[keep[f[:, 0]]]]; p = p[keep]
if len(sys.argv) > 5 and sys.argv[5]:  # an older face: longer below the eyes, slimmer cheeks, smaller eyes
    g_ = float(sys.argv[5]); ey_ = eyes[0][0][1]; sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    def grown(q):
        q = q.copy(); fr = sm(-0.05, 0.12, q[:, 2])
        for c_, r_ in eyes: d_ = np.linalg.norm(q - c_, axis=1); q = c_ + (q - c_) * (1 - 0.55 * g_ * sm(r_ * 2.2, r_ * 1.05, d_))[:, None]
        lo_ = sm(ey_ + 0.02, ey_ - 0.2, q[:, 1]); q[:, 0] *= 1 - 0.5 * g_ * lo_ * sm(-0.42, -0.3, q[:, 1]); below = q[:, 1] < ey_; q[:, 1] = np.where(below, ey_ + (q[:, 1] - ey_) * (1 + g_), q[:, 1]); return q
    p = grown(p); eyes = [(c_, r_ * (1 - 0.55 * g_)) for c_, r_ in eyes]
T = p[f]
def ray(o, v, T):  # nearest hit, one ray
    e1 = T[:, 1] - T[:, 0]; e2 = T[:, 2] - T[:, 0]; h = np.cross(v, e2); a = (e1 * h).sum(1); ok = np.abs(a) > 1e-12; inv = np.where(ok, 1 / np.where(ok, a, 1), 0); s = o - T[:, 0]
    U = inv * (s * h).sum(1); q = np.cross(s, e1); V = inv * (q @ v); t = inv * (e2 * q).sum(1); m = ok & (U >= -1e-6) & (V >= -1e-6) & (U + V <= 1 + 1e-6) & (t > 1e-6); return t[m].min() if m.any() else np.nan
# --- the profile down the middle of the face gives nose, lips and chin ---
ys = np.arange(p[:, 1].max() - 0.02, -0.52, -0.004); near = T[(np.abs(T[:, :, 0]).min(1) < 0.03) & (T[:, :, 2].max(1) > 0)]
z = np.array([2 - ray(np.array([0.0006, y, 2.]), np.array([0, 0, -1.]), near) for y in ys]); eye = (eyes[0][0][1] + eyes[1][0][1]) / 2
hand = [int(np.abs(ys - float(v)).argmin()) for v in sys.argv[6].split(',')] if len(sys.argv) > 6 and sys.argv[6] else None; tip = np.nanargmax(np.where((ys < eye) & (np.arange(len(ys)) < (hand[0] if hand else 999)), z, -9)); chin = hand[3] if hand else next(i for i in range(tip, len(ys)) if z[i + 2] < z[i] - 0.03 and ys[i] < ys[tip] - 0.2)
low = [i for i in range(tip + 3, chin) if z[i] <= z[i - 1] and z[i] < z[i + 1]]; top = [i for i in range(tip + 3, chin) if z[i] >= z[i - 1] and z[i] > z[i + 1]]
print('dips', [round(float(ys[i]), 3) for i in low], 'bumps', [round(float(ys[i]), 3) for i in top], 'tip', round(float(ys[tip]), 3), 'chin', round(float(ys[chin]), 3))
nose, mouth, under = hand[:3] if hand else low[:3]; hi = p[:, 1].max(); lo = ys[chin]; k = 2.09 / (hi - lo); F = lambda q: np.stack([q[..., 0] * k, (q[..., 1] - hi) * k + 1.06, q[..., 2] * k], -1); Y = lambda i: float((ys[i] - hi) * k + 1.06)
p = F(p); T = p[f]; eyes = [(F(c), r * k) for c, r in eyes]
marks = {'nose': Y(nose), 'tip': Y(tip), 'mouth': Y(mouth), 'under': Y(under), 'chin': Y(chin), 'lips': float(sys.argv[3]) if len(sys.argv) > 3 else 0.286}
# --- ears: whatever sticks out past the temples ---
wide = np.abs(p[(p[:, 1] > 0.35)][:, 0]).max(); ear = (np.abs(p[:, 0]) > wide * 1.01) & (p[:, 1] > marks['nose'] - 0.35) & (p[:, 1] < 0.5); 
if len(sys.argv) > 7: b = [float(v) for v in sys.argv[7].split(',')]; ear = (np.abs(p[:, 0]) > 0.45) & (p[:, 2] < b[0] * k) & (p[:, 2] > b[1] * k) & (p[:, 1] < (b[2] - hi) * k + 1.06) & (p[:, 1] > (b[3] - hi) * k + 1.06)
e = p[ear]; print('ear', e.min(0).round(2), e.max(0).round(2), 'temple', wide.round(3))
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
ao = np.where(lash, -1, see / np.maximum(tot, 1e-6))
r = lambda a, n: [round(float(v), n) for v in np.asarray(a).ravel()]
json.dump({'pos': r(p, 4), 'idx': [int(v) for v in f.ravel()], 'ao': r(ao, 2), 'eyes': [r([*c, rr], 4) for c, rr in eyes], 'marks': {k_: (r(v, 4) if isinstance(v, list) else round(v, 4)) for k_, v in marks.items()}, 'skull': {'na': NA, 'ne': NE, 'r': r(R, 3)}}, open(sys.argv[2], 'w'), separators=(',', ':')); print('written', len(p), marks, [r([*c, rr], 3) for c, rr in eyes])
