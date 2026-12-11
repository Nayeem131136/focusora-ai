from playwright.sync_api import sync_playwright
import os, json, csv, io
S=os.path.join(os.path.dirname(__file__),"output"); os.makedirs(S,exist_ok=True); B="http://localhost:3100"
INIT="""
window.__streams=[]; window.__mode='focused';
const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
navigator.mediaDevices.getUserMedia=async c=>{const s=await g(c);window.__streams.push(s);return s};
const face=(away)=>{const lm=Array.from({length:478},()=>({x:.5,y:.5,z:0}));
 const set=(i,x,y)=>lm[i]={x,y,z:0};
 const w=window.__close?.29:.18;set(234,.5-w,.5);set(454,.5+w,.5);set(10,.5,.22);set(152,.5,.8);
 const d=away?.028:0;
 set(33,.39,.45);set(133,.46,.45);set(468,.425+d,.45);set(362,.54,.45);set(263,.61,.45);set(473,.575+d,.45);
 set(159,.425,.435);set(145,.425,.465);set(386,.575,.435);set(374,.575,.465);return lm;};
window.__testDetector={detect(){const m=window.__mode;
 const shapes={categories:[{categoryName:'eyeBlinkLeft',score:m==='closed'?.9:.05},{categoryName:'eyeBlinkRight',score:m==='closed'?.9:.05}]};
 const faces=m==='noface'?[]:m==='multi'?[face(false),face(false)]:[face(m==='away')];
 return {faceLandmarks:faces,faceBlendshapes:faces.map(()=>shapes)};},close(){}};
"""
def check(name,cond,extra=""):
    print(("PASS " if cond else "FAIL ")+name, extra)
def sessions(pg): return pg.evaluate("JSON.parse(localStorage.getItem('focusora:sessions')||'[]')")
def tracks(pg): return pg.evaluate("window.__streams.flatMap(s=>s.getTracks().map(t=>t.readyState))")
def status(pg): return pg.locator("[aria-live=polite] span.uppercase").first.inner_text()
INIT+="""
window.__phone=false;
window.__testPhoneDetector={detect(){return window.__phone?[{x:40,y:200,width:90,height:160}]:[]},close(){}};
"""
with sync_playwright() as p:
    br=p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    ctx=br.new_context(viewport={"width":1440,"height":1000}); ctx.grant_permissions(["camera"],origin=B); ctx.add_init_script(INIT)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e: errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text[:300]))
    pg.goto(B+"/privacy")
    pg.evaluate("""()=>{localStorage.setItem('focusora:onboarded','true');localStorage.setItem('focusora:settings',JSON.stringify({eyeBreakMin:1}));
      localStorage.setItem('focusora:calibration',JSON.stringify({yaw:0,pitch:0,gazeX:0,gazeY:0,range:null,createdAt:1,faceSize:.36}))}""")
    pg.goto(B+"/monitor",wait_until="networkidle")
    pg.get_by_label("What are you working on?").fill("Maths revision")
    pg.get_by_role("button",name="Start",exact=True).click(); pg.wait_for_timeout(4000); check("focused",status(pg)=="FOCUSED",status(pg))
    has=pg.evaluate("'documentPictureInPicture' in window")
    if has:
        pg.get_by_role("button",name="Mini window").click(); pg.wait_for_timeout(1500)
        mini=lambda js: pg.evaluate("window.documentPictureInPicture.window && window.documentPictureInPicture.window.document."+js)
        text=mini("body.innerText"); check("mini window shows status","FOCUSED" in (text or ""),repr(text))
        check("mini window styled",mini("styleSheets.length")>0)
        mini("querySelector('button').click()"); pg.wait_for_timeout(600); check("mini pause works",status(pg)=="PAUSED",status(pg))
        mini("querySelector('button').click()"); pg.wait_for_timeout(1000); check("mini resume works",status(pg)=="FOCUSED",status(pg))
    else: print("NOTE no Document PiP in this browser")
    pg.evaluate("window.__phone=true"); pg.wait_for_timeout(4000); check("phone state",status(pg)=="PHONE IN VIEW",status(pg)); pg.screenshot(path=S+"/phone.png")
    pg.evaluate("window.__phone=false"); pg.wait_for_timeout(3500); check("phone clears",status(pg)=="FOCUSED",status(pg))
    pg.evaluate("window.__close=true"); pg.get_by_text("You are very close to the screen",exact=True).wait_for(timeout=15000); check("too close warning",True)
    pg.evaluate("window.__close=false"); pg.wait_for_timeout(500)
    pg.get_by_text("Time for an eye break",exact=True).wait_for(timeout=70000); check("eye break due",True)
    pg.evaluate("window.__mode='away'"); pg.wait_for_timeout(8000); pg.screenshot(path=S+"/eyebreak.png")
    pg.get_by_text("Eye break done",exact=True).wait_for(timeout=20000); check("eye break completes",True)
    pg.evaluate("window.__mode='focused'"); pg.wait_for_timeout(2000)
    pg.get_by_role("button",name="End session").click(); pg.get_by_text("Session report").wait_for()
    r=sessions(pg)[-1]
    check("task saved",r.get("task")=="Maths revision"); check("one pickup",r["phonePickups"]==1,r["phonePickups"]); check("phone time",1500<r["breakdown"]["phone"]<7000,r["breakdown"]["phone"])
    check("eye break not scored",17000<r["breakMs"]<23000,(r["breakMs"],r["breakdown"]))
    if has: check("mini window closed after end",pg.evaluate("!window.documentPictureInPicture.window"))
    pg.get_by_role("button",name="Done").click()
    pg.goto(B+"/analytics",wait_until="networkidle"); check("task table",pg.get_by_role("cell",name="Maths revision").is_visible())
    pg.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('focusora:sessions'));delete s[0].phonePickups;delete s[0].breakdown.phone;localStorage.setItem('focusora:sessions',JSON.stringify(s))}""")
    pg.goto(B+"/history",wait_until="networkidle"); pg.get_by_role("button",name="Details").click(); check("old record opens",pg.get_by_role("dialog",name="Session details").get_by_text("Phone pickups").is_visible())
    pg.set_viewport_size({"width":390,"height":844})
    for route in ["monitor","settings","analytics"]:
        pg.goto(B+"/"+route,wait_until="networkidle"); w=pg.evaluate("document.documentElement.scrollWidth"); check("mobile "+route,w<=390,w)
    print("errors:",errs[:6]); br.close()
