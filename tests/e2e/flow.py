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
    ctx=br.new_context(viewport={"width":1440,"height":1000},accept_downloads=True); ctx.grant_permissions(["camera"],origin=B); ctx.add_init_script(INIT)
    pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.on("console",lambda m: m.type=="error" and errs.append(m.text[:300]))
    pg.goto(B+"/dashboard"); pg.get_by_text("Welcome to FOCUSORA AI").wait_for()
    for _ in range(2): pg.get_by_role("button",name="Next").click()
    pg.get_by_role("button",name="Get started").click()
    pg.reload(wait_until="networkidle"); check("onboarding persists", not pg.get_by_text("Welcome to FOCUSORA AI").is_visible())
    pg.screenshot(path=S+"/dash_empty.png")
    pg.evaluate("localStorage.setItem('focusora:settings',JSON.stringify({alertSec:3,soundEnabled:true,dailyGoalMin:15}))")
    pg.goto(B+"/monitor",wait_until="networkidle")
    pg.get_by_role("button",name="Start focus session").click()
    pg.get_by_role("button",name="Full (5 points)").click()
    
    pg.get_by_role("dialog",name="Calibration").wait_for(state="detached",timeout=30000)
    cal=pg.evaluate("JSON.parse(localStorage.getItem('focusora:calibration'))"); check("calibration saved",bool(cal) and cal["range"] is not None)
    pg.wait_for_timeout(8000); check("focused",status(pg)=="FOCUSED",status(pg))
    pg.screenshot(path=S+"/monitor.png")
    for mode,label,wait in [("away","LOOKING AWAY",5000),("focused","FOCUSED",2000),("closed","EYES CLOSED",3500),("noface","FACE NOT DETECTED",3500),("multi","FOCUSED",2000)]:
        pg.evaluate(f"window.__mode='{mode}'")
        if mode=="away":
            pg.get_by_text("Attention check").wait_for(timeout=9000); check("distraction alert",True)
        pg.wait_for_timeout(wait); check("state "+mode,status(pg)==label,status(pg))
    check("multiple faces warning",pg.get_by_text("Multiple faces (2)").is_visible())
    pg.evaluate("window.__mode='focused'")
    for _ in range(3):
        pg.evaluate("window.__mode='closed'"); pg.wait_for_timeout(200); pg.evaluate("window.__mode='focused'"); pg.wait_for_timeout(500)
    pg.keyboard.press("Space") if False else pg.get_by_role("button",name="Pause").click()
    pg.wait_for_timeout(3000); check("paused",status(pg)=="PAUSED",status(pg))
    pg.get_by_role("button",name="Resume").click(); pg.wait_for_timeout(1500)
    pg.get_by_role("button",name="End session").click()
    pg.get_by_text("Session report").wait_for()
    pg.screenshot(path=S+"/report.png")
    s=sessions(pg); r=s[-1]
    f,d=r["focusedMs"]/1000,r["distractedMs"]/1000
    print("record: focused %.1fs distracted %.1fs paused %.1fs blinks %d distractions %d"%(f,d,r["pausedMs"]/1000,r["blinkCount"],r["distractionCount"]),{k:round(v/1000,1) for k,v in r["breakdown"].items()})
    check("one record",len(s)==1); check("pause ~3s",2.5<r["pausedMs"]/1000<4.5); check("blinks 3",r["blinkCount"]==3,r["blinkCount"])
    check("2 distraction episodes",r["distractionCount"]==2,r["distractionCount"])
    total=(r["endedAt"]-r["startedAt"])/1000; check("buckets add up to duration",abs(total-(f+d+(r["pausedMs"]+r["blockedMs"]+r["breakMs"])/1000))<1.5,f"{total:.1f}")
    check("camera stopped after end",all(t=="ended" for t in tracks(pg)),str(tracks(pg)))
    pg.get_by_role("button",name="Done").click()

    # timer + leave guard
    pg.locator("select").first.select_option("pomodoro")
    pg.get_by_role("button",name="Start",exact=True).click(); pg.wait_for_timeout(7000)
    pg.get_by_role("link",name="History").first.click()
    check("leave confirm",pg.get_by_text("Leave the session?").is_visible())
    pg.get_by_role("button",name="Leave").click(); pg.wait_for_url("**/history"); pg.wait_for_timeout(800)
    check("camera stopped after navigating away",all(t=="ended" for t in tracks(pg)),str(tracks(pg)))
    s=sessions(pg); check("session saved on leave",len(s)==2 and s[-1]["type"]=="pomodoro")
    with pg.expect_download() as dl: pg.get_by_role("button",name="Export CSV").click()
    rows=list(csv.DictReader(io.StringIO(open(dl.value.path()).read())))
    check("csv matches storage",len(rows)==2 and abs(int(rows[0]["focused_seconds"])-f)<=1,rows[0]["focus_percentage_estimate"])
    pg.screenshot(path=S+"/history.png")
    pg.get_by_role("button",name="Details").first.click(); pg.emulate_media(media="print"); pg.screenshot(path=S+"/print.png"); pg.pdf(path=S+"/print.pdf"); pg.emulate_media(media="screen")
    pg.get_by_role("button",name="Close",exact=True).click()
    pg.get_by_role("button",name="Delete session from").first.click(); pg.get_by_role("button",name="Delete",exact=True).click(); pg.wait_for_timeout(300)
    check("delete one",len(sessions(pg))==1)

    pg.goto(B+"/timer",wait_until="networkidle")
    stop=pg.get_by_role("button",name="Stop")
    if stop.is_enabled(): stop.click()
    pg.get_by_role("button",name="Deep work · 50m").click(); pg.get_by_role("button",name="Start",exact=True).click(); pg.wait_for_timeout(2300)
    t=pg.get_by_role("timer").inner_text(); check("countdown",t in("49:58","49:57"),t)
    pg.get_by_role("button",name="Pause").click(); a=pg.get_by_role("timer").inner_text(); pg.wait_for_timeout(1500); check("timer pause holds",a==pg.get_by_role("timer").inner_text())
    pg.get_by_role("button",name="Resume").click(); pg.get_by_role("link",name="Dashboard").first.click(); pg.wait_for_timeout(1000)
    pg.get_by_role("link",name="Focus timer").first.click(); pg.wait_for_url("**/timer"); check("timer survives navigation",pg.get_by_role("timer").inner_text()<a)
    pg.evaluate("()=>{const t=JSON.parse(localStorage.getItem('focusora:timer'));t.endsAt=Date.now()+1200;localStorage.setItem('focusora:timer',JSON.stringify(t))}")
    pg.reload(wait_until="networkidle"); pg.get_by_text("Deep work complete").wait_for(timeout=8000); check("completion -> break",pg.get_by_role("button",name="Recharge · 10m").get_attribute("aria-pressed")=="true")
    for route in ["dashboard","analytics","achievements","settings"]:
        pg.goto(B+"/"+route,wait_until="networkidle"); pg.wait_for_timeout(800); pg.screenshot(path=f"{S}/{route}.png",full_page=True)
    with pg.expect_download() as dl: pg.get_by_role("button",name="JSON").click()
    check("json export",len(json.load(open(dl.value.path()))["sessions"])==1)
    pg.get_by_label("Theme").select_option("light"); pg.reload(wait_until="networkidle"); check("light theme persists",pg.evaluate("document.documentElement.dataset.theme")=="light")
    pg.screenshot(path=S+"/light.png")
    pg.get_by_role("button",name="Calibration wizard").click(); pg.get_by_role("button",name="Quick (centre)").click(); pg.get_by_role("dialog",name="Calibration").wait_for(state="detached",timeout=20000)
    check("settings calibration, camera off",all(t=="ended" for t in tracks(pg)))
    pg.get_by_role("button",name="Delete all data").click(); pg.get_by_role("button",name="Delete everything").click(); pg.wait_for_timeout(300)
    check("delete all",sessions(pg)==[])

    m=br.new_context(viewport={"width":390,"height":844},device_scale_factor=1); m.add_init_script(INIT); mp=m.new_page(); mp.on("pageerror",lambda e: errs.append(str(e)))
    mp.goto(B+"/dashboard"); mp.get_by_role("button",name="Skip").click()
    for route in ["","dashboard","monitor","timer","analytics","history","achievements","settings","privacy"]:
        mp.goto(B+"/"+route,wait_until="networkidle"); w=mp.evaluate("document.documentElement.scrollWidth")
        check("mobile /"+route,w<=390,str(w)); mp.screenshot(path=f"{S}/m_{route or 'home'}.png")
    pg.set_viewport_size({"width":1440,"height":900}); pg.evaluate("localStorage.clear()"); pg.goto(B+"/",wait_until="networkidle"); pg.screenshot(path=S+"/home.png",full_page=True)
    print("errors:",errs[:10])
    br.close()
