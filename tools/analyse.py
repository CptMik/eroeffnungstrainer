"""Bewertet jeden legalen Spielerzug mit Stockfish.
Aufruf: node tools/dump.mjs > pos.json && python3 tools/analyse.py pos.json data/analysis.js
Ergebnis je Stellung: {Zug: [Klasse, beste Antwort]}  Klasse 0 gut, 1 ungenau, 2 Fehler, 3 Patzer.
"""
import json, math, sys
from concurrent.futures import ThreadPoolExecutor
import chess, chess.engine

SECONDS = float(sys.argv[3]) if len(sys.argv) > 3 else 3.0
pos = json.load(open(sys.argv[1]))
win = lambda cp: 100 / (1 + math.exp(-0.00368208 * cp))
cls = lambda loss: 3 if loss >= 18 else 2 if loss >= 9 else 1 if loss >= 4.5 else 0

def work(chunk):
    e = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish')
    res = []
    for p in chunk:
        b = chess.Board(p['fen'])
        cp = lambda x: x['score'].pov(b.turn).score(mate_score=10000)
        wide = e.analyse(b, chess.engine.Limit(time=SECONDS * .5), multipv=b.legal_moves.count())
        # Repertoirezug und Bestzug noch einmal tief prüfen
        deep = e.analyse(b, chess.engine.Limit(time=SECONDS * .3), multipv=3)
        mine = b.parse_san(p['san'])
        d = {x['pv'][0]: x for x in deep}
        m = d.get(mine) or e.analyse(b, chess.engine.Limit(time=SECONDS * .2), root_moves=[mine])
        best = max(cp(deep[0]), cp(m))
        moves = {}
        for x in wide:
            mv = x['pv'][0]; y = d.get(mv, x)
            k = cls(win(best) - win(cp(y)))
            reply = ''
            if len(y['pv']) > 1:
                b.push(mv); reply = b.san(y['pv'][1]); b.pop()
            moves[b.san(mv)] = [k, reply]
        res.append((p, moves, cp(m), win(best) - win(cp(m)), [(b.san(x['pv'][0]), cp(x)) for x in deep]))
    e.quit()
    return res

with ThreadPoolExecutor(4) as ex:
    parts = list(ex.map(work, [pos[i::4] for i in range(4)]))
out = {}
for part in parts:
    for p, moves, cp, loss, top in part:
        moves[p['san']] = [0, moves[p['san']][1]]
        out[p['key']] = moves
        if loss >= 4 or cp < -60:
            print(f"{p['lines'][0]:4} {p['san']:6} {cp:5} Verlust {loss:4.1f}%  {top}  {p['fen']}")
open(sys.argv[2], 'w').write('export default ' + json.dumps(out, separators=(',', ':'), ensure_ascii=False, sort_keys=True) + ';\n')
print('fertig', len(out))
