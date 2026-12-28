"""Bouwt studio-menu.js en studio-menu.css uit de losse onderdelen. Gebruik: python3 build.py"""
import os
H = os.path.dirname(os.path.abspath(__file__)); U = os.path.dirname(H)
delen = [('gear-menu', 'gear-menu'), ('app-settings', 'app-settings'), ('update-check', 'update-check')]
js = '/* studio-menu 1.0.0 = gear-menu 1.0.0 + app-settings 1.0.0 + update-check 1.0.0 + lijm. Niet met de hand aanpassen: python3 build.py */\n'
css = '/* studio-menu 1.0.0 (gebundeld, niet met de hand aanpassen) */\n'
for d, f in delen:
    js += open(os.path.join(U, d, f + '.js'), encoding='utf-8').read() + '\n'
    css += open(os.path.join(U, d, f + '.css'), encoding='utf-8').read() + '\n'
js += open(os.path.join(H, 'glue.js'), encoding='utf-8').read()
open(os.path.join(H, 'studio-menu.js'), 'w', encoding='utf-8').write(js)
open(os.path.join(H, 'studio-menu.css'), 'w', encoding='utf-8').write(css)
print('studio-menu.js', len(js), 'tekens; studio-menu.css', len(css), 'tekens')
