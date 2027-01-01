# Startet die App in WebKit (WebKitGTK) über WebDriver: python3 wk.py <skript.js>
import json,signal,subprocess,sys,time,urllib.request as U,http.server,threading,os
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a): super().__init__(*a,directory=root)
    def do_POST(s):
        open('/tmp/wk-buch.pdf' if 'pdf' in s.path else '/tmp/wk-film.mp4','wb').write(s.rfile.read(int(s.headers['content-length'])));s.send_response(200);s.end_headers()
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
env={**os.environ,'WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS':'0','LIBGL_ALWAYS_SOFTWARE':'1'};[env.pop(k,None) for k in('http_proxy','https_proxy','HTTP_PROXY','HTTPS_PROXY')]
d=subprocess.Popen(['xvfb-run','-a','WebKitWebDriver','--port=4455'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
op=U.build_opener(U.ProxyHandler({}))
def c(m,p,b=None,t=150):
    r=U.Request('http://127.0.0.1:4455'+p,method=m,data=None if b is None else json.dumps(b).encode(),headers={'content-type':'application/json'})
    try: return json.load(op.open(r,timeout=t))['value']
    except U.HTTPError as e: print('FEHLER',e.read().decode()[:600]);raise SystemExit(1)
for _ in range(60):   # wartet, bis der Testbrowser bereit ist
    try: op.open('http://127.0.0.1:4455/status',timeout=2);break
    except OSError: time.sleep(.5)
try:
    s=c('POST','/session',{'capabilities':{'alwaysMatch':{'webkitgtk:browserOptions':{'binary':'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser','args':['--automation']}}}})
    i='/session/'+s['sessionId'];print(s['capabilities'].get('browserName'),s['capabilities'].get('browserVersion'))
    c('POST',i+'/timeouts',{'script':140000});c('POST',i+'/url',{'url':'http://127.0.0.1:%d/#mein-jahr'%srv.server_port})
    js=open(sys.argv[1]).read()
    print(json.dumps(c('POST',i+'/execute/async',{'script':'const done=arguments[arguments.length-1];(async()=>{'+js+'})().then(done,e=>done({fehler:String(e),stack:e&&e.stack}))','args':[]}),indent=1,ensure_ascii=False))
    c('DELETE',i)
finally: os.killpg(d.pid,signal.SIGTERM)
