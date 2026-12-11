from playwright.sync_api import sync_playwright
import os, json, csv, io
S=os.path.join(os.path.dirname(__file__),"output"); os.makedirs(S,exist_ok=True); B="http://localhost:3100"
INIT="""
window.__streams=[]; window.__mode='focused';
const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
navigator.mediaDevices.getUserMedia=async c=>{const s=await g(c);window.__streams.push(s);return s};
const face=(away)=>{const lm=Array.from({length:478},()=>({x:.5,y:.5,z:0}));
 const set=(i,x,y)=>lm[i]={x,y,z:0};
 set(234,.32,.5);set(454,.68,.5);set(10,.5,.22);set(152,.5,.8);
 const d=away?.028:0;
 set(33,.39,.45);set(133,.46,.45);set(468,.425+d,.45);set(362,.54,.45);set(263,.61,.45);set(473,.575+d,.45);
 set(159,.425,.435);set(145,.425,.465);set(386,.575,.435);set(374,.575,.465);return lm;};
window.__testPhoneDetector={detect(){return []},close(){}};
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
with sync_playwright() as p:
    br=p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    ctx=br.new_context(viewport={"width":1440,"height":1000}); ctx.grant_permissions(["camera"],origin=B); ctx.add_init_script(INIT)
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e: errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text[:300]))
    pg.goto(B+"/privacy")
    pg.evaluate("""()=>{localStorage.setItem('focusora:onboarded','true');localStorage.setItem('focusora:calibration',JSON.stringify({yaw:0,pitch:0,gazeX:0,gazeY:0,range:null,createdAt:1}))}""")
    pg.goto(B+"/monitor",wait_until="networkidle"); pg.locator("body").click(position={"x":600,"y":20})
    pg.keyboard.press("Space"); pg.get_by_role("button",name="Pause").wait_for(); check("space starts",True)
    pg.wait_for_timeout(6000); pg.locator("body").click(position={"x":600,"y":20})
    pg.keyboard.press("Space"); pg.wait_for_timeout(600); check("space pauses",status(pg)=="PAUSED"); pg.keyboard.press("Space"); pg.wait_for_timeout(600); check("space resumes",status(pg)=="FOCUSED",status(pg))
    pg.keyboard.press("r"); pg.get_by_role("button",name="Reset",exact=True).last.click(); pg.wait_for_timeout(1000); check("reset discards",sessions(pg)==[])
    pg.keyboard.press("e"); pg.wait_for_timeout(500); check("short session not saved",sessions(pg)==[] and pg.get_by_text("Session not saved").is_visible())
    pg.locator("select").first.select_option("pomodoro"); pg.get_by_role("button",name="Start",exact=True).click(); pg.wait_for_timeout(7000)
    pg.evaluate("()=>{const t=JSON.parse(localStorage.getItem('focusora:timer'));t.endsAt=Date.now()+800;localStorage.setItem('focusora:timer',JSON.stringify(t));dispatchEvent(new StorageEvent('storage',{key:'focusora:timer'}))}")
    pg.get_by_text("Pomodoro complete").wait_for(timeout=8000); check("break offered",pg.get_by_role("button",name="Start short break").is_visible())
    pg.get_by_role("button",name="Start short break").click(); pg.wait_for_timeout(3000); check("break state",status(pg)=="BREAK",status(pg))
    pg.evaluate("()=>{localStorage.setItem('focusora:settings',JSON.stringify({trackInBackground:false}));dispatchEvent(new StorageEvent('storage',{key:'focusora:settings'}))}")
    pg.evaluate("()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))}"); pg.wait_for_timeout(700); check("hidden tab pauses",status(pg)=="PAUSED",status(pg))
    pg.evaluate("()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))}"); pg.wait_for_timeout(700); check("visible resumes",status(pg)!="PAUSED",status(pg))
    pg.reload(wait_until="networkidle"); s=sessions(pg); check("saved on reload",len(s)==1 and s[0]["focusedMs"]>5000 and s[0]["breakMs"]>1500,str([(x["focusedMs"],x["breakMs"],x["distractedMs"]) for x in s]))
    print("errors:",errs[:6]); br.close()
