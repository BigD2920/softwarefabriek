import pathlib,sys
h=pathlib.Path(__file__).parent
lib=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else h/'../../../studio-kit/onderdelen/studio-menu'
t=(h/'app.html').read_text()
for k,v in {'STUDIO_CSS':lib/'studio-menu.css','APP_CSS':h/'app.css','STUDIO_JS':lib/'studio-menu.js','TRACKER_JS':h/'tracker.js','SHEETS_JS':h/'sheets.js','APP_JS':h/'app.js'}.items():
    t=t.replace('/*'+k+'*/',v.read_text().replace('</script','<\\/script'))
(h/'index.html').write_text(t);print('index.html',len(t))
