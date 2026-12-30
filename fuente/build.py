"""Arma index.html a partir de fuente/src y pone en sw.js la huella de los archivos de la app.
Uso: python3 fuente/build.py   (necesita Node; la primera vez descarga esbuild)
Desde la 2.09 el código sale compacto: sin comentarios ni espacios, con los mismos nombres globales. Se edita solo fuente/src, nunca index.html."""
import base64, hashlib, os, re, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def leer(p): return open(os.path.join(R, p), encoding='utf-8').read()
def compacto(txt, tipo):
    r = subprocess.run(['npx', '--yes', 'esbuild@0.28.2', '--minify', '--charset=utf8', '--target=es2022', '--loader=' + tipo, '--log-level=error'], input=txt.encode(), stdout=subprocess.PIPE, check=True)
    return r.stdout.decode().strip()

logo = 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(R, 'fuente/logo.webp'), 'rb').read()).decode()
css = compacto(leer('fuente/src/app.css') + '\n:root{padding-top:env(safe-area-inset-top,0px)}\n[hidden]{display:none!important}\n', 'css')
js = compacto("'use strict';\nconst LOGO = document.getElementById('splash-logo').src;\n" + leer('fuente/src/app.js'), 'js')
body = leer('fuente/src/body.html').replace('id="splash-logo"', 'id="splash-logo" src="' + logo + '"', 1)
# la recarga por versión nueva (1.89) no muestra el logo: se quita antes de que se alcance a pintar
sin_logo = "<script>try{if(sessionStorage.getItem('act:volver'))document.getElementById('splash').style.display='none'}catch(e){}</script>"
i = body.index('<header'); body = body[:i] + sin_logo + body[i:]
assert '</style' not in css.lower() and '</script' not in js.lower()
html = '''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#082759">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/icon-192.png">
<title>Viáticos Sistronic</title>
<style>''' + css + '</style>\n</head>\n<body>\n' + body + '<script>\n' + js + '\n</script>\n</body>\n</html>\n'
open(os.path.join(R, 'index.html'), 'w', encoding='utf-8').write(html)

# La app abre primero la copia guardada: sin una huella nueva en sw.js nadie recibiría los cambios
sw = leer('sw.js'); h = hashlib.sha256()
for f in re.findall(r"'\./([^']+)'", re.search(r'const FILES = \[(.*?)\]', sw).group(1)):
    h.update(f.encode()); h.update(open(os.path.join(R, f), 'rb').read())
ver = re.search(r"APP_VERSION = '([\d.]+)", leer('fuente/src/app.js')).group(1)
sw, n = re.subn(r"const CACHE = '[^']*'", "const CACHE = 'viaticos-%s-%s'" % (ver, h.hexdigest()[:10]), sw); assert n == 1
open(os.path.join(R, 'sw.js'), 'w', encoding='utf-8').write(sw)
print(len(html.encode()), re.search("CACHE = '(.*?)'", sw).group(1))
