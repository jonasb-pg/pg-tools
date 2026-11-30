# Baut aus den geprüften Teilen des Originals eine Testseite (alt und neu). Was fehlt (Kopf, Stile, Einstellungen, Auswahl von unten, Tastatur),
# ist hier durch einfache Attrappen ersetzt und vom Umbau nicht betroffen.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pruef import lies
from umbau_3011 import anwenden
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'teile')
KOPF = '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>.screen{display:none}.screen.active{display:block}[hidden]{display:none}</style></head><body data-screen="sku">\n<header><button id="chipName"></button></header>\n'
ATTRAPPEN = '''
function openSheet(t, h) { $('sheetTitle').textContent = t; $('sheetBody').innerHTML = h; $('sheet').classList.add('on'); }
function closeSheet() { $('sheet').classList.remove('on'); $('sheetBody').innerHTML = ''; }
function openMatchSheet() { openSheet('Welcher Suchauftrag?', ''); }
function openLagerortSheet() { openSheet('Lagerort', ''); }
function openSettings() { openSheet('Einstellungen', ''); }
'''
def seite(neu):
    s = KOPF + lies(T + '/p1_main.txt') + lies(T + '/p2_show.txt') + lies(T + '/p3_render.txt') + ATTRAPPEN + lies(T + '/p4_save.txt') \
        + "function renderHeader() { $('chipName').textContent = userName() || 'Name'; }\n" + lies(T + '/p5_init.txt')
    return anwenden(s) if neu else s
if __name__ == '__main__':
    for n in (False, True):
        open(os.path.join(os.path.dirname(T), 'test_' + ('neu' if n else 'alt') + '.html'), 'w', encoding='utf8').write(seite(n))
    print('gebaut')
