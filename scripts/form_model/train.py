"""Fits the table of weights behind «Перевір ще ці місця» and writes it in the form finnishFormGuess.ts reads.

  python3 train.py fit    <words.json> <state.pt> <minutes> <rate> <start.pt|-> <data.bin> [<data.bin> ...]
  python3 train.py export <state.pt> <form-weights-v1.bin>

`data.bin` comes from sentences.mjs. Needs PyTorch and NumPy (an ordinary processor is enough); neither the app nor its tests do.
The weights are fitted once, here. On the learner's device nothing is fitted and nothing is sent.
"""
import json
import sys
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

LABELS, SMALL, ROOM = 64, 160, 12
RECORD = np.dtype([("x", "<u2", 5), ("right", "<u4", 2), ("small", "u1"), ("wrong", "u1")])


class Block(nn.Module):
    """Every word looks at the others of its sentence, the nearer ones by where they stand."""

    def __init__(s, d, heads, wide):
        super().__init__()
        s.h = heads
        s.n1, s.n2 = nn.LayerNorm(d), nn.LayerNorm(d)
        s.q, s.o, s.a, s.b = nn.Linear(d, 3 * d), nn.Linear(d, d), nn.Linear(d, wide), nn.Linear(wide, d)
        s.rel, s.dr = nn.Parameter(torch.zeros(heads, 2 * ROOM + 1)), nn.Dropout(0.1)

    def forward(s, x, away, pad):
        b, n, d = x.shape
        q, k, v = s.q(s.n1(x)).view(b, n, 3, s.h, d // s.h).permute(2, 0, 3, 1, 4)
        y = F.scaled_dot_product_attention(q, k, v, attn_mask=s.rel[:, away].unsqueeze(0) + pad).transpose(1, 2).reshape(b, n, d)
        x = x + s.dr(s.o(y))
        return x + s.dr(s.b(F.relu(s.a(s.n2(x)))))


class Net(nn.Module):
    """In: word, dictionary form, possible forms, last letters, place. Out: the form that fits, the small word that fits, whether the written one is wrong."""

    def __init__(s, words, lemmas, forms, d=192, layers=3, heads=6, wide=512):
        super().__init__()
        s.w, s.l, s.t, s.s, s.f = nn.Embedding(words, 64), nn.Embedding(lemmas, 64), nn.Embedding(forms, 64), nn.Embedding(2000, 24), nn.Embedding(64, 16)
        for e in (s.w, s.l, s.t, s.s, s.f):
            nn.init.normal_(e.weight, 0, 0.3)
        s.i, s.bl, s.n, s.dr = nn.Linear(232, d), nn.ModuleList([Block(d, heads, wide) for _ in range(layers)]), nn.LayerNorm(d), nn.Dropout(0.1)
        s.tag, s.small, s.bad = nn.Linear(d, LABELS), nn.Linear(d, SMALL), nn.Linear(d, 2)

    def forward(s, x, there):
        n = x.shape[1]
        e = s.dr(s.i(torch.cat([s.w(x[..., 0]), s.l(x[..., 1]), s.t(x[..., 2]), s.s(x[..., 3]), s.f(x[..., 4])], -1)))
        at = torch.arange(n)
        away = (at[None] - at[:, None]).clamp(-ROOM, ROOM) + ROOM
        pad = torch.zeros(x.shape[0], 1, 1, n).masked_fill(~there[:, None, None, :], -1e4)
        for b in s.bl:
            e = b(e, away, pad)
        z = s.n(e)
        return s.tag(z), s.small(z), s.bad(z)


def load(path):
    b, p, start, size = np.fromfile(path, dtype=np.uint8), 0, [], []
    while p < len(b):
        n = int(b[p]) | int(b[p + 1]) << 8
        start.append(p + 2)
        size.append(n)
        p += 2 + n * RECORD.itemsize
    return b, np.array(start), np.array(size)


def batches(data, many, rng):
    b, start, size = data
    order = rng.permutation(len(start))
    for c in range(0, len(order), many * 60):
        part = order[c:c + many * 60]
        part = part[np.argsort(size[part], kind="stable")]                       # sentences of one length together
        rows = [part[i:i + many] for i in range(0, len(part), many)]
        for j in rng.permutation(len(rows)):
            r = rows[j]
            m = int(size[r].max())
            x, right = np.zeros((len(r), m, 5), np.int64), np.zeros((len(r), m, 2), np.int64)
            small, wrong, there = np.zeros((len(r), m), np.int64), np.zeros((len(r), m), np.int64), np.zeros((len(r), m), bool)
            for a, i in enumerate(r):
                n = int(size[i])
                v = np.frombuffer(b[start[i]:start[i] + n * RECORD.itemsize].tobytes(), RECORD)
                x[a, :n], right[a, :n], small[a, :n], wrong[a, :n], there[a, :n] = v["x"], v["right"], v["small"], v["wrong"], True
            yield [torch.from_numpy(t) for t in (x, right, small, wrong, there)]


POWERS = (1 << torch.arange(32)).long()


def loss(net, batch):
    x, right, small, wrong, there = batch
    form, word, bad = net(x, there)
    fits = torch.cat([(right[..., :1] & POWERS) > 0, (right[..., 1:] & POWERS) > 0], -1)
    has, off = fits.any(-1) & there, (wrong & 1).float()
    a = -torch.logsumexp(F.log_softmax(form, -1).masked_fill(~fits, -1e4), -1)[has]   # any of the readings of the right word counts
    a = (a * (1 + 2 * off[has])).mean()                                                  # a changed place weighs three times as much
    b = F.cross_entropy(word[there], small[there])
    c = F.binary_cross_entropy_with_logits(bad[..., 0][there], off[there])
    d = F.binary_cross_entropy_with_logits(bad[..., 1][there], ((wrong >> 1) & 1).float()[there])
    return a + b + 2 * c + 0.7 * d, np.array([a.item(), b.item(), c.item(), d.item()])


def fit(words, out, minutes, rate, start, *files):
    v = json.load(open(words, encoding="utf8"))
    torch.manual_seed(1)
    rng, limit, rate = np.random.default_rng(1), float(minutes) * 60, float(rate)
    net = Net(len(v["words"]) + 2, len(v["lemmas"]) + 2, len(v["forms"]) + 2)
    if start != "-":
        net.load_state_dict(torch.load(start))
    data = [load(f) for f in files]
    share = np.array([len(d[1]) for d in data], float)
    turns, opt = [batches(d, 256, rng) for d in data], torch.optim.AdamW(net.parameters(), lr=rate, weight_decay=0.01)
    t0, step, seen, sums = time.time(), 0, 0, np.zeros(4)
    while (gone := time.time() - t0) < limit:
        k = rng.choice(len(data), p=share / share.sum())
        batch = next(turns[k], None)
        if batch is None:
            turns[k] = batches(data[k], 256, rng)
            continue
        for g in opt.param_groups:
            g["lr"] = rate * min(1, (step + 1) / 300) * max(0.03, 1 - gone / limit)
        total, parts = loss(net, batch)
        opt.zero_grad(set_to_none=True)
        total.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        opt.step()
        step, seen, sums = step + 1, seen + int(batch[4].sum()), sums + parts
        if step % 200 == 0:
            print(step, f"{seen / 1e6:.2f} M words", f"{gone:.0f} s", np.round(sums / 200, 4), flush=True)
            sums[:] = 0
    torch.save(net.state_dict(), out)


def export(state, out):
    """One byte per weight, a scale for each row; a header of names, shapes and places before them."""
    head, blob = [], b""
    for name, v in torch.load(state).items():
        v = v.float().numpy()
        m = v.reshape(v.shape[0], -1) if v.ndim > 1 else v.reshape(1, -1)
        scale = np.abs(m).max(1) / 127
        scale[scale == 0] = 1
        blob += b"\0" * (-len(blob) % 4)
        head.append([name, list(v.shape), len(blob)])
        blob += scale.astype("<f4").tobytes() + np.round(m / scale[:, None]).clip(-127, 127).astype(np.int8).tobytes()
    h = json.dumps(head).encode()
    h += b" " * (-len(h) % 4)
    with open(out, "wb") as f:
        f.write(len(h).to_bytes(4, "little") + h + blob)
    print(len(blob), "bytes")



def mix(one, two, out):
    """The mean of two states of one training: steadier than either of them."""
    a, b = torch.load(one), torch.load(two)
    torch.save({k: (v + b[k]) / 2 if v.is_floating_point() else v for k, v in a.items()}, out)


if __name__ == "__main__":
    {"fit": fit, "mix": mix, "export": export}[sys.argv[1]](*sys.argv[2:])
